// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
contract CredentialRegistry {
    enum CredentialStatus {
        NotIssued,
        Active,
        Revoked
    }

    struct Credential {
        address issuer;
        uint64 issuedAt;
        CredentialStatus status;
    }

    address public immutable admin;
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
    function issueCredential(bytes32 credentialHash) external onlyIssuer {
        if (credentialHash == bytes32(0)) revert InvalidCredentialHash();

        if (credentials[credentialHash].status != CredentialStatus.NotIssued) revert CredentialAlreadyIssued(credentialHash);

        credentials[credentialHash] = Credential({
            issuer: msg.sender,
            issuedAt: uint64(block.timestamp),
            status: CredentialStatus.Active
        });

        emit CredentialIssued(credentialHash, msg.sender, block.timestamp);
    }



    // ===== Access Control: Errors =====
    error NotAdmin();
    error InvalidCredentialHash();
    error CredentialAlreadyIssued(bytes32 credentialHash);
    error NotAuthorisedIssuer();
    error ZeroAddress();
    error IssuerAlreadyAuthorised(address issuer);
    error IssuerNotAuthorised(address issuer);

    // ===== Access Control: Events =====
    event IssuerAdded(address indexed issuer, address indexed addedBy);
    event IssuerRemoved(address indexed issuer, address indexed removedBy);

    // ===== Access Control: Modifiers =====
    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    modifier onlyIssuer() {
        if (!authorisedIssuers[msg.sender]) revert NotAuthorisedIssuer();
        _;
    }

    // ===== Issuer Management =====
    function addIssuer(address issuerAddress) external onlyAdmin {
        if (issuerAddress == address(0)) revert ZeroAddress();
        if (authorisedIssuers[issuerAddress]) revert IssuerAlreadyAuthorised(issuerAddress);

        authorisedIssuers[issuerAddress] = true;
        emit IssuerAdded(issuerAddress, msg.sender);
    }

    function removeIssuer(address issuerAddress) external onlyAdmin {
        if (!authorisedIssuers[issuerAddress]) revert IssuerNotAuthorised(issuerAddress);

        authorisedIssuers[issuerAddress] = false;
        emit IssuerRemoved(issuerAddress, msg.sender);
    }

    function isAuthorisedIssuer(address issuerAddress) public view returns (bool) {
        return authorisedIssuers[issuerAddress];
    }

// ===== Verification & Revocation: Errors =====
error CredentialNotFound(bytes32 credentialHash);
error CredentialAlreadyRevoked(bytes32 credentialHash);
error NotCredentialIssuer(bytes32 credentialHash, address caller);

// ===== Verification & Revocation: Events =====
event CredentialRevoked(
    bytes32 indexed credentialHash,
    address indexed revokedBy,
    uint256 revokedAt
);

// ===== Verification (public) =====
function verifyCredential(bytes32 credentialHash) external view returns (bool) {
    CredentialStatus status = credentials[credentialHash].status;
 return status > CredentialStatus.NotIssued && status < CredentialStatus.Revoked;
}

// ===== Revocation (issuer only) =====
function revokeCredential(bytes32 credentialHash) external onlyIssuer {
    Credential storage cred = credentials[credentialHash];

    if (cred.status == CredentialStatus.NotIssued)
        revert CredentialNotFound(credentialHash);
    if (cred.status == CredentialStatus.Revoked)
        revert CredentialAlreadyRevoked(credentialHash);
    if (cred.issuer != msg.sender)
        revert NotCredentialIssuer(credentialHash, msg.sender);

    cred.status = CredentialStatus.Revoked;
    emit CredentialRevoked(credentialHash, msg.sender, block.timestamp);
}

// ===== Read details =====
function getCredential(bytes32 credentialHash) external view
returns (address issuer, uint256 issuedAt, CredentialStatus status) {
    Credential storage cred = credentials[credentialHash];
    if (cred.status == CredentialStatus.NotIssued)
        revert CredentialNotFound(credentialHash);
return (cred.issuer, cred.issuedAt, cred.status);
    }
}

