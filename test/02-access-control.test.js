const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Access Control & Issuer Management", function () {
  let registry, admin, issuer, other;

  beforeEach(async function () {
    [admin, issuer, other] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("CredentialRegistry");
    registry = await Registry.deploy();
    await registry.waitForDeployment();
  });

  it("sets deployer as admin", async function () {
    expect(await registry.admin()).to.equal(admin.address);
  });

  it("admin can add an issuer and emits event", async function () {
    await expect(registry.addIssuer(issuer.address))
      .to.emit(registry, "IssuerAdded")
      .withArgs(issuer.address, admin.address);
    expect(await registry.isAuthorisedIssuer(issuer.address)).to.equal(true);
  });

  it("rejects non-admin adding an issuer", async function () {
    await expect(registry.connect(other).addIssuer(issuer.address))
      .to.be.revertedWithCustomError(registry, "NotAdmin");
  });

  it("rejects zero address", async function () {
    await expect(registry.addIssuer(ethers.ZeroAddress))
      .to.be.revertedWithCustomError(registry, "ZeroAddress");
  });

  it("rejects duplicate issuer", async function () {
    await registry.addIssuer(issuer.address);
    await expect(registry.addIssuer(issuer.address))
      .to.be.revertedWithCustomError(registry, "IssuerAlreadyAuthorised");
  });

  it("admin can remove an issuer and emits event", async function () {
    await registry.addIssuer(issuer.address);
    await expect(registry.removeIssuer(issuer.address))
      .to.emit(registry, "IssuerRemoved")
      .withArgs(issuer.address, admin.address);
    expect(await registry.isAuthorisedIssuer(issuer.address)).to.equal(false);
  });

  it("rejects removing an unauthorised issuer", async function () {
    await expect(registry.removeIssuer(other.address))
      .to.be.revertedWithCustomError(registry, "IssuerNotAuthorised");
  });

  it("rejects non-admin removing an issuer", async function () {
    await registry.addIssuer(issuer.address);
    await expect(registry.connect(other).removeIssuer(issuer.address))
      .to.be.revertedWithCustomError(registry, "NotAdmin");
  });
});
