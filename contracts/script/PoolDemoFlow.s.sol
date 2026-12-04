// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {InvoiceMarket} from "../src/InvoiceMarket.sol";
import {PeshinPool} from "../src/PeshinPool.sol";

/// @notice One pool lifecycle on Fuji: deposit -> register -> confirm -> pool funds -> buyer repays.
///         Shows NAV and the value of one share before and after, so the yield is visible.
///
/// Keys from `contracts/.env` (never printed): PRIVATE_KEY (seller), DEMO_BUYER_KEY, DEMO_FUNDER_KEY (the pool
/// depositor), POOL_UNDERWRITER_KEY. Requires POOL_ADDRESS. Optional: POOL_DEPOSIT [500e6; 0 skips the deposit],
/// DEMO_FACE [20e6], DEMO_DISCOUNT_BPS [300].
///   forge script script/PoolDemoFlow.s.sol --rpc-url fuji --broadcast --slow   (team OK only)
contract PoolDemoFlow is Script {
    struct Keys {
        uint256 seller;
        uint256 buyer;
        uint256 depositor;
        uint256 underwriter;
    }

    function run() external {
        require(block.chainid == 43113, "PoolDemoFlow: not Fuji (43113)");
        PeshinPool pool = PeshinPool(vm.envAddress("POOL_ADDRESS"));
        require(address(pool).code.length > 0, "PoolDemoFlow: POOL_ADDRESS has no code");
        InvoiceMarket market = pool.market();
        IERC20 usdc = IERC20(pool.asset());

        Keys memory k = Keys(
            vm.envUint("PRIVATE_KEY"),
            vm.envUint("DEMO_BUYER_KEY"),
            vm.envUint("DEMO_FUNDER_KEY"),
            vm.envUint("POOL_UNDERWRITER_KEY")
        );
        address depositor = vm.addr(k.depositor);
        address buyer = vm.addr(k.buyer);
        require(vm.addr(k.underwriter) == pool.underwriter(), "PoolDemoFlow: key is not the pool underwriter");

        uint256 deposit = vm.envOr("POOL_DEPOSIT", uint256(500e6));
        uint256 face = vm.envOr("DEMO_FACE", uint256(20e6));
        uint256 discount = vm.envOr("DEMO_DISCOUNT_BPS", uint256(300));
        require(discount > 0 && discount <= 5_000, "PoolDemoFlow: bad DEMO_DISCOUNT_BPS");
        if (deposit > 0) {
            require(pool.isDepositor(depositor), "PoolDemoFlow: depositor not allowlisted");
            require(usdc.balanceOf(depositor) >= deposit, "PoolDemoFlow: depositor USDC too low");
        }
        require(usdc.balanceOf(buyer) >= face, "PoolDemoFlow: buyer USDC too low");

        string memory invoiceNo = string.concat("POOL-", vm.toString(block.timestamp));
        bytes32 invoiceHash = keccak256(abi.encodePacked(vm.addr(k.seller), invoiceNo));
        console2.log("invoice number    ", invoiceNo);
        console2.log("NAV before        ", pool.totalAssets());

        if (deposit > 0) {
            vm.startBroadcast(k.depositor);
            usdc.approve(address(pool), deposit);
            pool.deposit(deposit, depositor);
            vm.stopBroadcast();
        }
        uint256 shareValueBefore = pool.convertToAssets(1e12); // one whole share (12 decimals), in USDC units
        console2.log("NAV after deposit ", pool.totalAssets());
        console2.log("1 share = (units) ", shareValueBefore);

        vm.broadcast(k.seller);
        // forge-lint: disable-next-line(unsafe-typecast)
        uint256 id = market.register(invoiceHash, buyer, face, uint64(block.timestamp + 1 days), uint16(discount));
        vm.broadcast(k.buyer);
        market.confirm(id);
        vm.broadcast(k.underwriter);
        pool.fundInvoice(id);
        console2.log("receivable id     ", id);
        console2.log("NAV after funding ", pool.totalAssets());
        console2.log("idle after funding", pool.idleAssets());

        vm.startBroadcast(k.buyer);
        usdc.approve(address(market), face);
        market.repay(id);
        vm.stopBroadcast();

        require(market.getReceivable(id).status == InvoiceMarket.Status.Repaid, "PoolDemoFlow: not repaid");
        uint256 shareValueAfter = pool.convertToAssets(1e12);
        require(shareValueAfter > shareValueBefore, "PoolDemoFlow: share price did not rise");
        console2.log("NAV after repay   ", pool.totalAssets());
        console2.log("1 share = (units) ", shareValueAfter);
    }
}
