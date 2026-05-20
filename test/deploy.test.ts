import { expect } from "chai";
import { network } from "hardhat";

describe("Vehicle Escrow Flow", function () {

  let ethers: any;

  let deployer: any;
  let buyer: any;
  let seller: any;

  let token: any;
  let nft: any;
  let escrow: any;

  beforeEach(async function () {

    ({ ethers } = await network.getOrCreate());

    [
      deployer,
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

      // SAFE MOCK TEMPORAL
      deployer.address
    );

    await escrow.waitForDeployment();

    // =====================================================
    // AUTORIZAR ESCROW EN NFT
    // =====================================================

    await nft.setEscrowContract(
      await escrow.getAddress()
    );

  });

  // =====================================================
  // TESTS
  // =====================================================

  it("Debe desplegar contratos", async function () {

    expect(
      await token.getAddress()
    ).to.not.equal(
      ethers.ZeroAddress
    );

    expect(
      await nft.getAddress()
    ).to.not.equal(
      ethers.ZeroAddress
    );

    expect(
      await escrow.getAddress()
    ).to.not.equal(
      ethers.ZeroAddress
    );

  });

  it("Debe guardar correctamente el escrow en el NFT", async function () {

    const escrowAddress =
      await nft.escrowContract();

    expect(escrowAddress).to.equal(
      await escrow.getAddress()
    );

  });

  it("Debe mintear tokens al buyer", async function () {

    const decimals =
      await token.decimals();

    const amount =
      ethers.parseUnits(
        "10000",
        Number(decimals)
      );

    await token.mint(
      buyer.address,
      amount
    );

    const balance =
      await token.balanceOf(
        buyer.address
      );

    expect(balance)
      .to.equal(amount);

  });

  it("Debe aprobar tokens para el escrow", async function () {

    const decimals =
      await token.decimals();

    const mintAmount =
      ethers.parseUnits(
        "10000",
        Number(decimals)
      );

    await token.mint(
      buyer.address,
      mintAmount
    );

    const approveAmount =
      ethers.parseUnits(
        "5000",
        Number(decimals)
      );

    await token
      .connect(buyer)
      .approve(
        await escrow.getAddress(),
        approveAmount
      );

    const allowance =
      await token.allowance(
        buyer.address,
        await escrow.getAddress()
      );

    expect(allowance)
      .to.equal(approveAmount);

  });

});