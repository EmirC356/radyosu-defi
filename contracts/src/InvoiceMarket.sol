// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title InvoiceMarket
/// @notice Invoice-finance settlement in USDC. A seller registers a receivable, the buyer confirms it on-chain,
///         an allowlisted funder (in production: a licensed factoring company) funds it at a discount (USDC goes
///         straight to the seller), and the buyer repays the face amount to the funder, minus a protocol fee
///         taken from the funder's yield only. After a default the seller may repay instead (recourse).
/// @dev The contract never holds USDC: every transfer goes directly between the parties.
///      "investor" in storage, events and errors means the funder.
///      All amounts are in the token's base units (the Fuji hackathon USDC has 6 decimals).
contract InvoiceMarket is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum Status {
        None,
        Registered,
        Confirmed,
        Funded,
        Repaid,
        Defaulted
    }

    struct Receivable {
        bytes32 invoiceHash; // hash of the invoice document (computed off-chain)
        address seller; // who registered it and receives the funding
        address buyer; // who owes the face amount
        address investor; // who funded it; zero until Funded
        uint256 faceAmount; // amount the buyer repays, in USDC base units
        uint256 fundedAmount; // price the investor paid (face minus discount); zero until Funded
        uint64 dueDate; // unix seconds
        uint64 fundedAt; // unix seconds; zero until Funded
        uint16 discountBps; // discount on face the investor gets, in basis points
        uint16 feeBps; // protocol fee on the investor's yield, fixed at funding time; zero until Funded
        Status status;
    }

    uint16 public constant BPS = 10_000;
    uint16 public constant MAX_DISCOUNT_BPS = 5_000; // 50% of face
    uint16 public constant MAX_FEE_BPS = 2_000; // 20% of the investor's yield

    IERC20 public immutable usdc;
    /// @notice Seconds after dueDate before anyone can mark a funded receivable as defaulted.
    uint64 public immutable gracePeriod;

    /// @notice Current protocol fee on investor yield, applied to receivables funded from now on.
    uint16 public feeBps;
    address public feeRecipient;
    /// @notice Id the next registered receivable gets. Ids start at 1; 0 means "none".
    uint256 public nextId = 1;
    /// @notice Receivable id a seller registered under an invoice hash, or 0 if that seller never registered it.
    /// @dev Keyed per seller, so copying someone else's hash (from the mempool or by guessing an invoice number)
    ///      can't block that seller: the copy only occupies the copier's own slot.
    mapping(address seller => mapping(bytes32 invoiceHash => uint256 id)) public idOfHash;
    /// @notice Addresses allowed to call `fund`. Maintained by the owner.
    mapping(address => bool) public isFunderAllowed;

    mapping(uint256 => Receivable) private _receivables;

    event Registered(
        uint256 indexed id,
        address indexed seller,
        address indexed buyer,
        bytes32 invoiceHash,
        uint256 faceAmount,
        uint64 dueDate,
        uint16 discountBps
    );
    event Confirmed(uint256 indexed id, address indexed buyer);
    event Funded(uint256 indexed id, address indexed investor, uint256 price);
    /// @param payer the buyer, or the seller when repaying a defaulted receivable (recourse)
    event Repaid(uint256 indexed id, address indexed payer, uint256 toInvestor, uint256 fee);
    event Defaulted(uint256 indexed id, address indexed caller);
    event FeeBpsUpdated(uint16 oldFeeBps, uint16 newFeeBps);
    event FeeRecipientUpdated(address indexed oldRecipient, address indexed newRecipient);
    event FunderAllowed(address indexed funder, bool allowed);

    error ZeroAddress();
    error ZeroHash();
    error DuplicateHash(uint256 existingId);
    error SellerIsBuyer();
    error ZeroAmount();
    error AmountTooLarge();
    error InvalidDiscount();
    error InvalidDueDate();
    error FeeTooHigh();
    error InvalidStatus(Status current);
    error NotBuyer();
    error SelfFunding();
    error FunderNotAllowed();
    error NotAuthorizedRepayer();
    error PastDue();
    error GracePeriodNotOver();

    constructor(IERC20 usdc_, address owner_, address feeRecipient_, uint16 feeBps_, uint64 gracePeriod_)
        Ownable(owner_)
    {
        if (address(usdc_) == address(0) || feeRecipient_ == address(0)) revert ZeroAddress();
        if (feeBps_ > MAX_FEE_BPS) revert FeeTooHigh();
        usdc = usdc_;
        feeRecipient = feeRecipient_;
        feeBps = feeBps_;
        gracePeriod = gracePeriod_;
    }

    // ------------------------------------------------------------------ lifecycle

    /// @notice Seller registers a receivable. A seller can't register the same invoice hash twice; a different
    ///         seller can, which is why the buyer must check `seller` before confirming.
    function register(bytes32 invoiceHash, address buyer, uint256 faceAmount, uint64 dueDate, uint16 discountBps)
        external
        returns (uint256 id)
    {
        if (invoiceHash == bytes32(0)) revert ZeroHash();
        uint256 existing = idOfHash[msg.sender][invoiceHash];
        if (existing != 0) revert DuplicateHash(existing);
        if (buyer == address(0)) revert ZeroAddress();
        if (buyer == msg.sender) revert SellerIsBuyer();
        if (faceAmount == 0) revert ZeroAmount();
        if (faceAmount > type(uint128).max) revert AmountTooLarge();
        if (discountBps == 0 || discountBps > MAX_DISCOUNT_BPS) revert InvalidDiscount();
        if (dueDate <= block.timestamp) revert InvalidDueDate();

        id = nextId++;
        Receivable storage r = _receivables[id];
        r.invoiceHash = invoiceHash;
        r.seller = msg.sender;
        r.buyer = buyer;
        r.faceAmount = faceAmount;
        r.dueDate = dueDate;
        r.discountBps = discountBps;
        r.status = Status.Registered;
        idOfHash[msg.sender][invoiceHash] = id;

        emit Registered(id, msg.sender, buyer, invoiceHash, faceAmount, dueDate, discountBps);
    }

    /// @notice Buyer acknowledges the debt on-chain. Only confirmed receivables can be funded.
    function confirm(uint256 id) external {
        Receivable storage r = _receivables[id];
        if (r.status != Status.Registered) revert InvalidStatus(r.status);
        if (msg.sender != r.buyer) revert NotBuyer();
        if (block.timestamp >= r.dueDate) revert PastDue();

        r.status = Status.Confirmed;
        emit Confirmed(id, msg.sender);
    }

    /// @notice An allowlisted funder pays face minus discount; it goes straight to the seller in this transaction.
    /// @dev The funder must first approve `quote(id).price` to this contract.
    function fund(uint256 id) external nonReentrant {
        Receivable storage r = _receivables[id];
        if (r.status != Status.Confirmed) revert InvalidStatus(r.status);
        if (msg.sender == r.seller || msg.sender == r.buyer) revert SelfFunding();
        if (!isFunderAllowed[msg.sender]) revert FunderNotAllowed();
        if (block.timestamp >= r.dueDate) revert PastDue();

        uint256 price = _price(r.faceAmount, r.discountBps);
        address seller = r.seller;

        // effects
        r.investor = msg.sender;
        r.fundedAmount = price;
        // casting to 'uint64' is safe because unix seconds fit in uint64 for ~584 billion years
        // forge-lint: disable-next-line(unsafe-typecast)
        r.fundedAt = uint64(block.timestamp);
        r.feeBps = feeBps;
        r.status = Status.Funded;
        emit Funded(id, msg.sender, price);

        // interaction
        usdc.safeTransferFrom(msg.sender, seller, price);
    }

    /// @notice Pays the face amount: the funder gets face minus the protocol fee, the fee recipient gets the fee.
    ///         The buyer can repay while Funded or Defaulted (late payment). After a default the seller can
    ///         repay instead (recourse); the funder is paid exactly the same way. Nobody else can repay.
    /// @dev The payer (msg.sender) must first approve `faceAmount` to this contract.
    function repay(uint256 id) external nonReentrant {
        Receivable storage r = _receivables[id];
        if (r.status != Status.Funded && r.status != Status.Defaulted) revert InvalidStatus(r.status);
        bool recourse = r.status == Status.Defaulted && msg.sender == r.seller;
        if (msg.sender != r.buyer && !recourse) revert NotAuthorizedRepayer();

        uint256 face = r.faceAmount;
        uint256 fee = _fee(face, r.fundedAmount, r.feeBps);
        uint256 toInvestor = face - fee;
        address investor = r.investor;
        address recipient = feeRecipient;

        // effects
        r.status = Status.Repaid;
        emit Repaid(id, msg.sender, toInvestor, fee);

        // interactions
        usdc.safeTransferFrom(msg.sender, investor, toInvestor);
        if (fee != 0) usdc.safeTransferFrom(msg.sender, recipient, fee);
    }

    /// @notice Anyone can flag a funded receivable as defaulted once dueDate + gracePeriod has passed.
    ///         Moves no funds; the investor bears the loss unless the buyer repays later.
    function markDefaulted(uint256 id) external {
        Receivable storage r = _receivables[id];
        if (r.status != Status.Funded) revert InvalidStatus(r.status);
        if (block.timestamp <= uint256(r.dueDate) + gracePeriod) revert GracePeriodNotOver();

        r.status = Status.Defaulted;
        emit Defaulted(id, msg.sender);
    }

    // ------------------------------------------------------------------ views

    /// @notice Full receivable. Unknown ids return a zeroed struct with status None (no revert).
    function getReceivable(uint256 id) external view returns (Receivable memory) {
        return _receivables[id];
    }

    /// @notice What funding costs and what fee repayment will take.
    /// @return price USDC the investor pays (and must approve) to fund; the paid amount once funded.
    /// @return fee   protocol fee taken at repayment: at the current rate before funding, the fixed rate after.
    function quote(uint256 id) external view returns (uint256 price, uint256 fee) {
        Receivable storage r = _receivables[id];
        if (r.status == Status.None) return (0, 0);
        if (r.fundedAt != 0) {
            price = r.fundedAmount;
            fee = _fee(r.faceAmount, price, r.feeBps);
        } else {
            price = _price(r.faceAmount, r.discountBps);
            fee = _fee(r.faceAmount, price, feeBps);
        }
    }

    // ------------------------------------------------------------------ admin

    /// @notice Changes the fee for receivables funded from now on. Funded receivables keep their rate.
    function setFeeBps(uint16 newFeeBps) external onlyOwner {
        if (newFeeBps > MAX_FEE_BPS) revert FeeTooHigh();
        emit FeeBpsUpdated(feeBps, newFeeBps);
        feeBps = newFeeBps;
    }

    /// @notice Adds or removes a funder. Removing one only stops new fundings: receivables it already funded
    ///         are still repaid to it.
    function setFunderAllowed(address funder, bool allowed) external onlyOwner {
        if (funder == address(0)) revert ZeroAddress();
        isFunderAllowed[funder] = allowed;
        emit FunderAllowed(funder, allowed);
    }

    function setFeeRecipient(address newRecipient) external onlyOwner {
        if (newRecipient == address(0)) revert ZeroAddress();
        emit FeeRecipientUpdated(feeRecipient, newRecipient);
        feeRecipient = newRecipient;
    }

    // ------------------------------------------------------------------ math

    /// @dev price = face - floor(face * discountBps / BPS). Rounding favours the seller by < 1 base unit.
    function _price(uint256 face, uint16 discountBps) private pure returns (uint256) {
        return face - (face * discountBps) / BPS;
    }

    /// @dev fee = floor((face - price) * feeBps / BPS): a share of the investor's yield, never of principal.
    function _fee(uint256 face, uint256 price, uint16 rate) private pure returns (uint256) {
        return ((face - price) * rate) / BPS;
    }
}
