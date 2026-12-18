# CYB433-CredentialRegistry

Academic Credentials Registry: an Ethereum smart contract that enables authorised universities to issue and revoke academic credentials and allows anyone to verify them. Each credential is identified by its hash and associated with the issuer's address, issuance timestamp and current status. Student names, IDs and grades remain off-chain.

Course: CYB433 – Blockchain Technologies, Taibah University (Department of Cybersecurity), Group 12.



## Team members



| # | Name | Student ID | Part |
|---|------|-----------|------|
| 1 | Remas Abdulaziz Al-Sheheri | 4451644 | Project setup & data model |
| 2 | Joud Ahmed Al-ghadhiyyah| 4450029 | Access control & issuer management |
| 3 | Raghad Abduljalil Hadi | 4350633 | Credential issuance |
| 4 | Safa Mohammed Al-harbi | 4451805 | Verification & revocation |
| 5 | Layan Abdulqader sadiq | 4454686 | Unit testing & coverage |
| 6 | Leen Ahmed Al-oufi | 4451074 | Security audit & fixes |
| 7 | Dhai Nasser Al-harbi | 4450974 | Gas measurement & optimisation |
| 8 | Layan Abdulrahman Aljohani | 4454553 | Deployment & verification |



## Deployment (Sepolia testnet)

|Item|Value|
|-|-|
|Contract address|0x1aC909F39616187B05f19c6b4cA43223DAa492Eb|
|Etherscan (verified)|https://sepolia.etherscan.io/address/0x1aC909F39616187B05f19c6b4cA43223DAa492Eb#code|
|Deployment tx|0x8293a4e27bdd7727b6b4b93b13d849ba<br />ab4ed45df8d2a7b4c90e2cb0c1c60837|

Live write transactions: see `deployments/sepolia-transactions.json` (addIssuer, issueCredential x2, revokeCredential).

## Contract overview

* **Roles:** Admin (adds/removes universities), Issuer (authorised university: issues and revokes its own credentials), Public (anyone can verify).
* **Credential states:** `NotIssued` → `Active` → `Revoked` (final).
* **Privacy:** Credential hashes and associated metadata are stored on-chain, while student names, IDs and grades remain off-chain.

## Repository layout

```
contracts/CredentialRegistry.sol
test/                      Mocha/Chai tests (51 passing)
scripts/deploy.js          deploy to the selected network
scripts/interact.js        live write transactions (Sepolia)
deployments/               deployed address and transaction hashes (no secrets)
audit/slither-initial.txt  Slither before fixes
audit/slither-final.txt    Slither after fixes
gas/gas-before.txt         gas report before optimisation
gas/gas-after.txt          gas report after optimisation
hardhat.config.js  package.json  .env.example  .gitignore
```

## How to run

```bash
git clone https://github.com/remas-alshehri/CYB433-CredentialRegistry.git
cd CYB433-CredentialRegistry
npm install
npm test                        # unit tests
npm run coverage                # coverage report
REPORT_GAS=true npx hardhat test   # gas report (PowerShell: $env:REPORT_GAS="true"; npx hardhat test)
slither .                       # static analysis (pip install slither-analyzer)
```

### Deploy to Sepolia

1. Copy `.env.example` to `.env` and fill in the values (never commit `.env`):

```
SEPOLIA_RPC_URL=<your Sepolia RPC URL>
PRIVATE_KEY=<private key of a NEW course-only test wallet, 0x-prefixed>
ETHERSCAN_API_KEY=<your Etherscan API key>
```

2. Fund the wallet with Sepolia test ETH from a faucet.
3. Deploy: `npx hardhat run scripts/deploy.js --network sepolia`
4. Verify: `npx hardhat verify --network sepolia <CONTRACT_ADDRESS>` (the constructor takes no arguments)
5. Send live transactions: `npx hardhat run scripts/interact.js --network sepolia`

## Security notes

* RPC URL, private key and Etherscan key are loaded only from `.env`, which is listed in `.gitignore`.
* Use testnet ETH only. Never share private keys.

