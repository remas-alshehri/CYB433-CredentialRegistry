// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
contract CredentialRegistry {
    enum CredentialStatus {NotIssued, Active, Revoked}

    struct Credential {
        address issuer;
        uint256 issuedAt;
        CredentialStatus status;
    }

    address public admin;
    mapping(address => bool) internal authorisedIssuers;
    mapping(bytes32 => Credential) internal credentials; 

    event RegistryCreated(address indexed admin);

    constructor(){
    admin = msg.sender;
    emit RegistryCreated(msg.sender);
}

}