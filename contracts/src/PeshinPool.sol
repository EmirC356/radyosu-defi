// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {InvoiceMarket} from "./InvoiceMarket.sol";

/// @title PeshinPool
/// @notice ERC-4626 vault over the InvoiceMarket's USDC. Allowlisted depositors pool USDC; an underwriter
///         uses idle cash to fund buyer-confirmed receivables on the market, where the pool is one more
///         allowlisted funder. Repayments land in the pool as plain USDC transfers.
/// @dev NAV (`totalAssets`) is computed live on every call:
///        idle USDC (this contract's balance)
///      + cost (`fundedAmount`) of every listed receivable whose market status is Funded and that is not
///        yet past `dueDate + gracePeriod`.
///      A Repaid receivable counts zero because its cash is already in the balance, so a repayment can never be
///      counted twice. A Defaulted receivable, or a Funded one past the grace period (which anyone could mark
///      defaulted), counts zero; if it is repaid later the USDC arrives in the balance and NAV recovers.
///      Yield is recognised only at repayment (cost until then). Withdrawals are capped at idle cash.
///      The list of receivables is bounded (MAX_ACTIVE), so NAV costs at most MAX_ACTIVE market reads.
///      Entries that are no longer Funded are removed before each new funding, or by anyone via `prune`;
///      removing them never changes NAV.
contract PeshinPool is ERC4626, Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint16 public constant BPS = 10_000;
    /// @notice Most receivables the pool tracks at once; keeps NAV bounded in gas.
    uint256 public constant MAX_ACTIVE = 20;

    InvoiceMarket public immutable market;
    /// @notice The market's grace period, copied at deploy (it is immutable there too).
    uint64 public immutable marketGracePeriod;
    /// @notice One receivable's price may be at most this share of NAV (measured before funding).
    uint16 public immutable maxInvoiceBps;
    /// @notice Funded exposure to one buyer, including the new receivable, may be at most this share of NAV.
    uint16 public immutable maxBuyerBps;
    /// @notice Latest allowed due date, in seconds from the moment of funding.
    uint64 public immutable maxTenor;

    /// @notice Account allowed to call `fundInvoice`. Set by the owner.
    address public underwriter;
    /// @notice Mock of investor KYC: only these accounts may deposit, mint, or receive share transfers.
    ///         Removing an account never blocks it from withdrawing.
    mapping(address => bool) public isDepositor;

    uint256[] private _activeIds;

    event UnderwriterUpdated(address indexed oldUnderwriter, address indexed newUnderwriter);
    event DepositorAllowed(address indexed account, bool allowed);
    event InvoiceFunded(uint256 indexed id, address indexed buyer, uint256 price, uint256 navBefore);
    event InvoiceRemoved(uint256 indexed id, InvoiceMarket.Status status);

    error ZeroAddress();
    error InvalidCap();
    error NotUnderwriter();
    error DepositorNotAllowed(address account);
    error NotConfirmed(InvoiceMarket.Status status);
    error TenorTooLong(uint64 dueDate, uint256 latestAllowed);
    error InvoiceCapExceeded(uint256 price, uint256 cap);
    error BuyerCapExceeded(uint256 exposureAfter, uint256 cap);
    error InsufficientIdle(uint256 price, uint256 idle);
    error TooManyActive();

    modifier onlyUnderwriter() {
        if (msg.sender != underwriter) revert NotUnderwriter();
        _;
    }

    constructor(
        InvoiceMarket market_,
        address owner_,
        address underwriter_,
        uint16 maxInvoiceBps_,
        uint16 maxBuyerBps_,
        uint64 maxTenor_
    ) ERC20("Peshin Pool USDC", "pshUSDC") ERC4626(market_.usdc()) Ownable(owner_) {
        if (underwriter_ == address(0)) revert ZeroAddress();
        if (maxInvoiceBps_ == 0 || maxInvoiceBps_ > maxBuyerBps_ || maxBuyerBps_ > BPS || maxTenor_ == 0) {
            revert InvalidCap();
        }
        market = market_;
        marketGracePeriod = market_.gracePeriod();
        maxInvoiceBps = maxInvoiceBps_;
        maxBuyerBps = maxBuyerBps_;
        maxTenor = maxTenor_;
        underwriter = underwriter_;
        emit UnderwriterUpdated(address(0), underwriter_);
    }

    // ------------------------------------------------------------------ underwriting

    /// @notice Funds a buyer-confirmed receivable on the market from idle cash, within the pool's caps.
    function fundInvoice(uint256 id) external nonReentrant onlyUnderwriter {
        _prune();
        if (_activeIds.length >= MAX_ACTIVE) revert TooManyActive();

        InvoiceMarket.Receivable memory r = market.getReceivable(id);
        if (r.status != InvoiceMarket.Status.Confirmed) revert NotConfirmed(r.status);
        uint256 latest = block.timestamp + maxTenor;
        // forge-lint: disable-next-line(block-timestamp)
        if (r.dueDate > latest) revert TenorTooLong(r.dueDate, latest);

        // the market's own price formula; the second value (fee at repayment) is not needed here
        // forge-lint: disable-next-line(unused-return)
        (uint256 price,) = market.quote(id);
        (uint256 nav, uint256 exposure) = _navAndExposure(r.buyer);

        uint256 invoiceCap = Math.mulDiv(nav, maxInvoiceBps, BPS);
        if (price > invoiceCap) revert InvoiceCapExceeded(price, invoiceCap);
        uint256 buyerCap = Math.mulDiv(nav, maxBuyerBps, BPS);
        if (exposure + price > buyerCap) revert BuyerCapExceeded(exposure + price, buyerCap);
        uint256 idle = _idle();
        if (price > idle) revert InsufficientIdle(price, idle);

        // effects
        _activeIds.push(id);
        emit InvoiceFunded(id, r.buyer, price, nav);

        // interactions: the market pulls exactly `price` and sends it to the seller
        IERC20(asset()).forceApprove(address(market), price);
        market.fund(id);
    }

    /// @notice Drops listed receivables that are no longer Funded (Repaid or Defaulted). NAV is unchanged:
    ///         they already count zero, and any later recourse repayment still arrives as pool USDC.
    function prune() external {
        _prune();
    }

    // ------------------------------------------------------------------ ERC-4626

    /// @notice Idle USDC plus the cost of live funded receivables. See the contract notes.
    function totalAssets() public view override returns (uint256 nav) {
        (nav,) = _navAndExposure(address(0));
    }

    /// @dev Zero for accounts that are not allowlisted, so `deposit` reverts with ERC4626ExceededMaxDeposit.
    function maxDeposit(address receiver) public view override returns (uint256) {
        return isDepositor[receiver] ? super.maxDeposit(receiver) : 0;
    }

    function maxMint(address receiver) public view override returns (uint256) {
        return isDepositor[receiver] ? super.maxMint(receiver) : 0;
    }

    /// @dev Capped at idle cash: funded receivables can't be withdrawn until they are repaid.
    function maxWithdraw(address owner_) public view override returns (uint256) {
        return Math.min(super.maxWithdraw(owner_), _idle());
    }

    function maxRedeem(address owner_) public view override returns (uint256) {
        return Math.min(super.maxRedeem(owner_), _convertToShares(_idle(), Math.Rounding.Floor));
    }

    /// @dev Virtual shares and assets against the first-depositor inflation attack: shares have 6 more decimals
    ///      than USDC, so an attacker would have to donate 10^6 times what they want to steal.
    function _decimalsOffset() internal pure override returns (uint8) {
        return 6;
    }

    /// @dev The caller must be allowlisted too (the receiver is checked by `maxDeposit`/`maxMint`).
    function _deposit(address caller, address receiver, uint256 assets, uint256 shares)
        internal
        override
        nonReentrant
    {
        if (!isDepositor[caller]) revert DepositorNotAllowed(caller);
        super._deposit(caller, receiver, assets, shares);
    }

    function _withdraw(address caller, address receiver, address owner_, uint256 assets, uint256 shares)
        internal
        override
        nonReentrant
    {
        super._withdraw(caller, receiver, owner_, assets, shares);
    }

    /// @dev Share transfers only to allowlisted accounts, so shares can't route around the depositor allowlist.
    ///      Mint is checked in `_deposit`; burn (withdraw) is always allowed.
    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0) && !isDepositor[to]) revert DepositorNotAllowed(to);
        super._update(from, to, value);
    }

    // ------------------------------------------------------------------ views

    /// @notice Receivable ids the pool tracks (funded by it, not yet pruned).
    function activeInvoices() external view returns (uint256[] memory) {
        return _activeIds;
    }

    /// @notice USDC the pool holds: available for withdrawals and new funding.
    function idleAssets() external view returns (uint256) {
        return _idle();
    }

    /// @notice What one listed receivable contributes to NAV right now.
    function invoiceValue(uint256 id) external view returns (uint256) {
        return _value(market.getReceivable(id));
    }

    /// @notice Cost of the pool's receivables with this buyer that are still Funded (overdue ones included).
    function buyerExposure(address buyer) external view returns (uint256 exposure) {
        (, exposure) = _navAndExposure(buyer);
    }

    // ------------------------------------------------------------------ admin

    function setUnderwriter(address newUnderwriter) external onlyOwner {
        if (newUnderwriter == address(0)) revert ZeroAddress();
        emit UnderwriterUpdated(underwriter, newUnderwriter);
        underwriter = newUnderwriter;
    }

    function setDepositorAllowed(address account, bool allowed) external onlyOwner {
        if (account == address(0)) revert ZeroAddress();
        isDepositor[account] = allowed;
        emit DepositorAllowed(account, allowed);
    }

    // ------------------------------------------------------------------ internals

    function _idle() internal view returns (uint256) {
        return IERC20(asset()).balanceOf(address(this));
    }

    /// @dev Cost while Funded and within dueDate + grace; zero otherwise (Repaid: cash already held;
    ///      Defaulted or past grace: written off until a late repayment brings the cash in).
    function _value(InvoiceMarket.Receivable memory r) internal view returns (uint256) {
        if (r.status != InvoiceMarket.Status.Funded) return 0;
        // forge-lint: disable-next-line(block-timestamp)
        if (block.timestamp > uint256(r.dueDate) + marketGracePeriod) return 0;
        return r.fundedAmount;
    }

    /// @dev One pass over the list: NAV, and the Funded cost owed by `buyer` (pass address(0) to skip).
    function _navAndExposure(address buyer) internal view returns (uint256 nav, uint256 exposure) {
        nav = _idle();
        uint256 n = _activeIds.length;
        for (uint256 i; i < n; ++i) {
            InvoiceMarket.Receivable memory r = market.getReceivable(_activeIds[i]);
            nav += _value(r);
            if (buyer != address(0) && r.buyer == buyer && r.status == InvoiceMarket.Status.Funded) {
                exposure += r.fundedAmount;
            }
        }
    }

    function _prune() internal {
        uint256 i = 0;
        while (i < _activeIds.length) {
            uint256 id = _activeIds[i];
            InvoiceMarket.Status s = market.getReceivable(id).status;
            if (s == InvoiceMarket.Status.Funded) {
                ++i;
            } else {
                _activeIds[i] = _activeIds[_activeIds.length - 1];
                _activeIds.pop();
                emit InvoiceRemoved(id, s);
            }
        }
    }
}
