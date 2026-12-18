// scripts/interact.js
// Sends live write transactions to the deployed CredentialRegistry
// (the project requires at least three on Sepolia).
// Usage: npx hardhat run scripts/interact.js --network sepolia
//
// The deployer is the admin, so it first registers itself as an issuer
// (a course demo shortcut), then issues two credentials and revokes one.
// Only hashes are sent on-chain: no personal data.

const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

function loadAddress(networkName) {
  if (process.env.CONTRACT_ADDRESS) return process.env.CONTRACT_ADDRESS;
  const file = path.join(__dirname, "..", "deployments", `${networkName}.json`);
  if (!fs.existsSync(file)) {
    throw new Error("No address found. Run deploy.js first or set CONTRACT_ADDRESS.");
  }
  return JSON.parse(fs.readFileSync(file, "utf8")).address;
}

async function main() {
  const { ethers, network } = hre;
  const [signer] = await ethers.getSigners();
  const address = loadAddress(network.name);
  const registry = await ethers.getContractAt("CredentialRegistry", address, signer);
  const base =
    network.name === "sepolia" ? "https://sepolia.etherscan.io/tx/" : "(local) tx ";
  const log = [];

  async function send(label, txPromise) {
    const tx = await txPromise;
    const receipt = await tx.wait();
    console.log(`${label}\n  hash : ${tx.hash}\n  block: ${receipt.blockNumber}  gas: ${receipt.gasUsed}\n  ${base}${tx.hash}\n`);
    log.push({ label, hash: tx.hash, block: receipt.blockNumber, gasUsed: receipt.gasUsed.toString() });
  }

  console.log(`Contract: ${address}\nSigner  : ${signer.address}\n`);

  // Unique hashes per run so the script can be re-run without "already issued" reverts.
  const run = Date.now();
  const hashA = ethers.id(`CYB433-demo-degree-A-${run}`);
  const hashB = ethers.id(`CYB433-demo-degree-B-${run}`);

  // 1) addIssuer (skipped if already authorised)
  if (!(await registry.isAuthorisedIssuer(signer.address))) {
    await send("1. addIssuer(deployer)", registry.addIssuer(signer.address));
  } else {
    console.log("Deployer is already an authorised issuer, skipping addIssuer.\n");
  }

  // 2) issueCredential A, 3) issueCredential B, 4) revokeCredential B
  await send("2. issueCredential(hashA)", registry.issueCredential(hashA));
  await send("3. issueCredential(hashB)", registry.issueCredential(hashB));
  await send("4. revokeCredential(hashB)", registry.revokeCredential(hashB));

  // Read-only checks (free, not transactions)
  console.log("verifyCredential(hashA) ->", await registry.verifyCredential(hashA), "(expected true)");
  console.log("verifyCredential(hashB) ->", await registry.verifyCredential(hashB), "(expected false, revoked)");

  const dir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, `${network.name}-transactions.json`),
    JSON.stringify({ contract: address, transactions: log }, null, 2) + "\n"
  );
  console.log(`\nSaved deployments/${network.name}-transactions.json`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
