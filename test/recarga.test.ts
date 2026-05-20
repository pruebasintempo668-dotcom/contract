import { expect } from "chai";
import { network } from "hardhat";

describe("COPToken Recharge", function () {

  let ethers: any;

  let deployer: any;
  let buyer: any;

  let token: any;

  beforeEach(async function () {

    ({ ethers } = await network.getOrCreate());

    [
      deployer,
      buyer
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

  });

  // =====================================================
  // RECARGA TOKENS
  // =====================================================

  it("Debe recargar tokens al buyer", async function () {

    const monto =
      "100000000";

    const decimals =
      await token.decimals();

    const dec =
      Number(decimals);

    // =====================================================
    // BALANCE INICIAL
    // =====================================================

    const initialBalance =
      await token.balanceOf(
        buyer.address
      );

    console.log(
      "BALANCE INICIAL:",
      ethers.formatUnits(
        initialBalance,
        dec
      )
    );

    // =====================================================
    // MINT
    // =====================================================

    const mintAmount =
      ethers.parseUnits(
        monto,
        dec
      );

    const tx =
      await token.mint(
        buyer.address,
        mintAmount
      );

    await tx.wait();

    // =====================================================
    // BALANCE FINAL
    // =====================================================

    const finalBalance =
      await token.balanceOf(
        buyer.address
      );

    console.log(
      "BALANCE FINAL:",
      ethers.formatUnits(
        finalBalance,
        dec
      )
    );

    // =====================================================
    // VALIDACION
    // =====================================================

    expect(finalBalance)
      .to.equal(mintAmount);

  });

});