const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Credential Issuance", function () {
  let registry, admin, issuer, other, credentialHash;

  beforeEach(async function () {
    [admin, issuer, other] = await ethers.getSigners();

    const Registry = await ethers.getContractFactory("CredentialRegistry");
    registry = await Registry.deploy();
    await registry.waitForDeployment();

    await registry.addIssuer(issuer.address);

    credentialHash = ethers.id("Test Credential");
  });

  it("allows an authorised issuer to issue a credential", async function () {
    await expect(
      registry.connect(issuer).issueCredential(credentialHash)
    ).to.not.be.reverted;
  });

  it("emits CredentialIssued with correct details", async function () {
    const tx = await registry.connect(issuer).issueCredential(credentialHash);
    const receipt = await tx.wait();
    const block = await ethers.provider.getBlock(receipt.blockNumber);

    await expect(tx)
      .to.emit(registry, "CredentialIssued")
      .withArgs(credentialHash, issuer.address, block.timestamp);
  });

  it("rejects an unauthorised issuer", async function () {
    await expect(
      registry.connect(other).issueCredential(credentialHash)
    ).to.be.revertedWithCustomError(registry, "NotAuthorisedIssuer");
  });

  it("rejects an empty credential hash", async function () {
    await expect(
      registry.connect(issuer).issueCredential(ethers.ZeroHash)
    ).to.be.revertedWithCustomError(registry, "InvalidCredentialHash");
  });

  it("rejects duplicate credentials", async function () {
    await registry.connect(issuer).issueCredential(credentialHash);

    await expect(
      registry.connect(issuer).issueCredential(credentialHash)
    ).to.be.revertedWithCustomError(registry, "CredentialAlreadyIssued");
  });

  it("rejects a removed issuer", async function () {
    await registry.removeIssuer(issuer.address);

    await expect(
      registry.connect(issuer).issueCredential(credentialHash)
    ).to.be.revertedWithCustomError(registry, "NotAuthorisedIssuer");
  });
});