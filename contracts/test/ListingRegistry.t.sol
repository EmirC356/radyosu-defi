// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {InvoiceMarket} from "../src/InvoiceMarket.sol";
import {ListingRegistry} from "../src/ListingRegistry.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";

contract ListingRegistryTest is Test {
    MockUSDC internal usdc;
    InvoiceMarket internal market;
    ListingRegistry internal registry;

    address internal owner = makeAddr("owner");
    address internal treasury = makeAddr("treasury");
    address internal seller = makeAddr("seller");
    address internal buyer = makeAddr("buyer");
    address internal funder = makeAddr("funder");
    address internal stranger = makeAddr("stranger");

    uint256 internal constant FACE = 20e6;
    uint16 internal constant DISCOUNT = 200;
    uint64 internal constant GRACE = 600;

    event Published(uint256 indexed id, address indexed publishedBy, bytes2 buyerCountry, uint16 sector);
    event Unpublished(uint256 indexed id, address indexed by);

    function setUp() public {
        usdc = new MockUSDC();
        market = new InvoiceMarket(IERC20(address(usdc)), owner, treasury, 1000, GRACE);
        registry = new ListingRegistry(address(market));
        vm.prank(owner);
        market.setFunderAllowed(funder, true);
        usdc.mint(funder, 1_000e6);
        usdc.mint(buyer, 1_000e6);
        usdc.mint(seller, 1_000e6);
    }

    // ------------------------------------------------------------------ helpers

    uint256 internal nonce;

    function _register() internal returns (uint256 id) {
        vm.prank(seller);
        id = market.register(keccak256(abi.encode("INV", nonce++)), buyer, FACE, uint64(vm.getBlockTimestamp() + 30 days), DISCOUNT);
    }

    function _confirmed() internal returns (uint256 id) {
        id = _register();
        vm.prank(buyer);
        market.confirm(id);
    }

    function _funded() internal returns (uint256 id) {
        id = _confirmed();
        _fund(id);
    }

    function _fund(uint256 id) internal {
        (uint256 price,) = market.quote(id);
        vm.startPrank(funder);
        usdc.approve(address(market), price);
        market.fund(id);
        vm.stopPrank();
    }

    function _assertListing(uint256 id, bytes2 c, uint16 s, address by, uint64 at) internal view {
        (bool listed, bytes2 country, uint16 sector, address publishedBy, uint64 publishedAt) = registry.getListing(id);
        assertTrue(listed);
        assertEq(country, c);
        assertEq(sector, s);
        assertEq(publishedBy, by);
        assertEq(publishedAt, at);
    }

    function _assertEmpty(uint256 id) internal view {
        (bool listed, bytes2 country, uint16 sector, address publishedBy, uint64 publishedAt) = registry.getListing(id);
        assertFalse(listed);
        assertEq(country, bytes2(0));
        assertEq(sector, 0);
        assertEq(publishedBy, address(0));
        assertEq(publishedAt, 0);
    }

    // ------------------------------------------------------------------ constructor

    function test_constructor_setsMarket() public view {
        assertEq(address(registry.market()), address(market));
        assertEq(registry.MIN_SECTOR(), 1);
        assertEq(registry.MAX_SECTOR(), 9);
    }

    function test_constructor_revertsOnZero() public {
        vm.expectRevert(ListingRegistry.ZeroAddress.selector);
        new ListingRegistry(address(0));
    }

    function test_constructor_revertsOnEOA() public {
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotAContract.selector, stranger));
        new ListingRegistry(stranger);
    }

    // ------------------------------------------------------------------ publish: happy paths

    function test_publish_bySeller_registered() public {
        uint256 id = _register();
        vm.expectEmit(true, true, false, true, address(registry));
        emit Published(id, seller, "DE", 1);
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        uint64 publishedAt = uint64(vm.getBlockTimestamp());
        _assertListing(id, "DE", 1, seller, publishedAt);

        // A Registered receivable past its due date can never be confirmed or funded, but the registry does not
        // check due dates: the listing stays, and a past-due receivable can still be listed (readers must filter).
        vm.warp(vm.getBlockTimestamp() + 30 days + 1);
        vm.prank(buyer);
        vm.expectRevert(InvoiceMarket.PastDue.selector);
        market.confirm(id);
        _assertListing(id, "DE", 1, seller, publishedAt);
        vm.prank(seller);
        registry.unpublish(id);
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        _assertListing(id, "DE", 1, seller, uint64(vm.getBlockTimestamp()));
    }

    function test_publish_byBuyer_confirmed() public {
        uint256 id = _confirmed();
        vm.warp(vm.getBlockTimestamp() + 1 days);
        vm.expectEmit(true, true, false, true, address(registry));
        emit Published(id, buyer, "US", 9);
        vm.prank(buyer);
        registry.publish(id, "US", 9);
        _assertListing(id, "US", 9, buyer, uint64(vm.getBlockTimestamp()));

        // a Confirmed receivable past its due date can no longer be funded, but it stays listable (readers filter)
        vm.warp(vm.getBlockTimestamp() + 30 days);
        (uint256 price,) = market.quote(id);
        vm.startPrank(funder);
        usdc.approve(address(market), price);
        vm.expectRevert(InvoiceMarket.PastDue.selector);
        market.fund(id);
        vm.stopPrank();
        vm.startPrank(buyer);
        registry.unpublish(id);
        registry.publish(id, "US", 9);
        vm.stopPrank();
        _assertListing(id, "US", 9, buyer, uint64(vm.getBlockTimestamp()));
    }

    function test_publish_doesNotAffectFunding() public {
        uint256 id = _confirmed();
        vm.prank(seller);
        registry.publish(id, "GB", 3);
        // any allowlisted funder can still fund: the listing restricts nothing
        (uint256 price,) = market.quote(id);
        vm.startPrank(funder);
        usdc.approve(address(market), price);
        market.fund(id);
        vm.stopPrank();
        InvoiceMarket.Receivable memory r = market.getReceivable(id);
        assertEq(uint8(r.status), uint8(InvoiceMarket.Status.Funded));
        assertEq(r.investor, funder);
        assertEq(usdc.balanceOf(address(registry)), 0);
        // funding did not touch the listing either
        _assertListing(id, "GB", 3, seller, uint64(vm.getBlockTimestamp()));
    }

    function test_unlistedReceivable_canBeFunded() public {
        // listed, then unlisted: funding works and pays the seller as usual (compare the never-listed
        // receivable in test_publish_revertsAfterFunded, funded through the same _fund helper)
        uint256 id = _confirmed();
        vm.prank(buyer);
        registry.publish(id, "FR", 6);
        vm.prank(seller);
        registry.unpublish(id);
        _assertEmpty(id);
        uint256 before = usdc.balanceOf(seller);
        (uint256 price,) = market.quote(id);
        _fund(id);
        InvoiceMarket.Receivable memory r = market.getReceivable(id);
        assertEq(uint8(r.status), uint8(InvoiceMarket.Status.Funded));
        assertEq(r.investor, funder);
        assertEq(usdc.balanceOf(seller), before + price);
        assertEq(usdc.balanceOf(address(registry)), 0);
        _assertEmpty(id);
    }

    // ------------------------------------------------------------------ publish: failures

    function test_publish_revertsForStranger() public {
        uint256 id = _confirmed();
        vm.prank(stranger);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.publish(id, "DE", 1);

        // The boundary: anyone can register their own receivable on the market naming any buyer, and list it as its
        // seller while it is still Registered. Only the buyer's confirmation says the debt exists.
        vm.prank(stranger);
        uint256 own = market.register(keccak256("STRANGER-INV"), buyer, FACE, uint64(vm.getBlockTimestamp() + 30 days), DISCOUNT);
        vm.prank(stranger);
        registry.publish(own, "DE", 1);
        _assertListing(own, "DE", 1, stranger, uint64(vm.getBlockTimestamp()));
        assertEq(uint8(market.getReceivable(own).status), uint8(InvoiceMarket.Status.Registered));
    }

    function test_publish_revertsForFunderAndOwner() public {
        uint256 id = _confirmed();
        vm.prank(funder);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.publish(id, "DE", 1);
        vm.prank(owner);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.publish(id, "DE", 1);
    }

    function test_publish_revertsForUnknownId() public {
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.UnknownReceivable.selector, 0));
        registry.publish(0, "DE", 1);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.UnknownReceivable.selector, 999));
        registry.publish(999, "DE", 1);
    }

    function test_publish_revertsAfterFunded() public {
        uint256 id = _funded();
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListable.selector, InvoiceMarket.Status.Funded));
        registry.publish(id, "DE", 1);
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListable.selector, InvoiceMarket.Status.Funded));
        registry.publish(id, "DE", 1);
        // check order: party before status, status before labels; the funder is now the investor but not a party
        vm.prank(stranger);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.publish(id, "DE", 1);
        vm.prank(funder);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.publish(id, "DE", 1);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListable.selector, InvoiceMarket.Status.Funded));
        registry.publish(id, "de", 0);
    }

    function test_publish_revertsWhenRepaid() public {
        uint256 id = _confirmed();
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        _fund(id);
        vm.startPrank(buyer);
        usdc.approve(address(market), FACE);
        market.repay(id);
        // status is checked before "already listed"
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListable.selector, InvoiceMarket.Status.Repaid));
        registry.publish(id, "DE", 1);
        vm.stopPrank();
        // only a party can remove the stale listing, also once repaid
        vm.prank(funder);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.unpublish(id);
        vm.startPrank(buyer);
        registry.unpublish(id);
        vm.stopPrank();
        _assertEmpty(id);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListable.selector, InvoiceMarket.Status.Repaid));
        registry.publish(id, "DE", 1);
    }

    function test_publish_revertsWhenDefaulted() public {
        uint256 id = _confirmed();
        vm.prank(buyer);
        registry.publish(id, "IT", 2);
        _fund(id);
        vm.warp(vm.getBlockTimestamp() + 30 days + GRACE + 1);
        market.markDefaulted(id);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListable.selector, InvoiceMarket.Status.Defaulted));
        registry.publish(id, "DE", 1);
        // only a party can remove the stale listing, also once defaulted; here the other party does
        vm.prank(stranger);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.unpublish(id);
        vm.prank(seller);
        registry.unpublish(id);
        _assertEmpty(id);
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListed.selector, id));
        registry.unpublish(id);
    }

    function test_publish_revertsOnBadCountry() public {
        uint256 id = _register();
        bytes2[7] memory bad = [bytes2("de"), bytes2("D1"), bytes2("@A"), bytes2("A["), bytes2(0), bytes2("D "), bytes2(0x4400)];
        for (uint256 i; i < bad.length; ++i) {
            vm.prank(seller);
            vm.expectRevert(abi.encodeWithSelector(ListingRegistry.InvalidCountry.selector, bad[i]));
            registry.publish(id, bad[i], 1);
        }
        // the edges are accepted, in both positions
        vm.prank(seller);
        registry.publish(id, "AZ", 1);
        _assertListing(id, "AZ", 1, seller, uint64(vm.getBlockTimestamp()));
        vm.prank(seller);
        registry.unpublish(id);
        vm.prank(seller);
        registry.publish(id, "ZA", 1);
        _assertListing(id, "ZA", 1, seller, uint64(vm.getBlockTimestamp()));
    }

    function test_publish_revertsOnBadSector() public {
        uint256 id = _register();
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.InvalidSector.selector, 0));
        registry.publish(id, "DE", 0);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.InvalidSector.selector, 10));
        registry.publish(id, "DE", 10);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.InvalidSector.selector, type(uint16).max));
        registry.publish(id, "DE", type(uint16).max);
        // check order: party before labels, country before sector
        vm.prank(stranger);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.publish(id, "de", 0);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.InvalidCountry.selector, bytes2("de")));
        registry.publish(id, "de", 0);
    }

    function test_publish_revertsWhenPublishedTwice() public {
        uint256 id = _register();
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.AlreadyListed.selector, id));
        registry.publish(id, "FR", 2);
        // check order: labels are validated before "already listed"
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.InvalidSector.selector, 0));
        registry.publish(id, "FR", 0);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.InvalidCountry.selector, bytes2("fr")));
        registry.publish(id, "fr", 2);
        _assertListing(id, "DE", 1, seller, uint64(vm.getBlockTimestamp()));
    }

    /// One listing per receivable: once one party lists, the other can't overwrite it.
    function test_publish_bothPartiesSameReceivable() public {
        uint256 id = _confirmed();
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.AlreadyListed.selector, id));
        registry.publish(id, "IT", 2);
        _assertListing(id, "DE", 1, seller, uint64(vm.getBlockTimestamp()));

        // the buyer can unpublish the seller's listing and list its own labels
        vm.prank(buyer);
        registry.unpublish(id);
        vm.prank(buyer);
        registry.publish(id, "IT", 2);
        _assertListing(id, "IT", 2, buyer, uint64(vm.getBlockTimestamp()));

        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.AlreadyListed.selector, id));
        registry.publish(id, "DE", 1);
    }

    function test_changeLabels_unpublishThenPublish() public {
        uint256 id = _register();
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        vm.warp(vm.getBlockTimestamp() + 1 hours);
        vm.startPrank(seller);
        registry.unpublish(id);
        registry.publish(id, "NL", 5);
        vm.stopPrank();
        _assertListing(id, "NL", 5, seller, uint64(vm.getBlockTimestamp()));
    }

    // ------------------------------------------------------------------ unpublish

    function test_unpublish_bySeller() public {
        uint256 id = _register();
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        vm.expectEmit(true, true, false, true, address(registry));
        emit Unpublished(id, seller);
        vm.prank(seller);
        registry.unpublish(id);
        _assertEmpty(id);
    }

    function test_unpublish_byBuyerOfSellersListing() public {
        uint256 id = _register();
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        vm.expectEmit(true, true, false, true, address(registry));
        emit Unpublished(id, buyer);
        vm.prank(buyer);
        registry.unpublish(id);
        _assertEmpty(id);
    }

    function test_unpublish_revertsForStranger() public {
        uint256 id = _register();
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        vm.prank(stranger);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.unpublish(id);
        _assertListing(id, "DE", 1, seller, uint64(vm.getBlockTimestamp()));
    }

    function test_unpublish_revertsWhenNotListed() public {
        uint256 id = _register();
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListed.selector, id));
        registry.unpublish(id);
        // unknown id
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListed.selector, 999));
        registry.unpublish(999);
        // twice
        vm.startPrank(seller);
        registry.publish(id, "DE", 1);
        registry.unpublish(id);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListed.selector, id));
        registry.unpublish(id);
        vm.stopPrank();
    }

    /// A listing stays after funding (readers check the status), and either party can still remove it.
    function test_listingAfterFunded_staysAndCanBeUnpublished() public {
        uint256 id = _confirmed();
        vm.prank(seller);
        registry.publish(id, "AE", 7);
        (uint256 price,) = market.quote(id);
        vm.startPrank(funder);
        usdc.approve(address(market), price);
        market.fund(id);
        vm.stopPrank();
        _assertListing(id, "AE", 7, seller, uint64(vm.getBlockTimestamp()));
        // the funder (now the receivable's investor), the market owner and a stranger still can't remove it
        address[3] memory others = [funder, owner, stranger];
        for (uint256 i; i < others.length; ++i) {
            vm.prank(others[i]);
            vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
            registry.unpublish(id);
        }
        vm.prank(buyer);
        registry.unpublish(id);
        _assertEmpty(id);
        // and can't be re-listed once funded
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(ListingRegistry.NotListable.selector, InvoiceMarket.Status.Funded));
        registry.publish(id, "AE", 7);
    }

    function test_getListing_unknownIsEmpty() public view {
        _assertEmpty(0);
        _assertEmpty(12345);
    }

    // ------------------------------------------------------------------ fuzz

    function testFuzz_publish_country(bytes2 country) public {
        uint256 id = _register();
        // oracle written independently of the contract's range check: membership in the alphabet string
        bytes memory az = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        bool ok0;
        bool ok1;
        for (uint256 i; i < 26; ++i) {
            if (country[0] == az[i]) ok0 = true;
            if (country[1] == az[i]) ok1 = true;
        }
        bool ok = ok0 && ok1;
        vm.prank(seller);
        if (!ok) vm.expectRevert(abi.encodeWithSelector(ListingRegistry.InvalidCountry.selector, country));
        registry.publish(id, country, 4);
        if (ok) _assertListing(id, country, 4, seller, uint64(vm.getBlockTimestamp()));
        else _assertEmpty(id);
    }

    /// Generator, not an oracle: draws both letters from the spec's A-Z and expects success every time.
    function testFuzz_publish_validCountry(uint8 a, uint8 b) public {
        a = uint8(bound(a, 0x41, 0x5A));
        b = uint8(bound(b, 0x41, 0x5A));
        bytes2 country = bytes2(uint16(a) << 8 | uint16(b));
        uint256 id = _register();
        vm.prank(buyer);
        registry.publish(id, country, 9);
        _assertListing(id, country, 9, buyer, uint64(vm.getBlockTimestamp()));
    }

    function testFuzz_publish_sector(uint16 sector) public {
        uint256 id = _register();
        // oracle: the nine sector codes of the spec, listed one by one
        uint16[9] memory codes = [uint16(1), 2, 3, 4, 5, 6, 7, 8, 9];
        bool ok;
        for (uint256 i; i < codes.length; ++i) {
            if (sector == codes[i]) ok = true;
        }
        vm.prank(seller);
        if (!ok) vm.expectRevert(abi.encodeWithSelector(ListingRegistry.InvalidSector.selector, sector));
        registry.publish(id, "TR", sector);
        if (ok) _assertListing(id, "TR", sector, seller, uint64(vm.getBlockTimestamp()));
        else _assertEmpty(id);
    }

    function testFuzz_publish_strangerAlwaysReverts(address who) public {
        vm.assume(who != seller && who != buyer);
        uint256 id = _register();
        vm.prank(who);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.publish(id, "DE", 1);
        // and can't remove a listing either
        vm.prank(seller);
        registry.publish(id, "DE", 1);
        vm.prank(who);
        vm.expectRevert(ListingRegistry.NotSellerOrBuyer.selector);
        registry.unpublish(id);
        _assertListing(id, "DE", 1, seller, uint64(vm.getBlockTimestamp()));
    }
}
