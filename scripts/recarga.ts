import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect();

    const [
    deployer,
    owner1,
    owner2,
    owner3,
    buyer,
    seller
  ] = await ethers.getSigners();

  const tokenAddress = "0x83c7bE4DF861Cb79eC0f67539453D5Aa6A5f029d";

  const token = await ethers.getContractAt("COPToken", tokenAddress);

  // Monto a recargar
  const monto = "100000000"; // 100 millones

  const decimals = await token.decimals();
  const dec = Number(decimals);

  console.log("===== RECARGA =====");
  console.log("Admin:", deployer.address);
  console.log("Destino:", buyer);
  console.log("Monto:", monto);

  const tx = await token
    .mint(
      buyer,
      ethers.parseUnits(monto, dec)
    );

  await tx.wait();

  const balance = await token.balanceOf(buyer);

  console.log("Recarga exitosa ✅");
  console.log(
    "Nuevo balance:",
    ethers.formatUnits(balance, dec)
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});