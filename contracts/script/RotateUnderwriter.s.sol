// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {PeshinPool} from "../src/PeshinPool.sol";

/// @notice Replaces the PeshinPool underwriter: one owner transaction, `setUnderwriter(new)`.
///
/// Run from `contracts/`; forge loads `contracts/.env` itself (the shell never reads it), and only derived
/// addresses are printed.
///   Dry run:   forge script script/RotateUnderwriter.s.sol --rpc-url fuji
///   Broadcast: forge script script/RotateUnderwriter.s.sol --rpc-url fuji --broadcast --slow   (team OK only)
///
/// Environment: PRIVATE_KEY (the pool owner), POOL_UNDERWRITER_KEY_NEW (the new underwriter; only its address is
/// used), POOL_ADDRESS [0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599].
contract RotateUnderwriter is Script {
    address internal constant LIVE_POOL = 0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599;

    function run() external {
        require(block.chainid == 43113, "RotateUnderwriter: not Fuji (43113)");
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address owner_ = vm.addr(pk);
        address newUnderwriter = vm.addr(vm.envUint("POOL_UNDERWRITER_KEY_NEW"));
        PeshinPool pool = PeshinPool(vm.envOr("POOL_ADDRESS", LIVE_POOL));
        require(address(pool).code.length > 0, "RotateUnderwriter: POOL_ADDRESS has no code");

        address oldUnderwriter = pool.underwriter();
        require(pool.owner() == owner_, "RotateUnderwriter: PRIVATE_KEY is not the pool owner");
        require(newUnderwriter != oldUnderwriter, "RotateUnderwriter: new underwriter equals the current one");
        require(newUnderwriter != owner_, "RotateUnderwriter: underwriter must be a separate address");

        console2.log("pool             ", address(pool));
        console2.log("owner (sender)   ", owner_);
        console2.log("old underwriter  ", oldUnderwriter);
        console2.log("new underwriter  ", newUnderwriter);

        vm.broadcast(pk);
        pool.setUnderwriter(newUnderwriter);

        require(pool.underwriter() == newUnderwriter, "RotateUnderwriter: not updated");
        console2.log("underwriter now  ", pool.underwriter());
    }
}
