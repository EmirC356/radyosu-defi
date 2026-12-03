// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {InvoiceMarket} from "../src/InvoiceMarket.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";
import {ReentrantToken} from "./mocks/ReentrantToken.sol";

contract InvoiceMarketTest is Test {
    InvoiceMarket internal market;
    MockUSDC internal usdc;

    address internal owner = makeAddr("owner");
    address internal treasury = makeAddr("treasury");
    address internal seller = makeAddr("seller");
    address internal buyer = makeAddr("buyer");
    address internal investor = makeAddr("investor");
    address internal stranger = makeAddr("stranger");

    uint16 internal constant FEE_BPS = 1_000; // 10% of yield
    uint64 internal constant GRACE = 3 days;

    bytes32 internal constant HASH = keccak256("invoice-2026-0001.pdf");
    uint256 internal constant FACE = 1_000e6; // 1,000 USDC
    uint16 internal constant DISCOUNT = 300; // 3%
    uint64 internal due;

    // expected numbers for FACE / DISCOUNT / FEE_BPS
    uint256 internal constant PRICE = 970e6; // 1000 - 30
    uint256 internal constant FEE = 3e6; // 10% of 30
    uint256 internal constant TO_INVESTOR = 997e6; // 1000 - 3

    event Registered(
        uint256 indexed id,
        address indexed seller,
        address indexed buyer,
        bytes32 invoiceHash,
        uint256 faceAmount,
        uint64 dueDate,
        uint16 discountBps
    );
    event Confirmed(uint256 indexed id, address indexed buyer);
    event Funded(uint256 indexed id, address indexed investor, uint256 price);
    event Repaid(uint256 indexed id, address indexed payer, uint256 toInvestor, uint256 fee);
    event FunderAllowed(address indexed funder, bool allowed);
    event Defaulted(uint256 indexed id, address indexed caller);
    event FeeBpsUpdated(uint16 oldFeeBps, uint16 newFeeBps);
    event FeeRecipientUpdated(address indexed oldRecipient, address indexed newRecipient);

    function setUp() public {
        vm.warp(1_796_000_000); // a realistic Dec-2026 timestamp
        usdc = new MockUSDC();
        market = new InvoiceMarket(IERC20(address(usdc)), owner, treasury, FEE_BPS, GRACE);
        due = uint64(block.timestamp + 30 days);
        vm.prank(owner);
        market.setFunderAllowed(investor, true);

        usdc.mint(investor, 1_000_000e6);
        usdc.mint(buyer, 1_000_000e6);
        vm.prank(investor);
        usdc.approve(address(market), type(uint256).max);
        vm.prank(buyer);
        usdc.approve(address(market), type(uint256).max);
    }

    // ------------------------------------------------------------------ helpers

    function _register() internal returns (uint256 id) {
        vm.prank(seller);
        id = market.register(HASH, buyer, FACE, due, DISCOUNT);
    }

    function _confirmed() internal returns (uint256 id) {
        id = _register();
        vm.prank(buyer);
        market.confirm(id);
    }

    function _funded() internal returns (uint256 id) {
        id = _confirmed();
        vm.prank(investor);
        market.fund(id);
    }

    function _status(uint256 id) internal view returns (InvoiceMarket.Status) {
        return market.getReceivable(id).status;
    }

    function _invalidStatus(InvoiceMarket.Status s) internal pure returns (bytes memory) {
        return abi.encodeWithSelector(InvoiceMarket.InvalidStatus.selector, s);
    }

    // ------------------------------------------------------------------ constructor

    function test_constructor_setsState() public view {
        assertEq(address(market.usdc()), address(usdc));
        assertEq(market.owner(), owner);
        assertEq(market.feeRecipient(), treasury);
        assertEq(market.feeBps(), FEE_BPS);
        assertEq(market.gracePeriod(), GRACE);
        assertEq(market.nextId(), 1);
    }

    function test_constructor_revertsOnBadArgs() public {
        vm.expectRevert(InvoiceMarket.ZeroAddress.selector);
        new InvoiceMarket(IERC20(address(0)), owner, treasury, FEE_BPS, GRACE);
        vm.expectRevert(InvoiceMarket.ZeroAddress.selector);
        new InvoiceMarket(IERC20(address(usdc)), owner, address(0), FEE_BPS, GRACE);
        vm.expectRevert(InvoiceMarket.FeeTooHigh.selector);
        new InvoiceMarket(IERC20(address(usdc)), owner, treasury, 2_001, GRACE);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableInvalidOwner.selector, address(0)));
        new InvoiceMarket(IERC20(address(usdc)), address(0), treasury, FEE_BPS, GRACE);
    }

    // ------------------------------------------------------------------ register

    function test_register_storesReceivableAndEmits() public {
        vm.expectEmit(address(market));
        emit Registered(1, seller, buyer, HASH, FACE, due, DISCOUNT);
        uint256 id = _register();

        assertEq(id, 1);
        assertEq(market.nextId(), 2);
        assertEq(market.idOfHash(seller, HASH), 1);
        assertEq(market.idOfHash(stranger, HASH), 0);
        InvoiceMarket.Receivable memory r = market.getReceivable(id);
        assertEq(r.invoiceHash, HASH);
        assertEq(r.seller, seller);
        assertEq(r.buyer, buyer);
        assertEq(r.investor, address(0));
        assertEq(r.faceAmount, FACE);
        assertEq(r.fundedAmount, 0);
        assertEq(r.dueDate, due);
        assertEq(r.fundedAt, 0);
        assertEq(r.discountBps, DISCOUNT);
        assertEq(r.feeBps, 0);
        assertEq(uint8(r.status), uint8(InvoiceMarket.Status.Registered));
    }

    function test_register_idsIncrement() public {
        _register();
        vm.prank(seller);
        uint256 id2 = market.register(keccak256("other"), buyer, FACE, due, DISCOUNT);
        assertEq(id2, 2);
    }

    function test_register_revertsOnDuplicateHash() public {
        _register();
        // same seller, same terms
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(InvoiceMarket.DuplicateHash.selector, 1));
        market.register(HASH, buyer, FACE, due, DISCOUNT);
        // same seller, different buyer and terms: still a duplicate
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(InvoiceMarket.DuplicateHash.selector, 1));
        market.register(HASH, stranger, 5e6, due + 1, 100);
    }

    /// Front-running / squatting: a copier who registers the seller's hash first doesn't block the seller.
    function test_register_copiedHashDoesNotBlockRealSeller() public {
        // the copier gets in first with the exact same hash, buyer and terms
        vm.prank(stranger);
        uint256 copyId = market.register(HASH, buyer, FACE, due, DISCOUNT);
        // the real seller's registration still goes through, in its own slot
        uint256 realId = _register();
        assertEq(copyId, 1);
        assertEq(realId, 2);
        assertEq(market.idOfHash(stranger, HASH), copyId);
        assertEq(market.idOfHash(seller, HASH), realId);
        assertEq(market.getReceivable(realId).seller, seller);
        assertEq(market.getReceivable(copyId).seller, stranger);

        // the buyer confirms only the real one; the copy can't be funded without the buyer's confirmation
        vm.prank(buyer);
        market.confirm(realId);
        vm.prank(investor);
        vm.expectRevert(abi.encodeWithSelector(InvoiceMarket.InvalidStatus.selector, InvoiceMarket.Status.Registered));
        market.fund(copyId);
        vm.prank(investor);
        market.fund(realId);
        assertEq(market.getReceivable(realId).investor, investor);
    }

    function test_register_revertsOnZeroHash() public {
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.ZeroHash.selector);
        market.register(bytes32(0), buyer, FACE, due, DISCOUNT);
    }

    function test_register_revertsOnZeroBuyer() public {
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.ZeroAddress.selector);
        market.register(HASH, address(0), FACE, due, DISCOUNT);
    }

    function test_register_revertsWhenSellerIsBuyer() public {
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.SellerIsBuyer.selector);
        market.register(HASH, seller, FACE, due, DISCOUNT);
    }

    function test_register_revertsOnZeroAmount() public {
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.ZeroAmount.selector);
        market.register(HASH, buyer, 0, due, DISCOUNT);
    }

    function test_register_revertsOnHugeAmount() public {
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.AmountTooLarge.selector);
        market.register(HASH, buyer, uint256(type(uint128).max) + 1, due, DISCOUNT);
    }

    function test_register_revertsOnZeroDiscount() public {
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.InvalidDiscount.selector);
        market.register(HASH, buyer, FACE, due, 0);
    }

    function test_register_revertsOnDiscountAboveMax() public {
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.InvalidDiscount.selector);
        market.register(HASH, buyer, FACE, due, 5_001);
    }

    function test_register_acceptsMaxDiscount() public {
        vm.prank(seller);
        uint256 id = market.register(HASH, buyer, FACE, due, 5_000);
        (uint256 price,) = market.quote(id);
        assertEq(price, FACE / 2);
    }

    function test_register_revertsOnPastOrCurrentDueDate() public {
        vm.startPrank(seller);
        vm.expectRevert(InvoiceMarket.InvalidDueDate.selector);
        market.register(HASH, buyer, FACE, uint64(block.timestamp), DISCOUNT);
        vm.expectRevert(InvoiceMarket.InvalidDueDate.selector);
        market.register(HASH, buyer, FACE, uint64(block.timestamp - 1), DISCOUNT);
        vm.stopPrank();
    }

    function test_register_acceptsShortDemoDueDate() public {
        vm.prank(seller);
        uint256 id = market.register(HASH, buyer, FACE, uint64(block.timestamp + 60), DISCOUNT);
        assertEq(market.getReceivable(id).dueDate, block.timestamp + 60);
    }

    // ------------------------------------------------------------------ confirm

    function test_confirm_byBuyer() public {
        uint256 id = _register();
        vm.expectEmit(address(market));
        emit Confirmed(id, buyer);
        vm.prank(buyer);
        market.confirm(id);
        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Confirmed));
    }

    function test_confirm_revertsForSellerAndStranger() public {
        uint256 id = _register();
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.NotBuyer.selector);
        market.confirm(id);
        vm.prank(stranger);
        vm.expectRevert(InvoiceMarket.NotBuyer.selector);
        market.confirm(id);
    }

    function test_confirm_revertsTwice() public {
        uint256 id = _confirmed();
        vm.prank(buyer);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Confirmed));
        market.confirm(id);
    }

    function test_confirm_revertsOnUnknownId() public {
        vm.prank(buyer);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.None));
        market.confirm(42);
    }

    function test_confirm_revertsAtOrAfterDueDate() public {
        uint256 id = _register();
        vm.warp(due);
        vm.prank(buyer);
        vm.expectRevert(InvoiceMarket.PastDue.selector);
        market.confirm(id);
    }

    // ------------------------------------------------------------------ fund

    function test_fund_paysSellerDirectly() public {
        uint256 id = _confirmed();
        uint256 investorBefore = usdc.balanceOf(investor);

        vm.expectEmit(address(market));
        emit Funded(id, investor, PRICE);
        vm.prank(investor);
        market.fund(id);

        assertEq(usdc.balanceOf(seller), PRICE);
        assertEq(usdc.balanceOf(investor), investorBefore - PRICE);
        assertEq(usdc.balanceOf(address(market)), 0, "market never holds USDC");

        InvoiceMarket.Receivable memory r = market.getReceivable(id);
        assertEq(uint8(r.status), uint8(InvoiceMarket.Status.Funded));
        assertEq(r.investor, investor);
        assertEq(r.fundedAmount, PRICE);
        assertEq(r.fundedAt, block.timestamp);
        assertEq(r.feeBps, FEE_BPS);
    }

    function test_fund_revertsBeforeConfirm() public {
        uint256 id = _register();
        vm.prank(investor);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Registered));
        market.fund(id);
    }

    function test_fund_revertsOnUnknownId() public {
        vm.prank(investor);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.None));
        market.fund(7);
    }

    function test_fund_revertsTwice() public {
        uint256 id = _funded();
        vm.prank(stranger);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Funded));
        market.fund(id);
        vm.prank(investor);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Funded));
        market.fund(id);
    }

    function test_fund_revertsWhenSellerFundsOwnReceivable() public {
        uint256 id = _confirmed();
        usdc.mint(seller, FACE);
        vm.startPrank(seller);
        usdc.approve(address(market), FACE);
        vm.expectRevert(InvoiceMarket.SelfFunding.selector);
        market.fund(id);
        vm.stopPrank();
    }

    function test_fund_revertsWhenBuyerFundsOwnReceivable() public {
        uint256 id = _confirmed();
        vm.prank(buyer);
        vm.expectRevert(InvoiceMarket.SelfFunding.selector);
        market.fund(id);
    }

    function test_fund_revertsAtOrAfterDueDate() public {
        uint256 id = _confirmed();
        vm.warp(due);
        vm.prank(investor);
        vm.expectRevert(InvoiceMarket.PastDue.selector);
        market.fund(id);
    }

    function test_fund_revertsWithoutAllowance() public {
        uint256 id = _confirmed();
        usdc.mint(stranger, FACE);
        vm.prank(owner);
        market.setFunderAllowed(stranger, true);
        vm.prank(stranger);
        vm.expectRevert(
            abi.encodeWithSelector(IERC20Errors.ERC20InsufficientAllowance.selector, address(market), 0, PRICE)
        );
        market.fund(id);
        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Confirmed), "state rolled back");
    }

    function test_fund_revertsWithoutBalance() public {
        uint256 id = _confirmed();
        vm.prank(owner);
        market.setFunderAllowed(stranger, true);
        vm.startPrank(stranger);
        usdc.approve(address(market), PRICE);
        vm.expectRevert(
            abi.encodeWithSelector(IERC20Errors.ERC20InsufficientBalance.selector, stranger, 0, PRICE)
        );
        market.fund(id);
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ funder allowlist

    function test_fund_revertsForNonAllowlistedFunder() public {
        uint256 id = _confirmed();
        usdc.mint(stranger, FACE);
        vm.startPrank(stranger);
        usdc.approve(address(market), PRICE);
        vm.expectRevert(InvoiceMarket.FunderNotAllowed.selector);
        market.fund(id);
        vm.stopPrank();
        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Confirmed));
        assertEq(usdc.balanceOf(seller), 0);
    }

    function test_fund_succeedsOnceAllowlisted() public {
        uint256 id = _confirmed();
        usdc.mint(stranger, FACE);
        vm.prank(stranger);
        usdc.approve(address(market), PRICE);
        vm.prank(owner);
        market.setFunderAllowed(stranger, true);
        vm.prank(stranger);
        market.fund(id);
        assertEq(market.getReceivable(id).investor, stranger);
        assertEq(usdc.balanceOf(seller), PRICE);
    }

    function test_fund_revertsAfterFunderRemoved() public {
        uint256 id = _confirmed();
        vm.prank(owner);
        market.setFunderAllowed(investor, false);
        vm.prank(investor);
        vm.expectRevert(InvoiceMarket.FunderNotAllowed.selector);
        market.fund(id);
    }

    function test_fund_allowlistedSellerOrBuyerStillCannotSelfFund() public {
        uint256 id = _confirmed();
        vm.startPrank(owner);
        market.setFunderAllowed(seller, true);
        market.setFunderAllowed(buyer, true);
        vm.stopPrank();
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.SelfFunding.selector);
        market.fund(id);
        vm.prank(buyer);
        vm.expectRevert(InvoiceMarket.SelfFunding.selector);
        market.fund(id);
    }

    function test_removedFunder_stillGetsRepaid() public {
        uint256 id = _funded();
        vm.prank(owner);
        market.setFunderAllowed(investor, false);
        uint256 before = usdc.balanceOf(investor);
        vm.prank(buyer);
        market.repay(id);
        assertEq(usdc.balanceOf(investor) - before, TO_INVESTOR);
    }

    function test_admin_setFunderAllowed_emitsAndToggles() public {
        assertFalse(market.isFunderAllowed(stranger));
        vm.expectEmit(address(market));
        emit FunderAllowed(stranger, true);
        vm.prank(owner);
        market.setFunderAllowed(stranger, true);
        assertTrue(market.isFunderAllowed(stranger));

        vm.expectEmit(address(market));
        emit FunderAllowed(stranger, false);
        vm.prank(owner);
        market.setFunderAllowed(stranger, false);
        assertFalse(market.isFunderAllowed(stranger));
    }

    function test_admin_setFunderAllowed_revertsForNonOwnerOrZero() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        market.setFunderAllowed(stranger, true);
        vm.prank(investor); // an allowlisted funder can't add others either
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, investor));
        market.setFunderAllowed(stranger, true);
        vm.prank(owner);
        vm.expectRevert(InvoiceMarket.ZeroAddress.selector);
        market.setFunderAllowed(address(0), true);
    }

    // ------------------------------------------------------------------ repay

    function test_repay_paysInvestorAndFee() public {
        uint256 id = _funded();
        uint256 buyerBefore = usdc.balanceOf(buyer);
        uint256 investorBefore = usdc.balanceOf(investor);

        vm.expectEmit(address(market));
        emit Repaid(id, buyer, TO_INVESTOR, FEE);
        vm.prank(buyer);
        market.repay(id);

        assertEq(usdc.balanceOf(buyer), buyerBefore - FACE);
        assertEq(usdc.balanceOf(investor), investorBefore + TO_INVESTOR);
        assertEq(usdc.balanceOf(treasury), FEE);
        assertEq(usdc.balanceOf(address(market)), 0);
        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Repaid));
        // investor net profit = yield minus fee = 30 - 3
        assertEq(TO_INVESTOR - PRICE, 27e6);
    }

    function test_repay_afterDefault_stillPaysInvestor() public {
        uint256 id = _funded();
        vm.warp(uint256(due) + GRACE + 1);
        market.markDefaulted(id);

        uint256 investorBefore = usdc.balanceOf(investor);
        vm.prank(buyer);
        market.repay(id);
        assertEq(usdc.balanceOf(investor), investorBefore + TO_INVESTOR);
        assertEq(usdc.balanceOf(treasury), FEE);
        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Repaid));
    }

    function test_repay_revertsForStrangerSellerInvestor() public {
        uint256 id = _funded();
        usdc.mint(stranger, FACE);
        vm.prank(stranger);
        usdc.approve(address(market), FACE);

        address[3] memory callers = [stranger, seller, investor];
        for (uint256 i; i < callers.length; i++) {
            vm.prank(callers[i]);
            vm.expectRevert(InvoiceMarket.NotAuthorizedRepayer.selector);
            market.repay(id);
        }
    }

    function test_repay_revertsWhenRegistered() public {
        uint256 id = _register();
        vm.prank(buyer);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Registered));
        market.repay(id);
    }

    function test_repay_revertsWhenConfirmed() public {
        uint256 id = _confirmed();
        vm.prank(buyer);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Confirmed));
        market.repay(id);
    }

    function test_repay_revertsTwice() public {
        uint256 id = _funded();
        vm.prank(buyer);
        market.repay(id);
        vm.prank(buyer);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Repaid));
        market.repay(id);
    }

    function test_repay_revertsOnUnknownId() public {
        vm.prank(buyer);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.None));
        market.repay(99);
    }

    function test_repay_revertsWithoutAllowance() public {
        uint256 id = _funded();
        vm.prank(buyer);
        usdc.approve(address(market), FACE - 1);
        vm.prank(buyer);
        vm.expectRevert(); // the first transfer (to investor) succeeds, the fee transfer runs out of allowance
        market.repay(id);
        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Funded), "state rolled back");
        assertEq(usdc.balanceOf(treasury), 0);
    }

    function test_repay_withZeroFeeSkipsFeeTransfer() public {
        vm.prank(owner);
        market.setFeeBps(0);
        uint256 id = _funded();
        vm.prank(buyer);
        market.repay(id);
        assertEq(usdc.balanceOf(treasury), 0);
        assertEq(usdc.balanceOf(investor), 1_000_000e6 - PRICE + FACE);
    }

    // ------------------------------------------------------------------ recourse (seller repays after default)

    function _defaulted() internal returns (uint256 id) {
        id = _funded();
        vm.warp(uint256(due) + GRACE + 1);
        market.markDefaulted(id);
        usdc.mint(seller, FACE);
        vm.prank(seller);
        usdc.approve(address(market), FACE);
    }

    function test_recourse_sellerRepaysAfterDefault_funderPaidAsNormal() public {
        uint256 id = _defaulted();
        uint256 sellerBefore = usdc.balanceOf(seller);
        uint256 buyerBefore = usdc.balanceOf(buyer);
        uint256 investorBefore = usdc.balanceOf(investor);

        vm.expectEmit(address(market));
        emit Repaid(id, seller, TO_INVESTOR, FEE);
        vm.prank(seller);
        market.repay(id);

        assertEq(sellerBefore - usdc.balanceOf(seller), FACE, "seller paid face");
        assertEq(usdc.balanceOf(buyer), buyerBefore, "buyer paid nothing");
        assertEq(usdc.balanceOf(investor) - investorBefore, TO_INVESTOR, "funder paid as normal");
        assertEq(usdc.balanceOf(treasury), FEE);
        assertEq(usdc.balanceOf(address(market)), 0);
        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Repaid));
    }

    function test_recourse_sellerCannotRepayBeforeDefault() public {
        uint256 id = _funded();
        usdc.mint(seller, FACE);
        vm.startPrank(seller);
        usdc.approve(address(market), FACE);
        vm.expectRevert(InvoiceMarket.NotAuthorizedRepayer.selector);
        market.repay(id);
        vm.stopPrank();
        // still not allowed after the due date while the grace period runs (status is still Funded)
        vm.warp(uint256(due) + 1);
        vm.prank(seller);
        vm.expectRevert(InvoiceMarket.NotAuthorizedRepayer.selector);
        market.repay(id);
    }

    function test_recourse_strangerAndFunderStillCannotRepayAfterDefault() public {
        uint256 id = _defaulted();
        usdc.mint(stranger, FACE);
        vm.prank(stranger);
        usdc.approve(address(market), FACE);

        address[2] memory callers = [stranger, investor];
        for (uint256 i; i < callers.length; i++) {
            vm.prank(callers[i]);
            vm.expectRevert(InvoiceMarket.NotAuthorizedRepayer.selector);
            market.repay(id);
        }
        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Defaulted));
    }

    function test_recourse_sellerWithoutAllowanceReverts() public {
        uint256 id = _defaulted();
        vm.prank(seller);
        usdc.approve(address(market), 0);
        vm.prank(seller);
        vm.expectRevert(
            abi.encodeWithSelector(IERC20Errors.ERC20InsufficientAllowance.selector, address(market), 0, TO_INVESTOR)
        );
        market.repay(id);
        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Defaulted));
    }

    function test_recourse_cannotRepayTwice() public {
        uint256 id = _defaulted();
        vm.prank(seller);
        market.repay(id);
        vm.prank(buyer);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Repaid));
        market.repay(id);
        vm.prank(seller);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Repaid));
        market.repay(id);
    }

    function test_recourse_sellerCannotRepayUnfundedReceivable() public {
        uint256 id = _confirmed();
        vm.warp(uint256(due) + GRACE + 1);
        vm.prank(seller);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Confirmed));
        market.repay(id);
    }

    // ------------------------------------------------------------------ markDefaulted

    function test_markDefaulted_byAnyoneAfterGrace() public {
        uint256 id = _funded();
        uint256 sellerBal = usdc.balanceOf(seller);
        uint256 investorBal = usdc.balanceOf(investor);
        vm.warp(uint256(due) + GRACE + 1);

        vm.expectEmit(address(market));
        emit Defaulted(id, stranger);
        vm.prank(stranger);
        market.markDefaulted(id);

        assertEq(uint8(_status(id)), uint8(InvoiceMarket.Status.Defaulted));
        assertEq(usdc.balanceOf(seller), sellerBal, "no funds move");
        assertEq(usdc.balanceOf(investor), investorBal, "no funds move");
    }

    function test_markDefaulted_revertsBeforeDueDate() public {
        uint256 id = _funded();
        vm.expectRevert(InvoiceMarket.GracePeriodNotOver.selector);
        market.markDefaulted(id);
    }

    function test_markDefaulted_revertsInsideGrace() public {
        uint256 id = _funded();
        vm.warp(uint256(due) + GRACE); // boundary: exactly dueDate + grace is still inside
        vm.expectRevert(InvoiceMarket.GracePeriodNotOver.selector);
        market.markDefaulted(id);
    }

    function test_markDefaulted_revertsWhenNotFunded() public {
        uint256 id = _confirmed();
        vm.warp(uint256(due) + GRACE + 1);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Confirmed));
        market.markDefaulted(id);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.None));
        market.markDefaulted(1234);
    }

    function test_markDefaulted_revertsWhenRepaidOrTwice() public {
        uint256 id = _funded();
        vm.warp(uint256(due) + GRACE + 1);
        market.markDefaulted(id);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Defaulted));
        market.markDefaulted(id);

        vm.prank(buyer);
        market.repay(id);
        vm.expectRevert(_invalidStatus(InvoiceMarket.Status.Repaid));
        market.markDefaulted(id);
    }

    function test_markDefaulted_zeroGraceDemo() public {
        InvoiceMarket m = new InvoiceMarket(IERC20(address(usdc)), owner, treasury, FEE_BPS, 0);
        vm.prank(owner);
        m.setFunderAllowed(investor, true);
        vm.prank(seller);
        uint256 id = m.register(HASH, buyer, FACE, uint64(block.timestamp + 60), DISCOUNT);
        vm.prank(buyer);
        m.confirm(id);
        vm.startPrank(investor);
        usdc.approve(address(m), PRICE);
        m.fund(id);
        vm.stopPrank();
        vm.warp(block.timestamp + 61);
        m.markDefaulted(id);
        assertEq(uint8(m.getReceivable(id).status), uint8(InvoiceMarket.Status.Defaulted));
    }

    // ------------------------------------------------------------------ fee math and rounding

    function test_feeMath_roundsDown() public {
        // face 0.999999 USDC, 3.33% discount, 10% fee on yield
        vm.prank(seller);
        uint256 id = market.register(HASH, buyer, 999_999, due, 333);
        // discount = floor(999_999 * 333 / 10_000) = floor(33_299.9667) = 33_299
        // price    = 999_999 - 33_299 = 966_700
        // fee      = floor(33_299 * 1_000 / 10_000) = 3_329
        (uint256 price, uint256 fee) = market.quote(id);
        assertEq(price, 966_700);
        assertEq(fee, 3_329);

        vm.prank(buyer);
        market.confirm(id);
        uint256 investorStart = usdc.balanceOf(investor);
        vm.prank(investor);
        market.fund(id);
        vm.prank(buyer);
        market.repay(id);

        assertEq(usdc.balanceOf(seller), 966_700);
        assertEq(usdc.balanceOf(treasury), 3_329);
        assertEq(usdc.balanceOf(investor), investorStart - 966_700 + 996_670);
    }

    function test_feeMath_dustFaceGivesZeroYieldAndZeroFee() public {
        // face 1 base unit: discount floors to 0, so price = face, yield = 0, fee = 0
        vm.prank(seller);
        uint256 id = market.register(HASH, buyer, 1, due, 1);
        (uint256 price, uint256 fee) = market.quote(id);
        assertEq(price, 1);
        assertEq(fee, 0);
        vm.prank(buyer);
        market.confirm(id);
        vm.prank(investor);
        market.fund(id);
        vm.prank(buyer);
        market.repay(id);
        assertEq(usdc.balanceOf(treasury), 0);
        assertEq(usdc.balanceOf(seller), 1);
    }

    function test_feeMath_maxFeeNeverTouchesPrincipal() public {
        vm.prank(owner);
        market.setFeeBps(2_000);
        uint256 id = _funded();
        uint256 investorBefore = usdc.balanceOf(investor);
        vm.prank(buyer);
        market.repay(id);
        // yield 30, fee 20% = 6, investor gets 994 >= price 970
        assertEq(usdc.balanceOf(treasury), 6e6);
        assertEq(usdc.balanceOf(investor) - investorBefore, 994e6);
        assertGe(994e6, PRICE);
    }

    function test_feeChangeAfterFunding_doesNotAffectFundedReceivable() public {
        uint256 id = _funded();
        vm.prank(owner);
        market.setFeeBps(2_000);
        (uint256 price, uint256 fee) = market.quote(id);
        assertEq(price, PRICE);
        assertEq(fee, FEE, "quote uses the fee fixed at funding");
        vm.prank(buyer);
        market.repay(id);
        assertEq(usdc.balanceOf(treasury), FEE);
    }

    function test_quote_beforeFundingUsesCurrentRate() public {
        uint256 id = _register();
        (uint256 price, uint256 fee) = market.quote(id);
        assertEq(price, PRICE);
        assertEq(fee, FEE);
        vm.prank(owner);
        market.setFeeBps(0);
        (, fee) = market.quote(id);
        assertEq(fee, 0);
    }

    function test_quote_and_getReceivable_unknownIdAreZero() public view {
        (uint256 price, uint256 fee) = market.quote(5);
        assertEq(price, 0);
        assertEq(fee, 0);
        InvoiceMarket.Receivable memory r = market.getReceivable(5);
        assertEq(uint8(r.status), uint8(InvoiceMarket.Status.None));
        assertEq(r.seller, address(0));
    }

    // ------------------------------------------------------------------ admin

    function test_admin_setFeeBps() public {
        vm.expectEmit(address(market));
        emit FeeBpsUpdated(FEE_BPS, 500);
        vm.prank(owner);
        market.setFeeBps(500);
        assertEq(market.feeBps(), 500);
    }

    function test_admin_setFeeBps_revertsAboveCapOrNonOwner() public {
        vm.prank(owner);
        vm.expectRevert(InvoiceMarket.FeeTooHigh.selector);
        market.setFeeBps(2_001);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        market.setFeeBps(0);
    }

    function test_admin_setFeeRecipient() public {
        vm.expectEmit(address(market));
        emit FeeRecipientUpdated(treasury, stranger);
        vm.prank(owner);
        market.setFeeRecipient(stranger);
        assertEq(market.feeRecipient(), stranger);
        uint256 id = _funded();
        vm.prank(buyer);
        market.repay(id);
        assertEq(usdc.balanceOf(stranger), FEE);
    }

    function test_admin_setFeeRecipient_revertsOnZeroOrNonOwner() public {
        vm.prank(owner);
        vm.expectRevert(InvoiceMarket.ZeroAddress.selector);
        market.setFeeRecipient(address(0));
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        market.setFeeRecipient(stranger);
    }

    function test_admin_ownershipIsTwoStep() public {
        vm.prank(owner);
        market.transferOwnership(stranger);
        assertEq(market.owner(), owner);
        vm.prank(stranger);
        market.acceptOwnership();
        assertEq(market.owner(), stranger);
    }

    // ------------------------------------------------------------------ full flow + fuzz

    function test_fullFlow_balancesAddUp() public {
        uint256 id = _funded();
        vm.prank(buyer);
        market.repay(id);
        // buyer paid FACE; seller got PRICE; investor net +27; treasury +3
        assertEq(usdc.balanceOf(seller), PRICE);
        assertEq(usdc.balanceOf(buyer), 1_000_000e6 - FACE);
        assertEq(usdc.balanceOf(investor), 1_000_000e6 - PRICE + TO_INVESTOR);
        assertEq(usdc.balanceOf(treasury), FEE);
        assertEq(usdc.balanceOf(address(market)), 0);
    }

    function testFuzz_amountsDiscountAndFee(uint256 face, uint16 discountBps, uint16 feeBps_) public {
        face = bound(face, 1, type(uint128).max);
        discountBps = uint16(bound(discountBps, 1, 5_000));
        feeBps_ = uint16(bound(feeBps_, 0, 2_000));

        vm.prank(owner);
        market.setFeeBps(feeBps_);

        address inv = makeAddr("fuzzInvestor");
        vm.prank(owner);
        market.setFunderAllowed(inv, true);
        address buy = makeAddr("fuzzBuyer");
        usdc.mint(inv, face);
        usdc.mint(buy, face);
        vm.prank(inv);
        usdc.approve(address(market), face);
        vm.prank(buy);
        usdc.approve(address(market), face);

        vm.prank(seller);
        uint256 id = market.register(keccak256(abi.encode(face, discountBps, feeBps_)), buy, face, due, discountBps);
        vm.prank(buy);
        market.confirm(id);
        vm.prank(inv);
        market.fund(id);
        vm.prank(buy);
        market.repay(id);

        uint256 expectedPrice = face - (face * discountBps) / 10_000;
        uint256 yield_ = face - expectedPrice;
        uint256 expectedFee = (yield_ * feeBps_) / 10_000;

        assertEq(usdc.balanceOf(seller), expectedPrice, "seller gets price");
        assertEq(usdc.balanceOf(treasury), expectedFee, "treasury gets fee");
        assertEq(usdc.balanceOf(inv), face - expectedPrice + (face - expectedFee), "investor gets face - fee");
        assertEq(usdc.balanceOf(buy), 0, "buyer paid face");
        assertEq(usdc.balanceOf(address(market)), 0, "market holds nothing");
        assertLe(expectedFee, yield_, "fee never exceeds yield");
        assertGe(face - expectedFee, expectedPrice, "investor never loses principal");
        assertGe(expectedPrice, face / 2, "price >= half of face");
        assertGt(expectedPrice, 0);
    }
}

