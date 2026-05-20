// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

import "./VehicleNFT.sol";
import "./Safe.sol";

contract VehicleEscrow is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum EscrowState {
        Created,
        Funded,
        Confirmed,
        Released,
        Refunded
    }

    // Tipos de vehiculo
    enum VehicleType {
        Moto,
        Vehiculo,
        Camioneta
    }

    uint256 public constant ESCROW_DURATION = 7 days;

    // Estructura de cada escrow
    struct Escrow {
        address buyer;
        address seller;
        string vehiclePlate;
        string vin;
        string chassisNumber;
        string engineNumber;
        uint256 price;
        EscrowState state;
        VehicleType vehicleType;
        bool isHeavyMachinery;
        uint48 createdAt;
        uint48 expiresAt;
    }

    IERC20 public immutable copToken;
    VehicleNFT public immutable nft;
    Safe public immutable safe;

    uint256 public escrowCount;

    mapping(uint256 => Escrow) public escrows;

    //EVENTOS
    event EscrowCreated(uint256 indexed id, address indexed buyer, address indexed seller);
    event EscrowUpdated(uint256 indexed id);
    event FundsDeposited(uint256 indexed id, uint256 amount);
    event DeliveryConfirmed(uint256 indexed id);
    event FundsReleased( uint256 indexed id, address indexed seller, uint256 amount);
    event Refunded(uint256 indexed id, address indexed buyer, uint256 amount);

    modifier escrowExists(uint256 _id) {
        require(_id < escrowCount, "Escrow inexistente");
        _;
    }

    modifier onlyBuyer(uint256 _id) {
        require(msg.sender == escrows[_id].buyer, "Solo el comprador");
        _;
    }

    modifier onlySafe() {
        require(msg.sender == address(safe), "Solo el Safe multifirma");
        _;
    }

    constructor(address _copToken, address _nft, address _safe) {
        require(_copToken != address(0), "Token invalido");
        require(_nft != address(0), "NFT invalido");
        require(_safe != address(0), "Safe invalido");

        copToken = IERC20(_copToken);
        nft = VehicleNFT(_nft);
        safe = Safe(payable(_safe));
    }


    // CREAR ESCROW
    function createEscrow(
        address _seller,
        string memory _vehiclePlate,
        string memory _vin,
        string memory _chassisNumber,
        string memory _engineNumber,
        uint256 _price,
        VehicleType _vehicleType,
        bool _isHeavyMachinery
    ) external returns (uint256) {
        require(_seller != address(0), "Seller invalido");
        require(_seller != msg.sender, "No puedes comprarte a ti mismo");
        require(_price > 0, "Precio debe ser > 0");
        uint256 id = escrowCount++;
        escrows[id] = Escrow({
            buyer: msg.sender,
            seller: _seller,
            vehiclePlate: _vehiclePlate,
            vin: _vin,
            chassisNumber: _chassisNumber,
            engineNumber: _engineNumber,
            price: _price,
            state: EscrowState.Created,
            vehicleType: _vehicleType,
            isHeavyMachinery: _isHeavyMachinery,
            createdAt: uint48(block.timestamp),
            expiresAt: uint48(block.timestamp + ESCROW_DURATION)
        });
        emit EscrowCreated(id, msg.sender, _seller);
        return id;
    }


    // DEPOSITAR FONDOS
    function depositFunds(uint256 _id) external escrowExists(_id) onlyBuyer(_id) nonReentrant {
        Escrow storage e = escrows[_id];
        require(e.state == EscrowState.Created, "Estado invalido");
        require(block.timestamp <= e.expiresAt, "Escrow expirado");
        copToken.safeTransferFrom(msg.sender, address(this), e.price);
        e.state = EscrowState.Funded;
        emit FundsDeposited(_id, e.price);
    }


    // CONFIRMAR ENTREGA
    function confirmDelivery(uint256 _id) external escrowExists(_id) onlyBuyer(_id) {
        Escrow storage e = escrows[_id];
        require(e.state == EscrowState.Funded, "Debe estar fondeado");
        e.state = EscrowState.Confirmed;
        emit DeliveryConfirmed(_id);
    }


    // LIBERAR FONDOS
    function releaseFunds(uint256 _id) external escrowExists(_id) nonReentrant {
        Escrow storage e = escrows[_id];
        require(e.state == EscrowState.Confirmed, "No confirmado");
        require(msg.sender == e.buyer, "No autorizado");
        e.state = EscrowState.Released;
        copToken.safeTransfer(e.seller, e.price);
        nft.mintCertificate(
            e.buyer,
            _id,
            e.vehiclePlate,
            e.vin,
            e.chassisNumber,
            e.engineNumber,
            e.price
        );
        emit FundsReleased(_id, e.seller, e.price);
    }

   
    // REEMBOLSO POR MULTISIG
    function refund( uint256 _id) external escrowExists(_id) onlySafe nonReentrant {
        Escrow storage e = escrows[_id];
        require(
            e.state == EscrowState.Funded || e.state == EscrowState.Confirmed,
            "Estado invalido"
        );
        e.state = EscrowState.Refunded;
        copToken.safeTransfer(e.buyer, e.price);
        emit Refunded(_id, e.buyer, e.price);
    }


    // ACTUALIZAR ESCROW (SAFE)
    function updateEscrow(
        uint256 _id,
        string memory _vehiclePlate,
        string memory _vin,
        string memory _chassisNumber,
        string memory _engineNumber,
        uint256 _price,
        VehicleType _vehicleType,
        bool _isHeavyMachinery
    ) external escrowExists(_id) onlySafe {
        Escrow storage e = escrows[_id];
        require(
            e.state == EscrowState.Created,
            "Solo editable antes de fondear"
        );
        require(_price > 0, "Precio debe ser > 0");
        e.vehiclePlate = _vehiclePlate;
        e.vin = _vin;
        e.chassisNumber = _chassisNumber;
        e.engineNumber = _engineNumber;
        e.price = _price;
        e.vehicleType = _vehicleType;
        e.isHeavyMachinery = _isHeavyMachinery;
        emit EscrowUpdated(_id);
    }


    // CANCELAR ESCROW EXPIRADO

    function cancelExpiredEscrow(uint256 _id) external escrowExists(_id) {
        Escrow storage e = escrows[_id];
        require(e.state == EscrowState.Created, "No cancelable");
        require(block.timestamp > e.expiresAt, "Aun no expira");
        e.state = EscrowState.Refunded;
    }



    // CONSULTAS SAFE
    function getSafeOwners() external view returns (address[] memory) {
        return safe.getOwners();
    }

    function getSafeThreshold() external view returns (uint256) {
        return safe.getThreshold();
    }

    function isSafeOwner(address account) external view returns (bool) {
        return safe.isOwner(account);
    }

 
    // LECTURA ESCROW
    function getEscrow(
        uint256 _id
    ) external view escrowExists(_id) returns (Escrow memory) {
        return escrows[_id];
    }

    function isExpired(
        uint256 _id
    ) external view escrowExists(_id) returns (bool) {
        Escrow storage e = escrows[_id];

        return (e.state == EscrowState.Created &&
            block.timestamp > e.expiresAt);
    }
}
