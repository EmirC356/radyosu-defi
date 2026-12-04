// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {InvoiceMarket} from "../src/InvoiceMarket.sol";
import {PeshinPool} from "../src/PeshinPool.sol";

/// @notice Deploys PeshinPool on Fuji against the live InvoiceMarket and wires it up. Sends three kinds of tx,
///         all from PRIVATE_KEY (which must be the market's owner):
///           1. deploy PeshinPool (owner = deployer, caps as below)
///           2. InvoiceMarket.setFunderAllowed(pool, true)   <- the one owner transaction on the live market
///           3. PeshinPool.setDepositorAllowed(d, true) for each POOL_DEPOSITORS entry
///
/// Run from `contracts/`; forge loads `contracts/.env`. Keys are never printed, only derived addresses.
///   Dry run:   forge script script/DeployPool.s.sol --rpc-url fuji
///   Broadcast: forge script script/DeployPool.s.sol --rpc-url fuji --broadcast --slow   (team OK only)
///
/// Environment (defaults in brackets):
///   PRIVATE_KEY          required: the market owner, becomes the pool owner
///   UNDERWRITER          the underwriter address; if unset, derived from POOL_UNDERWRITER_KEY
///   MARKET_ADDRESS       [0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4, the live market]
///   POOL_DEPOSITORS      [none] comma-separated depositor addresses to allowlist
///   POOL_MAX_INVOICE_BPS [2000]  POOL_MAX_BUYER_BPS [3000]  POOL_MAX_TENOR [10368000 = 120 days]
contract DeployPool is Script {
    uint256 internal constant FUJI_CHAIN_ID = 43113;
    address internal constant LIVE_MARKET = 0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4;

    function run() external returns (PeshinPool pool) {
        require(block.chainid == FUJI_CHAIN_ID, "DeployPool: not Fuji (43113)");
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(pk);

        address underwriter = vm.envOr("UNDERWRITER", address(0));
        if (underwriter == address(0)) {
            uint256 uk = vm.envOr("POOL_UNDERWRITER_KEY", uint256(0));
            require(uk != 0, "DeployPool: set UNDERWRITER or POOL_UNDERWRITER_KEY");
            underwriter = vm.addr(uk);
        }
        require(underwriter != deployer, "DeployPool: underwriter must be a separate address");

        InvoiceMarket market = InvoiceMarket(vm.envOr("MARKET_ADDRESS", LIVE_MARKET));
        require(address(market).code.length > 0, "DeployPool: MARKET_ADDRESS has no code");
        require(market.owner() == deployer, "DeployPool: PRIVATE_KEY is not the market owner");

        uint256 invBps = vm.envOr("POOL_MAX_INVOICE_BPS", uint256(2_000));
        uint256 buyerBps = vm.envOr("POOL_MAX_BUYER_BPS", uint256(3_000));
        uint256 tenor = vm.envOr("POOL_MAX_TENOR", uint256(120 days));
        require(invBps <= 10_000 && buyerBps <= 10_000 && tenor <= type(uint64).max, "DeployPool: cap out of range");
        address[] memory depositors = vm.envOr("POOL_DEPOSITORS", ",", new address[](0));

        console2.log("chainId           ", block.chainid);
        console2.log("deployer = owner  ", deployer);
        console2.log("market            ", address(market));
        console2.log("market USDC       ", address(market.usdc()));
        console2.log("market grace (s)  ", market.gracePeriod());
        console2.log("underwriter       ", underwriter);
        console2.log("maxInvoiceBps     ", invBps);
        console2.log("maxBuyerBps       ", buyerBps);
        console2.log("maxTenor (s)      ", tenor);

        vm.startBroadcast(pk);
        // casting is safe: all three were bounds-checked above
        // forge-lint: disable-next-line(unsafe-typecast)
        pool = new PeshinPool(market, deployer, underwriter, uint16(invBps), uint16(buyerBps), uint64(tenor));
        market.setFunderAllowed(address(pool), true);
        for (uint256 i; i < depositors.length; i++) {
            pool.setDepositorAllowed(depositors[i], true);
        }
        vm.stopBroadcast();

        require(market.isFunderAllowed(address(pool)), "DeployPool: pool not allowlisted");
        console2.log("PeshinPool        ", address(pool));
        console2.log("pool is market funder", market.isFunderAllowed(address(pool)));
        for (uint256 i; i < depositors.length; i++) {
            console2.log("depositor allowed ", depositors[i]);
        }
    }
}
