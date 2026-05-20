import { expect } from "chai";
import { network } from "hardhat";

describe("Vehicle Escrow Refund Flow", function () {

  let ethers: any;

  let deployer: any;
  let owner1: any;
  let owner2: any;
  let buyer: any;
  let seller: any;

  let token: any;
  let nft: any;
  let escrow: any;

  let escrowId: any;

  beforeEach(async function () {

    ({ ethers } = await network.getOrCreate());

    [
      deployer,
      owner1,
      owner2,
      buyer,
      seller
    ] = await ethers.getSigners();

    // =====================================================
    // DEPLOY TOKEN
    // =====================================================

    const TokenFactory =
      await ethers.getContractFactory(
        "COPToken"
      );

    token = await TokenFactory.deploy();

    await token.waitForDeployment();

    // =====================================================
    // DEPLOY NFT
    // =====================================================

    const NFTFactory =
      await ethers.getContractFactory(
        "VehicleNFT"
      );

    nft = await NFTFactory.deploy();

    await nft.waitForDeployment();

    // =====================================================
    // DEPLOY ESCROW
    // =====================================================

    const EscrowFactory =
      await ethers.getContractFactory(
        "VehicleEscrow"
      );

    escrow = await EscrowFactory.deploy(
      await token.getAddress(),
      await nft.getAddress(),

      // SAFE MOCK
      deployer.address
    );

    await escrow.waitForDeployment();

    // =====================================================
    // CONFIGURAR NFT
    // =====================================================

    await nft.setEscrowContract(
      await escrow.getAddress()
    );

    // =====================================================
    // MINT TOKENS
    // =====================================================

    const decimals =
      await token.decimals();

    const dec =
      Number(decimals);

    const mintAmount =
      ethers.parseUnits(
        "10000",
        dec
      );

    await token.mint(
      buyer.address,
      mintAmount
    );

  });

  // =====================================================
  // REFUND FLOW
  // =====================================================

  it("Debe hacer refund correctamente", async function () {

    const decimals =
      await token.decimals();

    const dec =
      Number(decimals);

    const price =
      ethers.parseUnits(
        "1000",
        dec
      );

    // =====================================================
    // BALANCE INICIAL
    // =====================================================

    const initialBalance =
      await token.balanceOf(
        buyer.address
      );

    console.log(
      "BUYER INITIAL:",
      ethers.formatUnits(
        initialBalance,
        dec
      )
    );

    // =====================================================
    // CREATE ESCROW
    // =====================================================

    const createTx =
      await escrow
        .connect(buyer)
        .createEscrow(
          seller.address,
          "ABC123",
          "VIN001",
          "CH001",
          "EN001",
          price,
          1,
          false
        );

    const receipt =
      await createTx.wait();

    const event =
      receipt.logs.find(
        (log: any) =>
          log.fragment?.name ===
          "EscrowCreated"
      ) as any;

    escrowId =
      event.args.id;

    // =====================================================
    // APPROVE
    // =====================================================

    await token
      .connect(buyer)
      .approve(
        await escrow.getAddress(),
        price
      );

    // =====================================================
    // DEPOSIT
    // =====================================================

    await escrow
      .connect(buyer)
      .depositFunds(
        escrowId
      );

    // =====================================================
    // BALANCE AFTER DEPOSIT
    // =====================================================

    const afterDeposit =
      await token.balanceOf(
        buyer.address
      );

    console.log(
      "BUYER AFTER DEPOSIT:",
      ethers.formatUnits(
        afterDeposit,
        dec
      )
    );

    // =====================================================
    // REFUND
    // =====================================================

    await escrow
      .connect(deployer)
      .refund(
        escrowId
      );

    // =====================================================
    // BALANCE FINAL
    // =====================================================

    const finalBalance =
      await token.balanceOf(
        buyer.address
      );

    console.log(
      "BUYER FINAL:",
      ethers.formatUnits(
        finalBalance,
        dec
      )
    );

    // =====================================================
    // VALIDAR BALANCE
    // =====================================================

    expect(finalBalance)
      .to.equal(initialBalance);

    // =====================================================
    // VALIDAR ESCROW
    // =====================================================

    const escrowData =
      await escrow.getEscrow(
        escrowId
      );

    console.log(escrowData);

    // Ajusta el índice si cambia
    // normalmente state queda al final

    expect(
      escrowData[10]
    ).to.equal(2n);

  });

});