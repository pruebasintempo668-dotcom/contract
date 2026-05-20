// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

contract VehicleNFT is ERC721, Ownable {
    using Strings for uint256;

    uint256 public nextTokenId;

    address public escrowContract;

    struct CertificateData {
        uint256 escrowId;
        string placa;
        string vin;
        string chasis;
        string motor;
        uint256 monto;
        uint256 fecha;
    }

    mapping(uint256 => CertificateData) public certificates;

    string private baseTokenURI;

    constructor() ERC721("Vehicle Certificate NFT", "VCERT") {}

    function setEscrowContract(address _escrow) external onlyOwner {
        escrowContract = _escrow;
    }

    modifier onlyEscrow() {
        require(msg.sender == escrowContract, "Solo escrow autorizado");
        _;
    }

    function mintCertificate(
        address to,
        uint256 escrowId,
        string memory placa,
        string memory vin,
        string memory chasis,
        string memory motor,
        uint256 monto
    ) external onlyEscrow returns (uint256) {
        nextTokenId++;

        uint256 tokenId = nextTokenId;

        _safeMint(to, tokenId);

        certificates[tokenId] = CertificateData({
            escrowId: escrowId,
            placa: placa,
            vin: vin,
            chasis: chasis,
            motor: motor,
            monto: monto,
            fecha: block.timestamp
        });

        return tokenId;
    }

    function setBaseURI(string memory uri) external onlyOwner {
        baseTokenURI = uri;
    }

    function _baseURI() internal view override returns (string memory) {
        return baseTokenURI;
    }

    function tokenURI(
        uint256 tokenId
    ) public view override returns (string memory) {
        require(_ownerOf(tokenId) != address(0), "NFT no existe");

        if (bytes(baseTokenURI).length == 0) {
            return "";
        }

        return
            string(abi.encodePacked(baseTokenURI, tokenId.toString(), ".json"));
    }

    function getCertificate(
        uint256 tokenId
    ) external view returns (CertificateData memory) {
        require(_ownerOf(tokenId) != address(0), "NFT no existe");

        return certificates[tokenId];
    }
}
