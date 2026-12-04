// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {InvoiceMarket} from "../src/InvoiceMarket.sol";
import {PeshinPool} from "../src/PeshinPool.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";
import {ReentrantToken} from "./mocks/ReentrantToken.sol";

contract PeshinPoolTest is Test {
    InvoiceMarket internal market;
    PeshinPool internal pool;
    MockUSDC internal usdc;

    address internal marketOwner = makeAddr("marketOwner");
    address internal poolOwner = makeAddr("poolOwner");
    address internal treasury = makeAddr("treasury");
    address internal underwriter = makeAddr("underwriter");
    address internal alice = makeAddr("alice"); // allowlisted depositor
    address internal bob = makeAddr("bob"); // allowlisted depositor
    address internal stranger = makeAddr("stranger"); // not allowlisted
    address internal seller = makeAddr("seller");
    address internal buyer = makeAddr("buyer");
    address internal buyer2 = makeAddr("buyer2");

    uint16 internal constant FEE_BPS = 1_000; // 10% of yield, as on Fuji
    uint64 internal constant GRACE = 600; // as on Fuji
    uint16 internal constant DISCOUNT = 1_000; // 10%: face 100 -> price 90
    uint16 internal constant MAX_INVOICE_BPS = 2_000;
    uint16 internal constant MAX_BUYER_BPS = 3_000;
    uint64 internal constant MAX_TENOR = 120 days;

    uint256 internal constant DEPOSIT = 1_000e6;
    uint256 internal constant FACE = 100e6;
    uint256 internal constant PRICE = 90e6;
    uint256 internal constant FEE = 1e6; // 10% of the 10 USDC yield
    uint256 internal constant TO_POOL = 99e6;

    uint256 internal nonce;

    event InvoiceFunded(uint256 indexed id, address indexed buyer, uint256 price, uint256 navBefore);
    event InvoiceRemoved(uint256 indexed id, InvoiceMarket.Status status);
    event UnderwriterUpdated(address indexed oldUnderwriter, address indexed newUnderwriter);
    event DepositorAllowed(address indexed account, bool allowed);

    function setUp() public {
        vm.warp(1_796_000_000);
        usdc = new MockUSDC();
        market = new InvoiceMarket(IERC20(address(usdc)), marketOwner, treasury, FEE_BPS, GRACE);
        pool = new PeshinPool(market, poolOwner, underwriter, MAX_INVOICE_BPS, MAX_BUYER_BPS, MAX_TENOR);

        vm.prank(marketOwner);
        market.setFunderAllowed(address(pool), true);
        vm.startPrank(poolOwner);
        pool.setDepositorAllowed(alice, true);
        pool.setDepositorAllowed(bob, true);
        vm.stopPrank();

        address[5] memory funded = [alice, bob, stranger, buyer, buyer2];
        for (uint256 i; i < funded.length; i++) {
            usdc.mint(funded[i], 1_000_000e6);
            vm.prank(funded[i]);
            usdc.approve(address(pool), type(uint256).max);
        }
        usdc.mint(seller, 1_000_000e6);
        vm.prank(seller);
        usdc.approve(address(market), type(uint256).max);
        vm.prank(buyer);
        usdc.approve(address(market), type(uint256).max);
        vm.prank(buyer2);
        usdc.approve(address(market), type(uint256).max);
    }

    // ------------------------------------------------------------------ helpers

    function _deposit(address who, uint256 amount) internal returns (uint256 shares) {
        vm.prank(who);
        shares = pool.deposit(amount, who);
    }

    function _registered(address b, uint256 face, uint256 dueIn) internal returns (uint256 id) {
        vm.prank(seller);
        id = market.register(keccak256(abi.encode(nonce++)), b, face, uint64(block.timestamp + dueIn), DISCOUNT);
    }

    function _confirmed(address b, uint256 face, uint256 dueIn) internal returns (uint256 id) {
        id = _registered(b, face, dueIn);
        vm.prank(b);
        market.confirm(id);
    }

    function _fund(uint256 id) internal {
        vm.prank(underwriter);
        pool.fundInvoice(id);
    }

    /// deposit DEPOSIT from alice and fund one FACE invoice from `buyer`, due in 30 days
    function _fundedSetup() internal returns (uint256 id) {
        _deposit(alice, DEPOSIT);
        id = _confirmed(buyer, FACE, 30 days);
        _fund(id);
    }

    function _pastGrace(uint256 id) internal {
        vm.warp(uint256(market.getReceivable(id).dueDate) + GRACE + 1);
    }

    // ------------------------------------------------------------------ constructor

    function test_constructor_setsParams() public view {
        assertEq(pool.asset(), address(usdc));
        assertEq(address(pool.market()), address(market));
        assertEq(pool.marketGracePeriod(), GRACE);
        assertEq(pool.maxInvoiceBps(), MAX_INVOICE_BPS);
        assertEq(pool.maxBuyerBps(), MAX_BUYER_BPS);
        assertEq(pool.maxTenor(), MAX_TENOR);
        assertEq(pool.owner(), poolOwner);
        assertEq(pool.underwriter(), underwriter);
        assertEq(pool.decimals(), 12); // 6 + offset 6
        assertEq(pool.MAX_ACTIVE(), 20);
        assertEq(pool.totalAssets(), 0);
    }

    function test_constructor_revertsOnZeroUnderwriter() public {
        vm.expectRevert(PeshinPool.ZeroAddress.selector);
        new PeshinPool(market, poolOwner, address(0), MAX_INVOICE_BPS, MAX_BUYER_BPS, MAX_TENOR);
    }

    function test_constructor_revertsOnZeroOwner() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableInvalidOwner.selector, address(0)));
        new PeshinPool(market, address(0), underwriter, MAX_INVOICE_BPS, MAX_BUYER_BPS, MAX_TENOR);
    }

    function test_constructor_revertsOnInvalidCaps() public {
        vm.expectRevert(PeshinPool.InvalidCap.selector);
        new PeshinPool(market, poolOwner, underwriter, 0, MAX_BUYER_BPS, MAX_TENOR);
        vm.expectRevert(PeshinPool.InvalidCap.selector);
        new PeshinPool(market, poolOwner, underwriter, 3_001, 3_000, MAX_TENOR); // invoice cap above buyer cap
        vm.expectRevert(PeshinPool.InvalidCap.selector);
        new PeshinPool(market, poolOwner, underwriter, MAX_INVOICE_BPS, 10_001, MAX_TENOR);
        vm.expectRevert(PeshinPool.InvalidCap.selector);
        new PeshinPool(market, poolOwner, underwriter, MAX_INVOICE_BPS, MAX_BUYER_BPS, 0);
    }

    // ------------------------------------------------------------------ deposit / withdraw

    function test_deposit_mintsSharesAndCountsInNav() public {
        uint256 shares = _deposit(alice, DEPOSIT);
        assertEq(shares, DEPOSIT * 1e6); // empty vault: 10^offset shares per base unit
        assertEq(pool.balanceOf(alice), shares);
        assertEq(pool.totalAssets(), DEPOSIT);
        assertEq(pool.idleAssets(), DEPOSIT);
        assertEq(usdc.balanceOf(address(pool)), DEPOSIT);
    }

    function test_mint_works() public {
        vm.prank(alice);
        uint256 assets = pool.mint(5e12, alice);
        assertEq(assets, 5e6);
        assertEq(pool.balanceOf(alice), 5e12);
    }

    function test_withdraw_returnsAssets() public {
        _deposit(alice, DEPOSIT);
        uint256 before = usdc.balanceOf(alice);
        vm.prank(alice);
        pool.withdraw(400e6, alice, alice);
        assertEq(usdc.balanceOf(alice), before + 400e6);
        assertEq(pool.totalAssets(), 600e6);
    }

    function test_redeem_allReturnsDeposit() public {
        uint256 shares = _deposit(alice, DEPOSIT);
        vm.prank(alice);
        uint256 out = pool.redeem(shares, alice, alice);
        assertEq(out, DEPOSIT);
        assertEq(pool.totalSupply(), 0);
    }

    function test_deposit_revertsForNonAllowlistedReceiver() public {
        assertEq(pool.maxDeposit(stranger), 0);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(ERC4626.ERC4626ExceededMaxDeposit.selector, stranger, 1e6, 0));
        pool.deposit(1e6, stranger);
    }

    function test_mint_revertsForNonAllowlistedReceiver() public {
        assertEq(pool.maxMint(stranger), 0);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(ERC4626.ERC4626ExceededMaxMint.selector, stranger, 1e12, 0));
        pool.mint(1e12, stranger);
    }

    function test_deposit_revertsForNonAllowlistedCaller() public {
        // a non-allowlisted caller can't buy shares for an allowlisted receiver either
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(PeshinPool.DepositorNotAllowed.selector, stranger));
        pool.deposit(1e6, alice);
    }

    function test_removedDepositor_canWithdrawButNotDeposit() public {
        uint256 shares = _deposit(alice, DEPOSIT);
        vm.prank(poolOwner);
        pool.setDepositorAllowed(alice, false);

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ERC4626.ERC4626ExceededMaxDeposit.selector, alice, 1e6, 0));
        pool.deposit(1e6, alice);

        vm.prank(alice);
        assertEq(pool.redeem(shares, alice, alice), DEPOSIT);
    }

    function test_shareTransfer_onlyToAllowlisted() public {
        uint256 shares = _deposit(alice, DEPOSIT);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(PeshinPool.DepositorNotAllowed.selector, stranger));
        pool.transfer(stranger, shares);

        vm.prank(alice);
        pool.transfer(bob, shares / 2);
        assertEq(pool.balanceOf(bob), shares / 2);
    }

    function test_withdraw_revertsBeyondIdle() public {
        _fundedSetup();
        uint256 idle = DEPOSIT - PRICE;
        assertEq(pool.idleAssets(), idle);
        assertEq(pool.totalAssets(), DEPOSIT); // NAV unchanged by funding
        assertEq(pool.maxWithdraw(alice), idle);

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ERC4626.ERC4626ExceededMaxWithdraw.selector, alice, idle + 1, idle));
        pool.withdraw(idle + 1, alice, alice);

        vm.prank(alice);
        pool.withdraw(idle, alice, alice); // exactly idle works
        assertEq(pool.idleAssets(), 0);
        assertEq(pool.totalAssets(), PRICE);
    }

    function test_redeem_revertsBeyondIdle() public {
        _fundedSetup();
        uint256 maxShares = pool.maxRedeem(alice);
        assertLt(maxShares, pool.balanceOf(alice));
        assertLe(pool.previewRedeem(maxShares), pool.idleAssets());

        vm.prank(alice);
        vm.expectRevert(
            abi.encodeWithSelector(ERC4626.ERC4626ExceededMaxRedeem.selector, alice, maxShares + 1, maxShares)
        );
        pool.redeem(maxShares + 1, alice, alice);

        vm.prank(alice);
        pool.redeem(maxShares, alice, alice);
    }

    function test_maxWithdraw_ownBalanceBelowIdle() public {
        _deposit(alice, DEPOSIT);
        _deposit(bob, 10e6);
        assertEq(pool.maxWithdraw(bob), 10e6);
        assertEq(pool.maxRedeem(bob), pool.balanceOf(bob));
    }

    // ------------------------------------------------------------------ underwriting

    function test_fundInvoice_paysSellerAndTracks() public {
        _deposit(alice, DEPOSIT);
        uint256 id = _confirmed(buyer, FACE, 30 days);
        uint256 sellerBefore = usdc.balanceOf(seller);

        vm.expectEmit(address(pool));
        emit InvoiceFunded(id, buyer, PRICE, DEPOSIT);
        _fund(id);

        InvoiceMarket.Receivable memory r = market.getReceivable(id);
        assertEq(uint8(r.status), uint8(InvoiceMarket.Status.Funded));
        assertEq(r.investor, address(pool));
        assertEq(r.fundedAmount, PRICE);
        assertEq(usdc.balanceOf(seller), sellerBefore + PRICE);
        assertEq(usdc.allowance(address(pool), address(market)), 0);
        assertEq(pool.activeInvoices().length, 1);
        assertEq(pool.activeInvoices()[0], id);
        assertEq(pool.invoiceValue(id), PRICE);
        assertEq(pool.buyerExposure(buyer), PRICE);
        assertEq(pool.totalAssets(), DEPOSIT);
    }

    function test_fundInvoice_revertsForNonUnderwriter() public {
        _deposit(alice, DEPOSIT);
        uint256 id = _confirmed(buyer, FACE, 30 days);
        address[3] memory others = [poolOwner, alice, stranger];
        for (uint256 i; i < others.length; i++) {
            vm.prank(others[i]);
            vm.expectRevert(PeshinPool.NotUnderwriter.selector);
            pool.fundInvoice(id);
        }
    }

    function test_fundInvoice_revertsIfNotConfirmed() public {
        _deposit(alice, DEPOSIT);
        uint256 id = _registered(buyer, FACE, 30 days);
        vm.prank(underwriter);
        vm.expectRevert(abi.encodeWithSelector(PeshinPool.NotConfirmed.selector, InvoiceMarket.Status.Registered));
        pool.fundInvoice(id);

        vm.prank(underwriter);
        vm.expectRevert(abi.encodeWithSelector(PeshinPool.NotConfirmed.selector, InvoiceMarket.Status.None));
        pool.fundInvoice(999);
    }

    function test_fundInvoice_revertsIfAlreadyFunded() public {
        uint256 id = _fundedSetup();
        vm.prank(underwriter);
        vm.expectRevert(abi.encodeWithSelector(PeshinPool.NotConfirmed.selector, InvoiceMarket.Status.Funded));
        pool.fundInvoice(id);
    }

    function test_fundInvoice_tenorCap() public {
        _deposit(alice, DEPOSIT);
        uint256 tooLong = _confirmed(buyer, FACE, MAX_TENOR + 1);
        uint64 due = market.getReceivable(tooLong).dueDate;
        vm.prank(underwriter);
        vm.expectRevert(abi.encodeWithSelector(PeshinPool.TenorTooLong.selector, due, block.timestamp + MAX_TENOR));
        pool.fundInvoice(tooLong);

        uint256 atLimit = _confirmed(buyer, FACE, MAX_TENOR);
        _fund(atLimit);
    }

    function test_fundInvoice_perInvoiceCap() public {
        _deposit(alice, DEPOSIT); // cap = 20% of 1000 = 200
        uint256 over = _confirmed(buyer, 223e6, 30 days); // price 200.7
        (uint256 price,) = market.quote(over);
        vm.prank(underwriter);
        vm.expectRevert(abi.encodeWithSelector(PeshinPool.InvoiceCapExceeded.selector, price, 200e6));
        pool.fundInvoice(over);

        uint256 atCap = _confirmed(buyer, 222_222_222, 30 days); // price 199.99..
        _fund(atCap);
    }

    function test_fundInvoice_perBuyerCap() public {
        _deposit(alice, DEPOSIT); // buyer cap = 300
        _fund(_confirmed(buyer, 200e6, 30 days)); // 180
        _fund(_confirmed(buyer, 100e6, 30 days)); // 90 -> 270
        uint256 third = _confirmed(buyer, 50e6, 30 days); // 45 -> 315 > 300
        vm.prank(underwriter);
        vm.expectRevert(abi.encodeWithSelector(PeshinPool.BuyerCapExceeded.selector, 315e6, 300e6));
        pool.fundInvoice(third);

        // another buyer is unaffected
        _fund(_confirmed(buyer2, 50e6, 30 days));
        assertEq(pool.buyerExposure(buyer), 270e6);
        assertEq(pool.buyerExposure(buyer2), 45e6);
    }

    function test_fundInvoice_buyerCapCountsOverdueButNotRepaid() public {
        _deposit(alice, DEPOSIT);
        uint256 a = _confirmed(buyer, 200e6, 1 days); // 180
        _fund(a);
        uint256 b = _confirmed(buyer, 100e6, 30 days); // 90
        _fund(b);
        _pastGrace(a); // a counts zero in NAV (1000 - 180 = 820, buyer cap 246) but still counts as exposure
        assertEq(pool.buyerExposure(buyer), 270e6);
        vm.prank(buyer);
        market.repay(b); // repaid: no longer exposure
        assertEq(pool.buyerExposure(buyer), 180e6);
    }

    function test_fundInvoice_onlyFromIdleCash() public {
        _deposit(alice, DEPOSIT);
        // four buyers, 200 face each (180 price): idle 1000 - 720 = 280
        for (uint256 i; i < 4; i++) {
            _fund(_confirmed(makeAddr(string.concat("b", vm.toString(i))), 200e6, 30 days));
        }
        // NAV is still 1000 (cap 200), so a 190-price invoice passes the caps but leaves idle at 90
        _fund(_confirmed(makeAddr("b4"), 211_111_112, 30 days));
        uint256 idle = pool.idleAssets();
        uint256 next = _confirmed(makeAddr("b5"), 150e6, 30 days); // price 135 < cap 200, > idle
        vm.prank(underwriter);
        vm.expectRevert(abi.encodeWithSelector(PeshinPool.InsufficientIdle.selector, 135e6, idle));
        pool.fundInvoice(next);
    }

    function test_fundInvoice_listFullThenPrunes() public {
        _deposit(alice, 100_000e6);
        uint256 first;
        for (uint256 i; i < 20; i++) {
            uint256 id = _confirmed(makeAddr(string.concat("b", vm.toString(i))), FACE, 30 days);
            if (i == 0) first = id;
            _fund(id);
        }
        assertEq(pool.activeInvoices().length, 20);
        uint256 extra = _confirmed(buyer2, FACE, 30 days);
        vm.prank(underwriter);
        vm.expectRevert(PeshinPool.TooManyActive.selector);
        pool.fundInvoice(extra);

        // one repaid: the next funding prunes it and goes through
        address b0 = market.getReceivable(first).buyer;
        usdc.mint(b0, FACE);
        vm.startPrank(b0);
        usdc.approve(address(market), FACE);
        market.repay(first);
        vm.stopPrank();
        vm.expectEmit(address(pool));
        emit InvoiceRemoved(first, InvoiceMarket.Status.Repaid);
        _fund(extra);
        assertEq(pool.activeInvoices().length, 20);
    }

    function test_fundInvoice_revertsIfPoolDelistedOnMarket() public {
        _deposit(alice, DEPOSIT);
        uint256 id = _confirmed(buyer, FACE, 30 days);
        vm.prank(marketOwner);
        market.setFunderAllowed(address(pool), false);
        vm.prank(underwriter);
        vm.expectRevert(InvoiceMarket.FunderNotAllowed.selector);
        pool.fundInvoice(id);
    }

    // ------------------------------------------------------------------ share price

    function test_repayment_raisesSharePrice() public {
        uint256 id = _fundedSetup();
        uint256 priceBefore = pool.convertToAssets(1e12);
        vm.prank(buyer);
        market.repay(id);
        assertEq(pool.totalAssets(), DEPOSIT - PRICE + TO_POOL); // 1009
        assertEq(pool.invoiceValue(id), 0); // cash, not receivable
        assertGt(pool.convertToAssets(1e12), priceBefore);
        // alice can take everything out, with the yield
        uint256 aliceShares = pool.balanceOf(alice);
        vm.prank(alice);
        uint256 out = pool.redeem(aliceShares, alice, alice);
        assertApproxEqAbs(out, DEPOSIT + TO_POOL - PRICE, 1);
    }

    function test_default_lowersSharePrice_evenBeforeMarked() public {
        uint256 id = _fundedSetup();
        uint64 due = market.getReceivable(id).dueDate;

        vm.warp(uint256(due) + GRACE); // last second of grace: still at cost
        assertEq(pool.totalAssets(), DEPOSIT);

        vm.warp(uint256(due) + GRACE + 1); // markDefaulted is now possible: counts zero already
        assertEq(uint8(market.getReceivable(id).status), uint8(InvoiceMarket.Status.Funded));
        assertEq(pool.totalAssets(), DEPOSIT - PRICE);
        assertEq(pool.invoiceValue(id), 0);

        market.markDefaulted(id);
        assertEq(pool.totalAssets(), DEPOSIT - PRICE);
    }

    function test_unmarkedDefault_earlyExitGetsWrittenDownPrice() public {
        // gap fix 1: a depositor can't exit at cost once the receivable could be marked defaulted
        _deposit(bob, DEPOSIT);
        uint256 id = _fundedSetup(); // alice deposits too: NAV 2000
        _pastGrace(id);
        uint256 bobShares = pool.balanceOf(bob);
        vm.prank(bob);
        uint256 out = pool.redeem(bobShares, bob, bob);
        assertApproxEqAbs(out, (2 * DEPOSIT - PRICE) / 2, 1); // bob carries half the loss
    }

    function test_recourse_restoresSharePrice() public {
        uint256 id = _fundedSetup();
        _pastGrace(id);
        market.markDefaulted(id);
        assertEq(pool.totalAssets(), DEPOSIT - PRICE);

        vm.prank(seller);
        market.repay(id); // recourse
        assertEq(pool.totalAssets(), DEPOSIT - PRICE + TO_POOL);
    }

    function test_lateBuyerRepayment_restoresSharePrice() public {
        uint256 id = _fundedSetup();
        _pastGrace(id);
        market.markDefaulted(id);
        vm.prank(buyer);
        market.repay(id);
        assertEq(pool.totalAssets(), DEPOSIT - PRICE + TO_POOL);
    }

    function test_recourse_afterPrune_stillRestores() public {
        uint256 id = _fundedSetup();
        _pastGrace(id);
        market.markDefaulted(id);
        vm.expectEmit(address(pool));
        emit InvoiceRemoved(id, InvoiceMarket.Status.Defaulted);
        pool.prune(); // anyone
        assertEq(pool.activeInvoices().length, 0);
        assertEq(pool.totalAssets(), DEPOSIT - PRICE); // pruning doesn't move NAV

        vm.prank(seller);
        market.repay(id);
        assertEq(pool.totalAssets(), DEPOSIT - PRICE + TO_POOL);
    }

    function test_prune_keepsFundedEntries() public {
        uint256 a = _fundedSetup();
        uint256 b = _confirmed(buyer2, FACE, 30 days);
        _fund(b);
        vm.prank(buyer);
        market.repay(a);
        uint256 navBefore = pool.totalAssets();
        pool.prune();
        uint256[] memory ids = pool.activeInvoices();
        assertEq(ids.length, 1);
        assertEq(ids[0], b);
        assertEq(pool.totalAssets(), navBefore);
    }

    function test_fundingBeforeWithdrawal_keepsSharePrice() public {
        _deposit(alice, DEPOSIT);
        _deposit(bob, DEPOSIT);
        uint256 priceBefore = pool.convertToAssets(1e12);
        _fund(_confirmed(buyer, 200e6, 30 days)); // right before bob withdraws
        assertEq(pool.convertToAssets(1e12), priceBefore);
        // bob still gets his full deposit: only idle cash shrank
        uint256 bobShares = pool.balanceOf(bob);
        vm.prank(bob);
        assertEq(pool.redeem(bobShares, bob, bob), DEPOSIT);
    }

    // ------------------------------------------------------------------ attacks

    function test_firstDepositorInflation_isUneconomic() public {
        address attacker = alice;
        address victim = bob;
        // attacker mints the smallest position, then donates to inflate the share price
        _deposit(attacker, 1);
        uint256 donation = 10_000e6;
        vm.prank(attacker);
        usdc.transfer(address(pool), donation);

        uint256 victimShares = _deposit(victim, DEPOSIT);
        assertGt(victimShares, 0);
        uint256 victimOut = pool.previewRedeem(victimShares);
        uint256 attackerOut = pool.previewRedeem(pool.balanceOf(attacker));

        // the victim loses at most donation / 10^offset (here 0.01 USDC on 1,000);
        // the attacker loses about half the donation to the virtual shares
        assertLe(DEPOSIT - victimOut, donation / 1e6);
        assertLt(attackerOut, donation / 2 + 1e6);
    }

    function test_donation_onlyGiftsExistingHolders() public {
        _deposit(alice, DEPOSIT);
        vm.prank(stranger);
        usdc.transfer(address(pool), 100e6); // a donation looks like a repayment
        assertEq(pool.totalAssets(), DEPOSIT + 100e6);
        assertApproxEqAbs(pool.previewRedeem(pool.balanceOf(alice)), DEPOSIT + 100e6, 1);

        // a later depositor pays the new price and can't take the donation
        uint256 bobShares = _deposit(bob, DEPOSIT);
        assertApproxEqAbs(pool.previewRedeem(bobShares), DEPOSIT, 1);
        assertLe(pool.previewRedeem(bobShares), DEPOSIT);
    }

    function test_reentrancy_duringFunding_isBlocked() public {
        ReentrantToken evil = new ReentrantToken();
        InvoiceMarket m = new InvoiceMarket(IERC20(address(evil)), marketOwner, treasury, FEE_BPS, GRACE);
        PeshinPool p = new PeshinPool(m, poolOwner, underwriter, MAX_INVOICE_BPS, MAX_BUYER_BPS, MAX_TENOR);
        vm.prank(marketOwner);
        m.setFunderAllowed(address(p), true);
        vm.startPrank(poolOwner);
        p.setDepositorAllowed(alice, true);
        p.setDepositorAllowed(address(evil), true);
        vm.stopPrank();

        evil.mint(alice, DEPOSIT);
        evil.mint(address(evil), 10e6);
        vm.startPrank(alice);
        evil.approve(address(p), DEPOSIT);
        p.deposit(DEPOSIT, alice);
        vm.stopPrank();
        vm.startPrank(address(evil));
        evil.approve(address(p), 10e6);
        uint256 evilShares = p.deposit(10e6, address(evil));
        vm.stopPrank();

        vm.prank(seller);
        uint256 id = m.register(keccak256("x"), buyer, FACE, uint64(block.timestamp + 30 days), DISCOUNT);
        vm.prank(buyer);
        m.confirm(id);

        // during fund's transferFrom, the receivable is already Funded while the cash is still in the pool:
        // a redeem in that window would see NAV counted twice. It must be blocked.
        evil.arm(address(p), abi.encodeCall(IERC4626.redeem, (evilShares, address(evil), address(evil))));
        vm.prank(underwriter);
        p.fundInvoice(id);

        assertTrue(evil.reentryAttempted());
        assertFalse(evil.reentrySucceeded());
        assertEq(evil.reentryRevertData(), abi.encodeWithSelector(ReentrancyGuard.ReentrancyGuardReentrantCall.selector));
        assertEq(p.balanceOf(address(evil)), evilShares);
    }

    // ------------------------------------------------------------------ admin

    function test_admin_setUnderwriter() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        pool.setUnderwriter(stranger);

        vm.prank(poolOwner);
        vm.expectRevert(PeshinPool.ZeroAddress.selector);
        pool.setUnderwriter(address(0));

        vm.expectEmit(address(pool));
        emit UnderwriterUpdated(underwriter, bob);
        vm.prank(poolOwner);
        pool.setUnderwriter(bob);
        assertEq(pool.underwriter(), bob);

        _deposit(alice, DEPOSIT);
        uint256 id = _confirmed(buyer, FACE, 30 days);
        vm.prank(underwriter);
        vm.expectRevert(PeshinPool.NotUnderwriter.selector);
        pool.fundInvoice(id);
        vm.prank(bob);
        pool.fundInvoice(id);
    }

    function test_admin_setDepositorAllowed() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        pool.setDepositorAllowed(stranger, true);

        vm.prank(poolOwner);
        vm.expectRevert(PeshinPool.ZeroAddress.selector);
        pool.setDepositorAllowed(address(0), true);

        vm.expectEmit(address(pool));
        emit DepositorAllowed(stranger, true);
        vm.prank(poolOwner);
        pool.setDepositorAllowed(stranger, true);
        assertTrue(pool.isDepositor(stranger));
        _deposit(stranger, 1e6);
    }

    function test_admin_ownershipTwoStep() public {
        vm.prank(poolOwner);
        pool.transferOwnership(bob);
        assertEq(pool.owner(), poolOwner);
        vm.prank(bob);
        pool.acceptOwnership();
        assertEq(pool.owner(), bob);
    }

    // ------------------------------------------------------------------ fuzz: rounding

    /// Deposit then redeem everything never returns more than was put in. The rounding loss is below the value
    /// of one share plus one base unit (with the 10^6 offset a share is worth ~1e-6 base units in normal use).
    function testFuzz_roundTrip_neverProfits(uint256 seed, uint256 amount, uint256 gain) public {
        seed = bound(seed, 1, 1_000_000e6);
        amount = bound(amount, 1, 1_000_000e6);
        gain = bound(gain, 0, 1_000_000e6);
        _deposit(alice, seed);
        if (gain > 0) {
            usdc.mint(address(pool), gain); // NAV gain before bob arrives (repayment or donation)
        }
        uint256 shares = _deposit(bob, amount);
        vm.prank(bob);
        uint256 out = pool.redeem(shares, bob, bob);
        assertLe(out, amount);
        assertLe(amount - out, pool.previewMint(1) + 1);
    }

    /// Realistic sizes (at least 1 USDC already in, gains up to 100x): the round trip loses at most 1 base unit,
    /// and a deposit never lowers the value of existing holders' shares.
    function testFuzz_roundTrip_realisticLosesAtMostOneUnit(uint256 seed, uint256 amount, uint256 gain) public {
        seed = bound(seed, 1e6, 1_000_000e6);
        amount = bound(amount, 1, 1_000_000e6);
        gain = bound(gain, 0, seed * 100);
        _deposit(alice, seed);
        usdc.mint(address(pool), gain);
        uint256 aliceValue = pool.previewRedeem(pool.balanceOf(alice));
        uint256 shares = _deposit(bob, amount);
        assertGe(pool.previewRedeem(pool.balanceOf(alice)), aliceValue);
        vm.prank(bob);
        uint256 out = pool.redeem(shares, bob, bob);
        assertLe(out, amount);
        assertGe(out + 1, amount);
    }

    /// Withdraw (by assets) burns at least as many shares as the assets are worth: the vault never loses.
    function testFuzz_withdraw_roundsInVaultsFavour(uint256 a, uint256 b, uint256 w, uint256 gain) public {
        a = bound(a, 1, 1_000_000e6);
        b = bound(b, 1, 1_000_000e6);
        gain = bound(gain, 0, 1_000_000e6);
        _deposit(alice, a);
        usdc.mint(address(pool), gain);
        _deposit(bob, b);
        w = bound(w, 0, pool.maxWithdraw(bob));

        uint256 priceBefore = pool.convertToAssets(1e12);
        uint256 aliceValueBefore = pool.previewRedeem(pool.balanceOf(alice));
        vm.prank(bob);
        pool.withdraw(w, bob, bob);
        assertGe(pool.convertToAssets(1e12), priceBefore);
        assertGe(pool.previewRedeem(pool.balanceOf(alice)), aliceValueBefore);
    }

    /// After a funding of any allowed size, maxRedeem is always redeemable and never pays more than idle.
    function testFuzz_maxRedeem_fitsIdle(uint256 dep, uint256 face) public {
        dep = bound(dep, 10e6, 1_000_000e6);
        _deposit(alice, dep);
        _deposit(bob, dep / 3 + 1);
        uint256 cap = pool.totalAssets() * MAX_INVOICE_BPS / 10_000;
        face = bound(face, 1e6, cap * 10 / 9);
        _fund(_confirmed(buyer, face, 30 days));

        uint256 idle = pool.idleAssets();
        uint256 maxShares = pool.maxRedeem(alice);
        assertLe(pool.previewRedeem(maxShares), idle);
        vm.prank(alice);
        uint256 out = pool.redeem(maxShares, alice, alice);
        assertLe(out, idle);
        assertEq(pool.maxWithdraw(alice), Math_min(pool.previewRedeem(pool.balanceOf(alice)), pool.idleAssets()));
    }

    /// Funding, repayment and default move NAV by exactly the expected amounts, for any size.
    function testFuzz_navAccounting(uint256 face, bool defaults) public {
        _deposit(alice, DEPOSIT);
        face = bound(face, 1e6, 222e6);
        uint256 id = _confirmed(buyer, face, 30 days);
        (uint256 price, uint256 fee) = market.quote(id);
        _fund(id);
        assertEq(pool.totalAssets(), DEPOSIT);
        if (defaults) {
            _pastGrace(id);
            assertEq(pool.totalAssets(), DEPOSIT - price);
            market.markDefaulted(id);
            vm.prank(seller);
            market.repay(id);
        } else {
            vm.prank(buyer);
            market.repay(id);
        }
        assertEq(pool.totalAssets(), DEPOSIT - price + face - fee);
        assertGe(pool.totalAssets(), DEPOSIT); // yield is never negative after repayment
    }

    function Math_min(uint256 x, uint256 y) internal pure returns (uint256) {
        return x < y ? x : y;
    }
}
