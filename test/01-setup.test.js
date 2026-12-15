const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Setup", function () {
  let registry, deployer;

  beforeEach(async function () {
    [deployer] = await ethers.getSigners();
    registry = await ethers.deployContract("CredentialRegistry");
  }
);

   it("sets the deployer as admin", async function () {
    expect(await registry.admin()).to.equal(deployer.address);
  }
);

    it("emits RegistryCreated on deployment", async function () {
    await expect(registry.deploymentTransaction())
      .to.emit(registry, "RegistryCreated")
      .withArgs(deployer.address);
  }
);

}
);