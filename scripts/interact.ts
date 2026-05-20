import { network } from "hardhat";

async function main() {
  const { ethers } = await network.getOrCreate();

  //DIRECCIONES CONTRATOS DESPLEGADOS

  const TOKEN_ADDRESS = "0x83c7bE4DF861Cb79eC0f67539453D5Aa6A5f029d";
  const NFT_ADDRESS = "0x83a9B49521Eea01cFEF2C3Acd0aD4621d680BFd9";
  const SAFE_ADDRESS = "0x4e8F1251745CB3358a4eCEfFCC4E9525E02EaD60";
  const ESCROW_ADDRESS = "0xfAbD84cccd208E0bd53cfA6022d74907b2790dDe";

  // CUENTAS
  const [deployer, owner1, owner2, owner3, buyer, seller] =
    await ethers.getSigners();

  console.log("###################################################################")
  console.log("BUYER :", buyer.address);
  console.log("SELLER:", seller.address);
  console.log("###################################################################")


 
  // INSTANCIAS
  const token = await ethers.getContractAt("COPToken", TOKEN_ADDRESS);
  const escrow = await ethers.getContractAt("VehicleEscrow", ESCROW_ADDRESS);
  const nft = await ethers.getContractAt("VehicleNFT", NFT_ADDRESS);
  const decimals = await token.decimals();
  const dec = Number(decimals);

  // BALANCES INICIALES
  console.log("\n===== BALANCES INICIALES =====");
  const buyerInitial = await token.balanceOf(buyer.address);
  const sellerInitial = await token.balanceOf(seller.address);

  console.log("Buyer :", ethers.formatUnits(buyerInitial, dec));
  console.log("Seller:", ethers.formatUnits(sellerInitial, dec));


  // CREAR ESCROW
  console.log("\n===== CREANDO ESCROW =====");

  //SE DEFINE VALOR DEL CONTRATO
  const price = ethers.parseUnits("1000", dec);

  const createTx = await escrow
    .connect(buyer)
    .createEscrow(
      seller.address,
      "ABC123",
      "VIN001",
      "CH001",
      "EN001",
      price,
      1,
      false,
    );

  const receipt = await createTx.wait();

  console.log("Escrow creado");


  // OBTENER ESCROW ID DEL EVENTO
  const event = receipt!.logs.find(
    (log: any) => log.fragment?.name === "EscrowCreated",
  ) as any;

  const escrowId = event.args.id;

  console.log("Escrow ID:", escrowId.toString());


  // APROBAR TOKENS
  console.log("\n===== APROBANDO TOKENS =====");

  const approveTx = await token.connect(buyer).approve(ESCROW_ADDRESS, price);

  await approveTx.wait();

  console.log("Tokens aprobados por el vendedor");


  // DEPOSITAR

  console.log("\n===== DEPOSITANDO =====");

  const depositTx = await escrow.connect(buyer).depositFunds(escrowId);

  await depositTx.wait();

  console.log("Fondos depositados");

  
  // CONFIRMAR ENTREGA


  console.log("\n===== CONFIRM DELIVERY =====");

  const confirmTx = await escrow.connect(buyer).confirmDelivery(escrowId);

  await confirmTx.wait();

  console.log("Entrega confirmada");


  // LIBERAR FONDOS
  console.log("\n===== RELEASE FUNDS =====");
  console.log("Escrow configurado en NFT:", await nft.escrowContract());

  console.log("Escrow actual:", await escrow.getAddress());

  const releaseTx = await escrow.connect(buyer).releaseFunds(escrowId);

  await releaseTx.wait();

  const releaseReceipt = await releaseTx.wait();


  // BALANCES FINALES

  console.log("\n===== BALANCES FINALES =====");

  const buyerFinal = await token.balanceOf(buyer.address);

  const sellerFinal = await token.balanceOf(seller.address);

  console.log("Buyer :", ethers.formatUnits(buyerFinal, dec));

  console.log("Seller:", ethers.formatUnits(sellerFinal, dec));

  // DATOS ESCROW

  console.log("\n===== ESCROW =====");

  const escrowData = await escrow.getEscrow(escrowId);

  console.log(escrowData);


  // NFT OWNER

  console.log("\n===== NFT =====");

  const tokenId = await nft.nextTokenId();

  console.log("NFT ID:", tokenId.toString());

  const owner = await nft.ownerOf(tokenId);

  console.log("Dueño NFT:", owner);

  const cert = await nft.getCertificate(tokenId);

  console.log("CERTIFICADO");

  console.log("Escrow ID:", cert.escrowId.toString());

  console.log("Placa:", cert.placa);

  console.log("VIN:", cert.vin);

  console.log("Chasis:", cert.chasis);

  console.log("Motor:", cert.motor);

  console.log("Monto:", ethers.formatUnits(cert.monto, dec));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
