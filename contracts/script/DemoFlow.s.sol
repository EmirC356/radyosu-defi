// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {InvoiceMarket} from "../src/InvoiceMarket.sol";

/// @notice Runs one full receivable lifecycle on a deployed InvoiceMarket:
///         register (seller) -> confirm (buyer) -> fund (funder) -> repay (buyer).
///
/// Keys come from `contracts/.env` and are read inside the script, so they never touch the command line
/// or a log; only the derived addresses are printed.
///   PRIVATE_KEY      seller (the deployer; also owner and fee recipient with the default deploy)
///   DEMO_BUYER_KEY   buyer: confirms, then approves and repays faceAmount
///   DEMO_FUNDER_KEY  funder: must be allowlisted; approves and pays the price
///   MARKET_ADDRESS   the deployed InvoiceMarket
/// Optional: DEMO_FACE (base units, default 100 USDC = 100000000), DEMO_DISCOUNT_BPS (default 300).
///
/// Dry run:   forge script script/DemoFlow.s.sol --rpc-url fuji
/// Broadcast: forge script script/DemoFlow.s.sol --rpc-url fuji --broadcast --slow
///            (only with the team's explicit OK; --slow waits for each tx before sending the next)
contract DemoFlow is Script {
    uint256 internal constant FUJI_CHAIN_ID = 43113;

    struct Demo {
        InvoiceMarket market;
        IERC20 usdc;
        uint256 sellerPk;
        uint256 buyerPk;
        uint256 funderPk;
        address seller;
        address buyer;
        address funder;
        uint256 face;
        uint256 price;
        uint16 discountBps;
        uint64 dueDate;
        string invoiceNo;
        bytes32 invoiceHash;
    }

    function run() external {
        require(block.chainid == FUJI_CHAIN_ID, "Demo: not Fuji (43113)");
        Demo memory d = _load();
        _log(d);
        uint256 expectedId = d.market.nextId();

        // 1. seller registers
        vm.startBroadcast(d.sellerPk);
        uint256 id = d.market.register(d.invoiceHash, d.buyer, d.face, d.dueDate, d.discountBps);
        vm.stopBroadcast();
        require(id == expectedId, "Demo: unexpected id");

        // 2. buyer confirms the debt
        vm.startBroadcast(d.buyerPk);
        d.market.confirm(id);
        vm.stopBroadcast();

        // 3. funder approves exactly the price and funds; USDC goes straight to the seller
        vm.startBroadcast(d.funderPk);
        d.usdc.approve(address(d.market), d.price);
        d.market.fund(id);
        vm.stopBroadcast();

        // 4. buyer approves exactly the face amount and repays
        vm.startBroadcast(d.buyerPk);
        d.usdc.approve(address(d.market), d.face);
        d.market.repay(id);
        vm.stopBroadcast();

        require(d.market.getReceivable(id).status == InvoiceMarket.Status.Repaid, "Demo: not Repaid at the end");
        console2.log("receivable id", id);
        console2.log("final status  Repaid");
    }

    function _load() internal view returns (Demo memory d) {
        d.market = InvoiceMarket(vm.envAddress("MARKET_ADDRESS"));
        require(address(d.market).code.length > 0, "Demo: no contract at MARKET_ADDRESS");
        d.usdc = d.market.usdc();

        d.sellerPk = vm.envUint("PRIVATE_KEY");
        d.buyerPk = vm.envUint("DEMO_BUYER_KEY");
        d.funderPk = vm.envUint("DEMO_FUNDER_KEY");
        d.seller = vm.addr(d.sellerPk);
        d.buyer = vm.addr(d.buyerPk);
        d.funder = vm.addr(d.funderPk);
        require(d.seller != d.buyer && d.seller != d.funder && d.buyer != d.funder, "Demo: the three keys must differ");

        d.face = vm.envOr("DEMO_FACE", uint256(100e6));
        uint256 discountRaw = vm.envOr("DEMO_DISCOUNT_BPS", uint256(300));
        require(d.face > 0 && d.face <= type(uint128).max, "Demo: bad DEMO_FACE");
        require(discountRaw > 0 && discountRaw <= d.market.MAX_DISCOUNT_BPS(), "Demo: bad DEMO_DISCOUNT_BPS");
        // casting is safe: bounds-checked just above
        // forge-lint: disable-next-line(unsafe-typecast)
        d.discountBps = uint16(discountRaw);
        d.price = d.face - (d.face * d.discountBps) / d.market.BPS();
        // One day out: confirm and fund both need block.timestamp < dueDate when they are mined.
        // forge-lint: disable-next-line(unsafe-typecast)
        d.dueDate = uint64(block.timestamp + 1 days);

        // Same scheme as the web app's invoice-number path: keccak256(abi.encodePacked(seller, UPPER(TRIM(no)))).
        // A timestamp in the number makes every run unique, so a rerun never hits DuplicateHash.
        d.invoiceNo = string.concat("DEMO-", vm.toString(block.timestamp));
        d.invoiceHash = keccak256(abi.encodePacked(d.seller, d.invoiceNo));

        require(d.market.isFunderAllowed(d.funder), "Demo: funder is not allowlisted");
        require(d.usdc.balanceOf(d.funder) >= d.price, "Demo: funder has too little USDC");
        require(d.usdc.balanceOf(d.buyer) >= d.face, "Demo: buyer has too little USDC");
    }

    function _log(Demo memory d) internal pure {
        console2.log("market      ", address(d.market));
        console2.log("seller      ", d.seller);
        console2.log("buyer       ", d.buyer);
        console2.log("funder      ", d.funder);
        console2.log("invoiceNo   ", d.invoiceNo);
        console2.log("invoiceHash ", vm.toString(d.invoiceHash));
        console2.log("face        ", d.face);
        console2.log("price       ", d.price);
        console2.log("dueDate     ", d.dueDate);
    }
}
