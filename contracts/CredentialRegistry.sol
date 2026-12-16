// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
contract CredentialRegistry {
    enum CredentialStatus {
        NotIssued,
        Active,
        Revoked
    }

    struct Credential {
        address issuer;
        uint256 issuedAt;
        CredentialStatus status;
    }

    address public admin;
    mapping(address => bool) internal authorisedIssuers;
    mapping(bytes32 => Credential) internal credentials;

    event RegistryCreated(address indexed admin);
    event CredentialIssued(
        bytes32 indexed credentialHash,
        address indexed issuer,
        uint256 issuedAt
    );

    constructor() {
        admin = msg.sender;
        emit RegistryCreated(msg.sender);
    }
    function issueCredential(bytes32 credentialHash) external {
        require(authorisedIssuers[msg.sender], "Unauthorised issuer");

        require(credentialHash != bytes32(0), "Invalid credential hash");

        require(
            credentials[credentialHash].status == CredentialStatus.NotIssued,
            "Credential already issued"
        );

        credentials[credentialHash] = Credential({
            issuer: msg.sender,
            issuedAt: block.timestamp,
            status: CredentialStatus.Active
        });

        emit CredentialIssued(credentialHash, msg.sender, block.timestamp);
    }
}
