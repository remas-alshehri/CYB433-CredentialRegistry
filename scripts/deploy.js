// scripts/deploy.js
// Deploys CredentialRegistry to the network chosen with --network.
// Usage: npx hardhat run scripts/deploy.js --network sepolia
// Secrets (RPC URL, private key) are read from .env by hardhat.config.js.

const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

const SEPOLIA_CHAIN_ID = 11155111n;

async function main() {
  const { ethers, network } = hre;

  const signers = await ethers.getSigners();
  if (signers.length === 0) {
    throw new Error(
      "No deployer account found. Set SEPOLIA_RPC_URL and PRIVATE_KEY in your .env file."
    );
  }
  const deployer = signers[0];

  const chain = await ethers.provider.getNetwork();
  console.log(`Network   : ${network.name} (chainId ${chain.chainId})`);
  console.log(`Deployer  : ${deployer.address}`);

  if (network.name === "sepolia" && chain.chainId !== SEPOLIA_CHAIN_ID) {
    throw new Error(`Expected Sepolia (11155111) but connected to chainId ${chain.chainId}.`);
  }

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Balance   : ${ethers.formatEther(balance)} ETH`);
  if (balance === 0n) {
    throw new Error("Deployer has 0 ETH. Fund the wallet from a Sepolia faucet first.");
  }

  const Factory = await ethers.getContractFactory("CredentialRegistry");
  const registry = await Factory.deploy();
  const deployTx = registry.deploymentTransaction();
  console.log(`Deploy tx : ${deployTx.hash}`);

  await registry.waitForDeployment();
  const address = await registry.getAddress();
  const receipt = await deployTx.wait();

  console.log(`\nCredentialRegistry deployed to: ${address}`);
  console.log(`Block     : ${receipt.blockNumber}`);
  console.log(`Gas used  : ${receipt.gasUsed.toString()}`);

  // Save address + tx hash (public information, no secrets) for interact.js and the README.
  const out = {
    network: network.name,
    chainId: Number(chain.chainId),
    contract: "CredentialRegistry",
    address,
    admin: deployer.address,
    deployTxHash: deployTx.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed.toString(),
    deployedAt: new Date().toISOString(),
  };
  const dir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${network.name}.json`), JSON.stringify(out, null, 2) + "\n");
  console.log(`Saved deployments/${network.name}.json`);

  if (network.name === "sepolia") {
    console.log(`\nEtherscan : https://sepolia.etherscan.io/address/${address}`);
    console.log("Wait about 1 minute for Etherscan to index the contract, then verify with:");
    console.log(`  npx hardhat verify --network sepolia ${address}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
