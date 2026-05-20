import { expect } from "chai";
import { network } from "hardhat";

describe("Vehicle Escrow Complete Flow", function () {
  let ethers: any;

  let deployer: any;
  let buyer: any;
  let seller: any;

  let token: any;
  let nft: any;
  let escrow: any;

  let escrowId: any;

  beforeEach(async function () {
    ({ ethers } = await network.getOrCreate());

    [deployer, buyer, seller] = await ethers.getSigners();

    // =====================================================
    // DEPLOY TOKEN
    // =====================================================

    const TokenFactory = await ethers.getContractFactory("COPToken");

    token = await TokenFactory.deploy();

    await token.waitForDeployment();

    // =====================================================
    // DEPLOY NFT
    // =====================================================

    const NFTFactory = await ethers.getContractFactory("VehicleNFT");

    nft = await NFTFactory.deploy();

    await nft.waitForDeployment();

    // =====================================================
    // DEPLOY ESCROW
    // =====================================================

    const EscrowFactory = await ethers.getContractFactory("VehicleEscrow");

    escrow = await EscrowFactory.deploy(
      await token.getAddress(),
      await nft.getAddress(),

      // SAFE MOCK
      deployer.address,
    );

    await escrow.waitForDeployment();

    // =====================================================
    // AUTORIZAR ESCROW EN NFT
    // =====================================================

    await nft.setEscrowContract(await escrow.getAddress());

    // =====================================================
    // MINT TOKENS
    // =====================================================

    const decimals = await token.decimals();

    const dec = Number(decimals);

    const mintAmount = ethers.parseUnits("10000", dec);

    await token.mint(buyer.address, mintAmount);
  });

  // =====================================================
  // DEPLOY
  // =====================================================

  it("Debe desplegar contratos", async function () {
    expect(await token.getAddress()).to.not.equal(ethers.ZeroAddress);

    expect(await nft.getAddress()).to.not.equal(ethers.ZeroAddress);

    expect(await escrow.getAddress()).to.not.equal(ethers.ZeroAddress);
  });

  // =====================================================
  // CREAR ESCROW
  // =====================================================

  it("Debe crear un escrow", async function () {
    const decimals = await token.decimals();

    const dec = Number(decimals);

    const price = ethers.parseUnits("1000", dec);

    const tx = await escrow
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

    const receipt = await tx.wait();

    const event = receipt.logs.find(
      (log: any) => log.fragment?.name === "EscrowCreated",
    ) as any;

    escrowId = event.args.id;

    expect(escrowId).to.equal(0n);
  });

  // =====================================================
  // DEPOSITAR FONDOS
  // =====================================================

  it("Debe depositar fondos", async function () {
    const decimals = await token.decimals();

    const dec = Number(decimals);

    const price = ethers.parseUnits("1000", dec);

    // CREATE ESCROW

    const tx = await escrow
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

    const receipt = await tx.wait();

    const event = receipt.logs.find(
      (log: any) => log.fragment?.name === "EscrowCreated",
    ) as any;

    escrowId = event.args.id;

    // APPROVE

    await token.connect(buyer).approve(await escrow.getAddress(), price);

    // DEPOSIT

    await escrow.connect(buyer).depositFunds(escrowId);

    // VALIDAR

    const escrowData = await escrow.getEscrow(escrowId);

    console.log(escrowData);

    // fundsDeposited
    // AJUSTA EL INDICE SI CAMBIA

    expect(escrowData[8]).to.equal(1n);
  });

  // =====================================================
  // LIBERAR FONDOS
  // =====================================================

  it("Debe liberar fondos al seller", async function () {
    const decimals = await token.decimals();

    const dec = Number(decimals);

    const price = ethers.parseUnits("1000", dec);

    // CREATE ESCROW

    const tx = await escrow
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

    const receipt = await tx.wait();

    const event = receipt.logs.find(
      (log: any) => log.fragment?.name === "EscrowCreated",
    ) as any;

    escrowId = event.args.id;

    // APPROVE

    await token.connect(buyer).approve(await escrow.getAddress(), price);

    // DEPOSIT

    await escrow.connect(buyer).depositFunds(escrowId);

    // CONFIRM DELIVERY

    await escrow.connect(buyer).confirmDelivery(escrowId);

    // BALANCE INICIAL

    const initialBalance = await token.balanceOf(seller.address);

    // RELEASE FUNDS

    await escrow.connect(buyer).releaseFunds(escrowId);

    // BALANCE FINAL

    const finalBalance = await token.balanceOf(seller.address);

    expect(finalBalance).to.be.greaterThan(initialBalance);
  });

  // =====================================================
  // NFT
  // =====================================================

  it("Debe mintear NFT al liberar fondos", async function () {
    const decimals = await token.decimals();

    const dec = Number(decimals);

    const price = ethers.parseUnits("1000", dec);

    // CREATE ESCROW

    const tx = await escrow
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

    const receipt = await tx.wait();

    const event = receipt.logs.find(
      (log: any) => log.fragment?.name === "EscrowCreated",
    ) as any;

    escrowId = event.args.id;

    // APPROVE

    await token.connect(buyer).approve(await escrow.getAddress(), price);

    // DEPOSIT

    await escrow.connect(buyer).depositFunds(escrowId);

    // CONFIRM DELIVERY

    await escrow.connect(buyer).confirmDelivery(escrowId);

    // RELEASE

    await escrow.connect(buyer).releaseFunds(escrowId);

    // NFT ID

    const tokenId = await nft.nextTokenId();

    // OWNER NFT

    const owner = await nft.ownerOf(tokenId);

    expect(owner).to.equal(buyer.address);
  });
});
