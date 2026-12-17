const { expect } = require("chai");
const { ethers } = require("hardhat");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("Credential Verification & Revocation", function () {
  let registry, admin, issuer, issuer2, other, credentialHash, missingHash;

  beforeEach(async function () {
    [admin, issuer, issuer2, other] = await ethers.getSigners();

    const Registry = await ethers.getContractFactory("CredentialRegistry");
    registry = await Registry.deploy();
    await registry.waitForDeployment();

    await registry.addIssuer(issuer.address);
    await registry.addIssuer(issuer2.address);

    credentialHash = ethers.id("Test Credential");
    missingHash = ethers.id("Missing Credential");

    await registry.connect(issuer).issueCredential(credentialHash);
  });

  // ===== verifyCredential =====
  it("verifies an active credential", async function () {
    expect(await registry.verifyCredential(credentialHash)).to.equal(true);
  });

  it("allows anyone to verify a credential", async function () {
    expect(
      await registry.connect(other).verifyCredential(credentialHash)
    ).to.equal(true);
  });

  it("rejects a revoked credential", async function () {
    await registry.connect(issuer).revokeCredential(credentialHash);
    expect(await registry.verifyCredential(credentialHash)).to.equal(false);
  });

  it("rejects a credential that was never issued", async function () {
    expect(await registry.verifyCredential(missingHash)).to.equal(false);
  });

  // ===== revokeCredential =====
  it("allows the issuing authority to revoke and updates the status", async function () {
    await registry.connect(issuer).revokeCredential(credentialHash);
    const cred = await registry.getCredential(credentialHash);
    expect(cred.status).to.equal(2n); // 2 = Revoked
  });

  it("emits CredentialRevoked with correct details", async function () {
    await expect(registry.connect(issuer).revokeCredential(credentialHash))
      .to.emit(registry, "CredentialRevoked")
      .withArgs(credentialHash, issuer.address, anyValue);
  });

  it("rejects revoking a credential that does not exist", async function () {
    await expect(registry.connect(issuer).revokeCredential(missingHash))
      .to.be.revertedWithCustomError(registry, "CredentialNotFound")
      .withArgs(missingHash);
  });

  it("rejects revoking a credential twice", async function () {
    await registry.connect(issuer).revokeCredential(credentialHash);
    await expect(registry.connect(issuer).revokeCredential(credentialHash))
      .to.be.revertedWithCustomError(registry, "CredentialAlreadyRevoked")
      .withArgs(credentialHash);
  });

  it("rejects another issuer revoking a credential it did not issue", async function () {
    await expect(registry.connect(issuer2).revokeCredential(credentialHash))
      .to.be.revertedWithCustomError(registry, "NotCredentialIssuer")
      .withArgs(credentialHash, issuer2.address);
  });

  it("rejects an unauthorised account revoking", async function () {
    await expect(registry.connect(other).revokeCredential(credentialHash))
      .to.be.revertedWithCustomError(registry, "NotAuthorisedIssuer");
  });

  it("does not allow re-issuing a revoked credential", async function () {
    await registry.connect(issuer).revokeCredential(credentialHash);
    await expect(registry.connect(issuer).issueCredential(credentialHash))
      .to.be.revertedWithCustomError(registry, "CredentialAlreadyIssued");
  });

  // ===== getCredential =====
  it("returns issuer, issue time and status", async function () {
    const cred = await registry.getCredential(credentialHash);
    expect(cred.issuer).to.equal(issuer.address);
    expect(cred.issuedAt).to.be.gt(0n);
    expect(cred.status).to.equal(1n); // 1 = Active
  });

  it("rejects reading a credential that does not exist", async function () {
    await expect(registry.getCredential(missingHash))
      .to.be.revertedWithCustomError(registry, "CredentialNotFound")
      .withArgs(missingHash);
  });
});
