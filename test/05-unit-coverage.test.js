const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

// enum Status { NotIssued, Active, Revoked }
const Status = { NotIssued: 0n, Active: 1n, Revoked: 2n };

const HASH = ethers.id("degree-001"); // hash only, no personal data

describe("CredentialRegistry", function () {
  async function deployFixture() {
    const [admin, uniA, uniB, outsider] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("CredentialRegistry");
    const registry = await Factory.deploy();
    return { registry, admin, uniA, uniB, outsider };
  }

  async function issuerFixture() {
    const ctx = await deployFixture();
    await ctx.registry.addIssuer(ctx.uniA.address);
    await ctx.registry.addIssuer(ctx.uniB.address);
    return ctx;
  }

  async function issuedFixture() {
    const ctx = await issuerFixture();
    await ctx.registry.connect(ctx.uniA).issueCredential(HASH);
    return ctx;
  }

  describe("Deployment and issuer management", function () {
    it("TC01 sets the deployer as admin", async function () {
      const { registry, admin } = await loadFixture(deployFixture);
      expect(await registry.admin()).to.equal(admin.address);
    });

    it("TC02 lets the admin add an issuer and emits IssuerAdded", async function () {
      const { registry, admin, uniA } = await loadFixture(deployFixture);
      await expect(registry.addIssuer(uniA.address))
        .to.emit(registry, "IssuerAdded").withArgs(uniA.address, admin.address);
      expect(await registry.isAuthorisedIssuer(uniA.address)).to.equal(true);
    });

    it("TC03 rejects addIssuer from a non-admin", async function () {
      const { registry, uniA, outsider } = await loadFixture(deployFixture);
      await expect(registry.connect(outsider).addIssuer(uniA.address))
        .to.be.revertedWithCustomError(registry, "NotAdmin");
    });

    it("TC04 rejects the zero address", async function () {
      const { registry } = await loadFixture(deployFixture);
      await expect(registry.addIssuer(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(registry, "ZeroAddress");
    });

    it("TC05 rejects a duplicate issuer", async function () {
      const { registry, uniA } = await loadFixture(issuerFixture);
      await expect(registry.addIssuer(uniA.address))
        .to.be.revertedWithCustomError(registry, "IssuerAlreadyAuthorised")
        .withArgs(uniA.address);
    });

    it("TC06 lets the admin remove an issuer and emits IssuerRemoved", async function () {
      const { registry, admin, uniA } = await loadFixture(issuerFixture);
      await expect(registry.removeIssuer(uniA.address))
        .to.emit(registry, "IssuerRemoved").withArgs(uniA.address, admin.address);
      expect(await registry.isAuthorisedIssuer(uniA.address)).to.equal(false);
    });

    it("TC07 rejects invalid or unauthorised issuer removal", async function () {
      const { registry, uniA, outsider } = await loadFixture(issuerFixture);
      await expect(registry.connect(outsider).removeIssuer(uniA.address))
        .to.be.revertedWithCustomError(registry, "NotAdmin");
      await expect(registry.removeIssuer(outsider.address))
        .to.be.revertedWithCustomError(registry, "IssuerNotAuthorised");
    });
  });

  describe("Issuance", function () {
    it("TC08 issues a credential and emits CredentialIssued", async function () {
      const { registry, uniA } = await loadFixture(issuerFixture);
      await expect(registry.connect(uniA).issueCredential(HASH))
        .to.emit(registry, "CredentialIssued")
        .withArgs(HASH, uniA.address, anyValue);
    });

    it("TC09 stores issuer, timestamp and Active status", async function () {
      const { registry, uniA } = await loadFixture(issuerFixture);
      await registry.connect(uniA).issueCredential(HASH);
      const now = await time.latest();
      const c = await registry.getCredential(HASH);
      expect(c.issuer).to.equal(uniA.address);
      expect(c.issuedAt).to.equal(now);
      expect(c.status).to.equal(Status.Active);
    });

    it("TC10 rejects issuance by a non-issuer, including the admin", async function () {
      const { registry, admin, outsider } = await loadFixture(issuerFixture);
      for (const caller of [admin, outsider]) {
        await expect(registry.connect(caller).issueCredential(HASH))
          .to.be.revertedWithCustomError(registry, "NotAuthorisedIssuer");
      }
    });

    it("TC11 rejects an empty hash", async function () {
      const { registry, uniA } = await loadFixture(issuerFixture);
      await expect(registry.connect(uniA).issueCredential(ethers.ZeroHash))
        .to.be.revertedWithCustomError(registry, "InvalidCredentialHash");
    });

    it("TC12 rejects a duplicate hash, even from another university", async function () {
      const { registry, uniB } = await loadFixture(issuedFixture);
      await expect(registry.connect(uniB).issueCredential(HASH))
        .to.be.revertedWithCustomError(registry, "CredentialAlreadyIssued");
    });
  });

  describe("Verification and revocation", function () {
    it("TC13 lets anyone verify an active credential", async function () {
      const { registry, outsider } = await loadFixture(issuedFixture);
      expect(await registry.connect(outsider).verifyCredential(HASH)).to.equal(true);
    });

    it("TC14 reports an unknown hash as invalid and not found", async function () {
      const { registry } = await loadFixture(deployFixture);
      expect(await registry.verifyCredential(HASH)).to.equal(false);
      await expect(registry.getCredential(HASH))
        .to.be.revertedWithCustomError(registry, "CredentialNotFound")
        .withArgs(HASH);
    });

    it("TC15 lets the issuing university revoke", async function () {
      const { registry, uniA } = await loadFixture(issuedFixture);
      await expect(registry.connect(uniA).revokeCredential(HASH))
        .to.emit(registry, "CredentialRevoked")
        .withArgs(HASH, uniA.address, anyValue);
      expect(await registry.verifyCredential(HASH)).to.equal(false);
      expect((await registry.getCredential(HASH)).status).to.equal(Status.Revoked);
    });

    it("TC16 rejects revocation by another university", async function () {
      const { registry, uniB } = await loadFixture(issuedFixture);
      await expect(registry.connect(uniB).revokeCredential(HASH))
        .to.be.revertedWithCustomError(registry, "NotCredentialIssuer");
    });

    it("TC17 rejects revoking a non-existent credential", async function () {
      const { registry, uniA } = await loadFixture(issuerFixture);
      await expect(registry.connect(uniA).revokeCredential(HASH))
        .to.be.revertedWithCustomError(registry, "CredentialNotFound");
    });

    it("TC18 rejects double revocation and re-issuance", async function () {
      const { registry, uniA } = await loadFixture(issuedFixture);
      await registry.connect(uniA).revokeCredential(HASH);
      await expect(registry.connect(uniA).revokeCredential(HASH))
        .to.be.revertedWithCustomError(registry, "CredentialAlreadyRevoked");
      await expect(registry.connect(uniA).issueCredential(HASH))
        .to.be.revertedWithCustomError(registry, "CredentialAlreadyIssued");
    });

    it("TC19 keeps old credentials valid but blocks a removed issuer", async function () {
      const { registry, uniA } = await loadFixture(issuedFixture);
      await registry.removeIssuer(uniA.address);
      expect(await registry.verifyCredential(HASH)).to.equal(true);
      await expect(registry.connect(uniA).revokeCredential(HASH))
        .to.be.revertedWithCustomError(registry, "NotAuthorisedIssuer");
    });
  });

  describe("Extra edge cases", function () {
    it("TC20 emits RegistryCreated on deployment", async function () {
      const { registry, admin } = await loadFixture(deployFixture);
      await expect(registry.deploymentTransaction())
        .to.emit(registry, "RegistryCreated").withArgs(admin.address);
    });

    it("TC21 rejects revocation by the admin or an outsider", async function () {
      const { registry, admin, outsider } = await loadFixture(issuedFixture);
      for (const caller of [admin, outsider]) {
        await expect(registry.connect(caller).revokeCredential(HASH))
          .to.be.revertedWithCustomError(registry, "NotAuthorisedIssuer");
      }
    });

    it("TC22 revoking one credential does not affect another", async function () {
      const { registry, uniA } = await loadFixture(issuedFixture);
      const other = ethers.id("degree-002");
      await registry.connect(uniA).issueCredential(other);
      await registry.connect(uniA).revokeCredential(HASH);
      expect(await registry.verifyCredential(other)).to.equal(true);
    });
  });
});
