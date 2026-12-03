// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {InvoiceMarket} from "../src/InvoiceMarket.sol";

/// @notice Deploys InvoiceMarket against the hackathon's Fuji USDC.
/// The script never reads a private key: the signer comes from the command line.
///
/// Dry run (simulates on a Fuji fork, sends nothing):
///   forge script script/Deploy.s.sol --rpc-url fuji --sender <DEPLOYER_ADDRESS>
/// Broadcast (only with the team's explicit OK):
///   forge script script/Deploy.s.sol --rpc-url fuji --private-key "$PRIVATE_KEY" --broadcast
///
/// Optional environment variables (defaults in brackets):
///   USDC_ADDRESS   [0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a, the hackathon DEX USDC on Fuji]
///   OWNER          [the deployer]
///   FEE_RECIPIENT  [the deployer]
///   FEE_BPS        [1000 = 10% of the investor's yield; max 2000]
///   GRACE_PERIOD   [600 seconds, demo-friendly; use days for anything real]
contract Deploy is Script {
    uint256 internal constant FUJI_CHAIN_ID = 43113;
    address internal constant FUJI_USDC = 0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a;

    function run() external returns (InvoiceMarket market) {
        require(block.chainid == FUJI_CHAIN_ID, "Deploy: not Fuji (43113)");

        address usdc = vm.envOr("USDC_ADDRESS", FUJI_USDC);
        address owner_ = vm.envOr("OWNER", msg.sender);
        address feeRecipient = vm.envOr("FEE_RECIPIENT", msg.sender);
        uint16 feeBps = uint16(vm.envOr("FEE_BPS", uint256(1_000)));
        uint64 gracePeriod = uint64(vm.envOr("GRACE_PERIOD", uint256(600)));

        require(usdc.code.length > 0, "Deploy: USDC has no code on this chain");
        uint8 decimals = IERC20Metadata(usdc).decimals();
        string memory symbol = IERC20Metadata(usdc).symbol();

        console2.log("chainId        ", block.chainid);
        console2.log("deployer       ", msg.sender);
        console2.log("USDC           ", usdc);
        console2.log("USDC symbol    ", symbol);
        console2.log("USDC decimals  ", decimals);
        console2.log("owner          ", owner_);
        console2.log("feeRecipient   ", feeRecipient);
        console2.log("feeBps         ", feeBps);
        console2.log("gracePeriod (s)", gracePeriod);

        vm.startBroadcast();
        market = new InvoiceMarket(IERC20(usdc), owner_, feeRecipient, feeBps, gracePeriod);
        vm.stopBroadcast();

        console2.log("InvoiceMarket  ", address(market));
    }
}
