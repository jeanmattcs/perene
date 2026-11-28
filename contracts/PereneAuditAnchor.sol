// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

/// @notice Testnet-only commitment registry. No assets, personal information or external calls.
/// @dev The deployment pipeline must independently enforce the test network allowlist.
contract PereneAuditAnchor {
    address public immutable publisher;
    mapping(bytes32 => bool) public anchored;
    event Anchored(bytes32 indexed commitment);
    error Unauthorized();
    error InvalidCommitment();
    error InvalidPublisher();
    error WrongNetwork();

    constructor(address allowedPublisher) {
        // Sepolia candidate: keep disabled outside this explicitly chosen testnet.
        if (block.chainid != 11155111) revert WrongNetwork();
        if (allowedPublisher == address(0)) revert InvalidPublisher();
        publisher = allowedPublisher;
    }

    function publish(bytes32 commitment) external returns (bool inserted) {
        if (msg.sender != publisher) revert Unauthorized();
        if (commitment == bytes32(0)) revert InvalidCommitment();
        if (anchored[commitment]) return false;
        anchored[commitment] = true;
        emit Anchored(commitment);
        return true;
    }
}