/// @notice Reentrancy attempts through a malicious token that calls back into the market mid-transfer.
contract InvoiceMarketReentrancyTest is Test {
    InvoiceMarket internal market;
    ReentrantToken internal evil;

    address internal owner = makeAddr("owner");
    address internal treasury = makeAddr("treasury");
    address internal seller = makeAddr("seller");
    address internal buyer = makeAddr("buyer");
    address internal investor = makeAddr("investor");

    uint256 internal constant FACE = 1_000e6;
    uint64 internal due;

    function setUp() public {
        vm.warp(1_796_000_000);
        evil = new ReentrantToken();
        market = new InvoiceMarket(IERC20(address(evil)), owner, treasury, 1_000, 1 days);
        due = uint64(block.timestamp + 30 days);
        vm.prank(owner);
        market.setFunderAllowed(investor, true);
        evil.mint(investor, 10_000e6);
        evil.mint(buyer, 10_000e6);
        vm.prank(investor);
        evil.approve(address(market), type(uint256).max);
        vm.prank(buyer);
        evil.approve(address(market), type(uint256).max);
    }

    function _confirmed(bytes32 h) internal returns (uint256 id) {
        vm.prank(seller);
        id = market.register(h, buyer, FACE, due, 300);
        vm.prank(buyer);
        market.confirm(id);
    }

    function _guardError() internal pure returns (bytes memory) {
        return abi.encodeWithSelector(ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
    }

    function test_reentrancy_fundReenteringFundIsBlocked() public {
        uint256 id1 = _confirmed("a");
        uint256 id2 = _confirmed("b");
        evil.arm(address(market), abi.encodeCall(InvoiceMarket.fund, (id2)));

        vm.prank(investor);
        market.fund(id1);

        assertTrue(evil.reentryAttempted());
        assertFalse(evil.reentrySucceeded());
        assertEq(evil.reentryRevertData(), _guardError());
        assertEq(uint8(market.getReceivable(id1).status), uint8(InvoiceMarket.Status.Funded));
        assertEq(uint8(market.getReceivable(id2).status), uint8(InvoiceMarket.Status.Confirmed));
        assertEq(evil.balanceOf(seller), 970e6, "seller paid exactly once");
    }

    function test_reentrancy_fundReenteringSameIdIsBlocked() public {
        uint256 id = _confirmed("a");
        evil.arm(address(market), abi.encodeCall(InvoiceMarket.fund, (id)));
        vm.prank(investor);
        market.fund(id);
        assertFalse(evil.reentrySucceeded());
        assertEq(evil.reentryRevertData(), _guardError());
        assertEq(evil.balanceOf(seller), 970e6);
    }

    function test_reentrancy_repayReenteringRepayIsBlocked() public {
        uint256 id = _confirmed("a");
        vm.prank(investor);
        market.fund(id);

        evil.arm(address(market), abi.encodeCall(InvoiceMarket.repay, (id)));
        uint256 investorBefore = evil.balanceOf(investor);
        vm.prank(buyer);
        market.repay(id);

        assertTrue(evil.reentryAttempted());
        assertFalse(evil.reentrySucceeded());
        assertEq(evil.reentryRevertData(), _guardError());
        assertEq(evil.balanceOf(investor) - investorBefore, 997e6, "investor paid exactly once");
        assertEq(evil.balanceOf(treasury), 3e6);
        assertEq(uint8(market.getReceivable(id).status), uint8(InvoiceMarket.Status.Repaid));
    }

    function test_reentrancy_recourseRepayReenteringRepayIsBlocked() public {
        uint256 id = _confirmed("a");
        vm.prank(investor);
        market.fund(id);
        vm.warp(uint256(due) + 1 days + 1);
        market.markDefaulted(id);
        evil.mint(seller, FACE);
        vm.prank(seller);
        evil.approve(address(market), FACE);

        evil.arm(address(market), abi.encodeCall(InvoiceMarket.repay, (id)));
        uint256 investorBefore = evil.balanceOf(investor);
        vm.prank(seller);
        market.repay(id);

        assertFalse(evil.reentrySucceeded());
        assertEq(evil.reentryRevertData(), _guardError());
        assertEq(evil.balanceOf(investor) - investorBefore, 997e6, "funder paid exactly once");
    }

    function test_reentrancy_repayReenteringFundIsBlocked() public {
        uint256 id1 = _confirmed("a");
        vm.prank(investor);
        market.fund(id1);
        uint256 id2 = _confirmed("b");

        evil.arm(address(market), abi.encodeCall(InvoiceMarket.fund, (id2)));
        vm.prank(buyer);
        market.repay(id1);

        assertFalse(evil.reentrySucceeded());
        assertEq(evil.reentryRevertData(), _guardError());
        assertEq(uint8(market.getReceivable(id2).status), uint8(InvoiceMarket.Status.Confirmed));
    }
}
