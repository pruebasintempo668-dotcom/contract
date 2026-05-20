import { network } from "hardhat";

async function main() {
 const { ethers } = await network.getOrCreate();

  //Informacion de cuentas
  const [
    deployer,
    owner1,
    owner2,
    owner3,
    buyer,
    seller
  ] = await ethers.getSigners();

  console.log("========================================");
  console.log("DEPLOYER :", deployer.address);
  console.log("OWNER 1  :", owner1.address);
  console.log("OWNER 2  :", owner2.address);
  console.log("OWNER 3  :", owner3.address);
  console.log("BUYER    :", buyer.address);
  console.log("SELLER   :", seller.address);
  console.log("========================================");


  //Deploy Token

  const TokenFactory = await ethers.getContractFactory("COPToken");

  const token = await TokenFactory.deploy();

  await token.waitForDeployment();

  const tokenAddress = await token.getAddress();

  console.log("COPToken:", tokenAddress);


  // DEPLOY NFT
  const NFTFactory = await ethers.getContractFactory("VehicleNFT");

  const nft = await NFTFactory.deploy();

  await nft.waitForDeployment();

  const nftAddress = await nft.getAddress();

  console.log("VehicleNFT:", nftAddress);



  // DEPLOY SAFE

  const SafeFactory = await ethers.getContractFactory("Safe");

  const safe = await SafeFactory.deploy();

  await safe.waitForDeployment();

  const safeAddress = await safe.getAddress();

  console.log("Safe:", safeAddress);


  // CONFIGURAR SAFE


  const owners = [
    owner1.address,
    owner2.address,
    owner3.address
  ];

  const threshold = 2;

  const setupTx = await safe.setup(
    owners,
    threshold,

    ethers.ZeroAddress,
    "0x",

    ethers.ZeroAddress,

    ethers.ZeroAddress,
    0,
    ethers.ZeroAddress
  );

  await setupTx.wait();

  console.log("Safe configurado");


  // VERIFICAR SAFE
  const currentOwners = await safe.getOwners();

  const currentThreshold = await safe.getThreshold();

  console.log("Owners:", currentOwners);

  console.log(
    "Threshold:",
    currentThreshold.toString()
  );



  // DEPLOY ESCROW

  const EscrowFactory = await ethers.getContractFactory(
    "VehicleEscrow"
  );

  const escrow = await EscrowFactory.deploy(
    tokenAddress,
    nftAddress,
    safeAddress
  );

  await escrow.waitForDeployment();

  const escrowAddress = await escrow.getAddress();

  console.log("VehicleEscrow:", escrowAddress);

  const tx = await nft.setEscrowContract(
    escrowAddress
  );

  await tx.wait();

  console.log(
    "Escrow autorizado para mintear NFT"
  );


  // MINT TOKENS PARA BUYER
  const decimals = await token.decimals();
  const dec = Number(decimals); 
  const mintAmount = ethers.parseUnits("10000", dec);

  const mintTx = await token.mint(
    buyer.address,
    mintAmount
  );

  await mintTx.wait();

  console.log(
    "Tokens enviados al buyer"
  );


  // APROBAR ESCROW

  const approveAmount = ethers.parseUnits("5000", dec);

  const approveTx = await token
    .connect(buyer)
    .approve(
      escrowAddress,
      approveAmount
    );

  await approveTx.wait();

  console.log(
    "Escrow aprobado para usar tokens"
  );



  // RESUMEN FINAL
  console.log("DEPLOY FINALIZADO");
  console.log("TOKEN :", tokenAddress);
  console.log("NFT :", nftAddress);
  console.log("SAFE :", safeAddress);
  console.log("ESCROW :", escrowAddress);

  console.log("========================================");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});