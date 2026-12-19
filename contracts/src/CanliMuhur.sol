// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title CanliMuhur
/// @notice Seals a video SHA-256 hash against a recent Monad block window (<= 150 blocks).
/// @dev Frozen interface: docs/INTERFACE.md & docs/SPEC.md. No admin or upgrade functions.
contract CanliMuhur {
    struct Seal {
        uint64 startBlock;
        uint64 endBlock;
        uint64 sealedAt;
        address sealer;
        bytes32 startHash;
    }

    error EmptyHash();
    error AlreadySealed();
    error WindowExpired();

    event Sealed(
        bytes32 indexed videoHash,
        uint256 startBlock,
        uint256 endBlock,
        bytes32 startHash,
        address sealer
    );

    uint256 public constant MAX_WINDOW = 150;

    mapping(bytes32 => Seal) private _seals;

    function seal(bytes32 videoHash, uint256 startBlock) external {
        if (videoHash == bytes32(0)) revert EmptyHash();
        if (_seals[videoHash].endBlock != 0) revert AlreadySealed();
        if (startBlock >= block.number || block.number - startBlock > MAX_WINDOW) {
            revert WindowExpired();
        }

        bytes32 bh = blockhash(startBlock);
        if (bh == bytes32(0)) revert WindowExpired();

        _seals[videoHash] = Seal({
            startBlock: uint64(startBlock),
            endBlock: uint64(block.number),
            sealedAt: uint64(block.timestamp),
            sealer: msg.sender,
            startHash: bh
        });

        emit Sealed(videoHash, startBlock, block.number, bh, msg.sender);
    }

    function getSeal(bytes32 videoHash) external view returns (Seal memory) {
        return _seals[videoHash];
    }
}
