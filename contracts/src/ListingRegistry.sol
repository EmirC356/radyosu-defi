// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {InvoiceMarket} from "./InvoiceMarket.sol";

/// @title ListingRegistry
/// @notice Marketplace listings for receivables on InvoiceMarket. The seller or the buyer of a receivable can list
///         it with two self-declared labels: the buyer's country (ISO 3166-1 alpha-2, two uppercase ASCII letters)
///         and a sector code (1 textiles and apparel, 2 automotive and parts, 3 machinery, 4 furniture,
///         5 food and agriculture, 6 chemicals and plastics, 7 steel and metals, 8 electronics, 9 other).
/// @dev A listing is a discovery flag only:
///      - It holds and moves no funds, and InvoiceMarket never reads it.
///      - It does not restrict who can fund: any allowlisted funder can fund any confirmed receivable, listed or not.
///      - It hides nothing. Every receivable is public on-chain whether or not it is listed; not listing it is not
///        privacy.
///      - The labels are self-declared by whichever party listed it and are not verified by anyone.
///      One listing per receivable: publish reverts while a listing exists, whoever made it. To change the labels,
///      unpublish and publish again. A listing is not removed automatically when the receivable is funded, repaid or
///      defaulted; readers should check the receivable's status on InvoiceMarket. Either party can still unpublish.
contract ListingRegistry {
    struct Listing {
        bool listed;
        bytes2 buyerCountry;
        uint16 sector;
        address publishedBy;
        uint64 publishedAt;
    }

    uint16 public constant MIN_SECTOR = 1;
    uint16 public constant MAX_SECTOR = 9;

    InvoiceMarket public immutable market;

    mapping(uint256 id => Listing) private _listings;

    event Published(uint256 indexed id, address indexed publishedBy, bytes2 buyerCountry, uint16 sector);
    event Unpublished(uint256 indexed id, address indexed by);

    error ZeroAddress();
    error NotAContract(address market);
    error UnknownReceivable(uint256 id);
    error NotSellerOrBuyer();
    error NotListable(InvoiceMarket.Status status);
    error InvalidCountry(bytes2 buyerCountry);
    error InvalidSector(uint16 sector);
    error AlreadyListed(uint256 id);
    error NotListed(uint256 id);

    constructor(address market_) {
        if (market_ == address(0)) revert ZeroAddress();
        if (market_.code.length == 0) revert NotAContract(market_);
        market = InvoiceMarket(market_);
    }

    /// @notice Lists receivable `id`. Caller must be its seller or buyer; it must be Registered or Confirmed.
    function publish(uint256 id, bytes2 buyerCountry, uint16 sector) external {
        InvoiceMarket.Receivable memory r = market.getReceivable(id);
        if (r.status == InvoiceMarket.Status.None) revert UnknownReceivable(id);
        if (msg.sender != r.seller && msg.sender != r.buyer) revert NotSellerOrBuyer();
        if (r.status != InvoiceMarket.Status.Registered && r.status != InvoiceMarket.Status.Confirmed) {
            revert NotListable(r.status);
        }
        if (!_isUpperAlpha(buyerCountry[0]) || !_isUpperAlpha(buyerCountry[1])) revert InvalidCountry(buyerCountry);
        if (sector < MIN_SECTOR || sector > MAX_SECTOR) revert InvalidSector(sector);
        if (_listings[id].listed) revert AlreadyListed(id);

        _listings[id] = Listing({
            listed: true,
            buyerCountry: buyerCountry,
            sector: sector,
            publishedBy: msg.sender,
            // casting to 'uint64' is safe because unix seconds fit in uint64 for ~584 billion years
            // forge-lint: disable-next-line(unsafe-typecast)
            publishedAt: uint64(block.timestamp)
        });
        emit Published(id, msg.sender, buyerCountry, sector);
    }

    /// @notice Removes the listing of receivable `id`. Caller must be its seller or buyer (either one, whoever
    ///         published it). Works in any receivable status.
    function unpublish(uint256 id) external {
        if (!_listings[id].listed) revert NotListed(id);
        InvoiceMarket.Receivable memory r = market.getReceivable(id);
        if (msg.sender != r.seller && msg.sender != r.buyer) revert NotSellerOrBuyer();

        delete _listings[id];
        emit Unpublished(id, msg.sender);
    }

    /// @notice The listing of receivable `id`; all zero when it is not listed.
    function getListing(uint256 id)
        external
        view
        returns (bool listed, bytes2 buyerCountry, uint16 sector, address publishedBy, uint64 publishedAt)
    {
        Listing storage l = _listings[id];
        return (l.listed, l.buyerCountry, l.sector, l.publishedBy, l.publishedAt);
    }

    function _isUpperAlpha(bytes1 c) private pure returns (bool) {
        return c >= 0x41 && c <= 0x5A; // 'A'..'Z'
    }
}
