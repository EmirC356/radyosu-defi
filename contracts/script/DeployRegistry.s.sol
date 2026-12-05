// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {InvoiceMarket} from "../src/InvoiceMarket.sol";
import {ListingRegistry} from "../src/ListingRegistry.sol";

/// @notice Deploys ListingRegistry on Fuji against the live InvoiceMarket and seeds six sample listings.
///         Transactions, in order:
///           1. deploy ListingRegistry(market)                         from PRIVATE_KEY (the deployer)
///           then for each of the six samples:
///           2. InvoiceMarket.register(...)  seller = deployer, buyer = demo buyer    from PRIVATE_KEY
///           3. InvoiceMarket.confirm(id)                                              from DEMO_BUYER_KEY
///           4. ListingRegistry.publish(id, country, sector)                           from PRIVATE_KEY
///         Nothing is funded. No owner or fee function is called.
///
/// Run from `contracts/`; forge loads `contracts/.env`. Keys are never printed, only derived addresses.
///   Dry run:   forge script script/DeployRegistry.s.sol --rpc-url fuji
///   Broadcast: forge script script/DeployRegistry.s.sol --rpc-url fuji --broadcast --slow   (team OK only)
///
/// Environment: PRIVATE_KEY, DEMO_BUYER_KEY, MARKET_ADDRESS [0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4].
contract DeployRegistry is Script {
    address internal constant LIVE_MARKET = 0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4;

    struct Sample {
        string invoiceNo;
        uint256 face; // USDC base units (6 decimals)
        uint256 tenorDays;
        uint16 discountBps; // discount on face; ~ annual rate * days / 365
        bytes2 country;
        uint16 sector;
    }

    function _samples() internal pure returns (Sample[6] memory s) {
        // annualised funder yield = d / (1 - d) * 365 / days, d = discountBps / 10_000
        s[0] = Sample("PESHIN-SAMPLE-20261205-1", 20e6, 30, 66, "DE", 1); //  ~8.1 %/yr, Germany, textiles
        s[1] = Sample("PESHIN-SAMPLE-20261205-2", 15e6, 45, 111, "IT", 2); //  ~9.1 %/yr, Italy, automotive
        s[2] = Sample("PESHIN-SAMPLE-20261205-3", 18e6, 60, 164, "GB", 3); // ~10.1 %/yr, UK, machinery
        s[3] = Sample("PESHIN-SAMPLE-20261205-4", 12e6, 75, 205, "US", 4); // ~10.2 %/yr, USA, furniture
        s[4] = Sample("PESHIN-SAMPLE-20261205-5", 20e6, 90, 266, "NL", 5); // ~11.1 %/yr, Netherlands, food
        s[5] = Sample("PESHIN-SAMPLE-20261205-6", 16e6, 120, 375, "AE", 7); // ~11.9 %/yr, UAE, steel and metals
    }

    function run() external returns (ListingRegistry registry, uint256[6] memory ids) {
        require(block.chainid == 43113, "DeployRegistry: not Fuji (43113)");
        uint256 pk = vm.envUint("PRIVATE_KEY");
        uint256 bk = vm.envUint("DEMO_BUYER_KEY");
        address deployer = vm.addr(pk);
        address buyer = vm.addr(bk);
        require(deployer != buyer, "DeployRegistry: seller equals buyer");

        InvoiceMarket market = InvoiceMarket(vm.envOr("MARKET_ADDRESS", LIVE_MARKET));
        require(address(market).code.length > 0, "DeployRegistry: market has no code");

        console2.log("deployer = seller ", deployer);
        console2.log("demo buyer        ", buyer);
        console2.log("market            ", address(market));
        console2.log("market nextId     ", market.nextId());

        vm.broadcast(pk);
        registry = new ListingRegistry(address(market));
        require(address(registry.market()) == address(market), "DeployRegistry: market mismatch");
        console2.log("registry          ", address(registry));

        Sample[6] memory s = _samples();
        for (uint256 i; i < 6; ++i) {
            ids[i] = _seed(market, registry, pk, bk, s[i]);
        }
    }

    function _seed(InvoiceMarket market, ListingRegistry registry, uint256 pk, uint256 bk, Sample memory s)
        internal
        returns (uint256 id)
    {
        require(s.face <= 20e6, "face > 20 USDC");
        require(s.tenorDays >= 30 && s.tenorDays <= 120, "tenor out of 30..120 days");
        address deployer = vm.addr(pk);
        address buyer = vm.addr(bk);
        bytes32 h = keccak256(abi.encodePacked(deployer, s.invoiceNo));
        uint64 due = uint64(block.timestamp + s.tenorDays * 1 days);

        vm.broadcast(pk);
        id = market.register(h, buyer, s.face, due, s.discountBps);
        vm.broadcast(bk);
        market.confirm(id);
        vm.broadcast(pk);
        registry.publish(id, s.country, s.sector);

        InvoiceMarket.Receivable memory r = market.getReceivable(id);
        require(r.status == InvoiceMarket.Status.Confirmed && r.seller == deployer && r.buyer == buyer, "bad state");
        (bool listed, bytes2 c, uint16 sec, address by,) = registry.getListing(id);
        require(listed && c == s.country && sec == s.sector && by == deployer, "bad listing");
        console2.log("sample id / face / days:", id, s.face, s.tenorDays);
        console2.log("   discountBps / sector:", s.discountBps, s.sector);
        console2.logBytes2(s.country);
    }
}
