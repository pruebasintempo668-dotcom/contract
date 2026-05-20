// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract COPToken is ERC20 {

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    // Mint inicial: 1,000,000 COP
    constructor() ERC20("Colombian Peso Token", "COP") {
        _mint(msg.sender, 1_000_000 * 10 ** decimals());
    }

    // Permite mintear tokens adicionales (solo para testing)
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    // Helper: facilita aprobar tokens para el escrow
    function approveEscrow(address escrow, uint256 amount) external {
        approve(escrow, amount);
    }
}
