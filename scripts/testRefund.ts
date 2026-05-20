import { network } from "hardhat";

async function main() {
  const { ethers } = await network.getOrCreate();

  // DIRECCIONES CONTRATOS

  const TOKEN_ADDRESS = "0x83c7bE4DF861Cb79eC0f67539453D5Aa6A5f029d";
  const NFT_ADDRESS = "0x83a9B49521Eea01cFEF2C3Acd0aD4621d680BFd9";
  const SAFE_ADDRESS = "0x4e8F1251745CB3358a4eCEfFCC4E9525E02EaD60";
  const ESCROW_ADDRESS = "0xfAbD84cccd208E0bd53cfA6022d74907b2790dDe";


  // CUENTAS

  const [
    deployer,
    owner1,
    owner2,
    owner3,
    buyer,
    seller
  ] = await ethers.getSigners();

  
  // CONTRATOS

  const escrow = await ethers.getContractAt(
    "VehicleEscrow",
    ESCROW_ADDRESS
  );

  const safe = await ethers.getContractAt(
    "Safe",
    SAFE_ADDRESS
  );

  const token = await ethers.getContractAt(
    "COPToken",
    TOKEN_ADDRESS
  );



    // BALANCES INICIALES


  const decimals = await token.decimals();
  const dec = Number(decimals);


    console.log("\n===== BALANCES INICIALES =====");
  const buyerInitial = await token.balanceOf(buyer.address);
  const sellerInitial = await token.balanceOf(seller.address);

  console.log("Buyer :", ethers.formatUnits(buyerInitial, dec));
  console.log("Seller:", ethers.formatUnits(sellerInitial, dec));

  
  // CREAR ESCROW

  const price = ethers.parseUnits("1000", dec);

  console.log("\n===== CREATE ESCROW =====");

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


  // APPROVE


  console.log("\n===== APPROVE =====");

  await (
    await token
      .connect(buyer)
      .approve(
        ESCROW_ADDRESS,
        price
      )
  ).wait();

  // DEPOSIT


  console.log("\n===== DEPOSIT =====");

  await (
    await escrow
      .connect(buyer)
      .depositFunds(escrowId)
  ).wait();


  // BALANCE BEFORE


  const buyerBefore = await token.balanceOf(
    buyer.address
  );

  console.log(
    "\nBuyer before refund:",
    ethers.formatUnits(buyerBefore, dec)
  );

  // ENCODE REFUND()


  console.log("\n===== ENCODE REFUND =====");

  const refundData = escrow.interface.encodeFunctionData(
    "refund",
    [escrowId]
  );


  // SAFE TX HASH

  const nonce = await safe.nonce();

  const txHash = await safe.getTransactionHash(
    ESCROW_ADDRESS,
    0,
    refundData,
    0,
    0,
    0,
    0,
    ethers.ZeroAddress,
    ethers.ZeroAddress,
    nonce
  );

  console.log("Safe txHash:", txHash);


  // APPROVE HASH OWNER1


  console.log("\n===== OWNER1 APPROVES =====");

  await (
    await safe
      .connect(owner1)
      .approveHash(txHash)
  ).wait();


  // APPROVE HASH OWNER2


  console.log("\n===== OWNER2 APPROVES =====");

  await (
    await safe
      .connect(owner2)
      .approveHash(txHash)
  ).wait();


  // SIGNATURES TYPE 1


  const sig1 = ethers.solidityPacked(
    ["bytes32","bytes32","uint8"],
    [
      ethers.zeroPadValue(owner1.address, 32),
      ethers.ZeroHash,
      1
    ]
  );

  const sig2 = ethers.solidityPacked(
    ["bytes32","bytes32","uint8"],
    [
      ethers.zeroPadValue(owner2.address, 32),
      ethers.ZeroHash,
      1
    ]
  );

  // IMPORTANTE:
  // firmas ordenadas ascendentemente

  const signatures =
    owner1.address.toLowerCase() <
    owner2.address.toLowerCase()
      ? sig1 + sig2.slice(2)
      : sig2 + sig1.slice(2);


  // EXEC SAFE TRANSACTION

  console.log("\n===== EXEC REFUND =====");

  const execTx = await safe
    .connect(owner1)
    .execTransaction(
      ESCROW_ADDRESS,
      0,
      refundData,
      0,
      0,
      0,
      0,
      ethers.ZeroAddress,
      ethers.ZeroAddress,
      signatures
    );

  await execTx.wait();

  console.log("Refund ejecutado");


  // BUYER BALANCE AFTER


  const buyerAfter = await token.balanceOf(
    buyer.address
  );

  console.log(
    "\nBuyer after refund:",
    ethers.formatUnits(buyerAfter, dec)
  );

  console.log("\n===== BALANCES FINALES =====");

  const buyerFinal = await token.balanceOf(buyer.address);

  const sellerFinal = await token.balanceOf(seller.address);

  console.log("Buyer :", ethers.formatUnits(buyerFinal, dec));

  console.log("Seller:", ethers.formatUnits(sellerFinal, dec));


  // ESCROW STATE

  const escrowData = await escrow.getEscrow(
    escrowId
  );

  console.log(
    "\nEscrow state:",
    escrowData.state.toString()
  );

  console.log("\n===== FIN =====");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});