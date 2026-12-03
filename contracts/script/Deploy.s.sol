// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {InvoiceMarket} from "../src/InvoiceMarket.sol";

/// @notice Deploys InvoiceMarket against the hackathon's Fuji USDC.
///
/// Run from the `contracts/` folder. Forge loads `contracts/.env` automatically (gitignored by the
/// repo's `.env` rule). The key is read from PRIVATE_KEY there, so it never appears on the command line,
/// in shell history or in any log; only the derived address is printed.
///
/// Dry run (simulates on a Fuji fork, sends nothing):
///   forge script script/Deploy.s.sol --rpc-url fuji                      (with PRIVATE_KEY in contracts/.env)
///   forge script script/Deploy.s.sol --rpc-url fuji --sender <ADDRESS>   (without a key)
/// Broadcast (only with the team's explicit OK; needs PRIVATE_KEY in contracts/.env):
///   forge script script/Deploy.s.sol --rpc-url fuji --broadcast
///
/// Optional environment variables (defaults in brackets):
///   USDC_ADDRESS   [0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a, the hackathon DEX USDC on Fuji]
///   OWNER          [the deployer]
///   FEE_RECIPIENT  [the deployer]
///   FEE_BPS        [1000 = 10% of the investor's yield; max 2000]
///   GRACE_PERIOD   [600 seconds, demo-friendly; use days for anything real]
///   FUNDERS        [none] comma-separated funder addresses to allowlist right after deploy
///                  (only when the deployer is also the owner, since setFunderAllowed is owner-only)
contract Deploy is Script {
    uint256 internal constant FUJI_CHAIN_ID = 43113;
    address internal constant FUJI_USDC = 0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a;

    function run() external returns (InvoiceMarket market) {
        require(block.chainid == FUJI_CHAIN_ID, "Deploy: not Fuji (43113)");

        // Signer: PRIVATE_KEY from contracts/.env if present, otherwise forge's --sender / default sender
        // (good for a dry run only; the guard below stops it from becoming owner of a real deploy).
        uint256 pk = vm.envOr("PRIVATE_KEY", uint256(0));
        address deployer = pk == 0 ? msg.sender : vm.addr(pk);

        address usdc = vm.envOr("USDC_ADDRESS", FUJI_USDC);
        address owner_ = vm.envOr("OWNER", deployer);
        address feeRecipient = vm.envOr("FEE_RECIPIENT", deployer);
        uint256 feeBpsRaw = vm.envOr("FEE_BPS", uint256(1_000));
        uint256 graceRaw = vm.envOr("GRACE_PERIOD", uint256(600));
        address[] memory funders = vm.envOr("FUNDERS", ",", new address[](0));
        require(funders.length == 0 || owner_ == deployer, "Deploy: FUNDERS needs the deployer to be OWNER");

        require(owner_ != DEFAULT_SENDER && feeRecipient != DEFAULT_SENDER, "Deploy: owner/feeRecipient is forge's default sender");
        require(feeBpsRaw <= 2_000, "Deploy: FEE_BPS above 2000");
        require(graceRaw <= type(uint64).max, "Deploy: GRACE_PERIOD too large");
        require(usdc.code.length > 0, "Deploy: USDC has no code on this chain");

        uint8 decimals = IERC20Metadata(usdc).decimals();
        string memory symbol = IERC20Metadata(usdc).symbol();

        console2.log("chainId        ", block.chainid);
        console2.log("deployer       ", deployer);
        console2.log("USDC           ", usdc);
        console2.log("USDC symbol    ", symbol);
        console2.log("USDC decimals  ", decimals);
        console2.log("owner          ", owner_);
        console2.log("feeRecipient   ", feeRecipient);
        console2.log("feeBps         ", feeBpsRaw);
        console2.log("gracePeriod (s)", graceRaw);

        if (pk == 0) vm.startBroadcast();
        else vm.startBroadcast(pk);
        // casting is safe: both values were bounds-checked above
        // forge-lint: disable-next-line(unsafe-typecast)
        market = new InvoiceMarket(IERC20(usdc), owner_, feeRecipient, uint16(feeBpsRaw), uint64(graceRaw));
        for (uint256 i; i < funders.length; i++) {
            market.setFunderAllowed(funders[i], true);
        }
        vm.stopBroadcast();

        console2.log("InvoiceMarket  ", address(market));
        for (uint256 i; i < funders.length; i++) {
            console2.log("funder allowed ", funders[i]);
        }
    }
}
