// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {CanliMuhur} from "../src/CanliMuhur.sol";
import {DeployScript} from "../script/Deploy.s.sol";
import {Vm} from "./Vm.sol";

/// @notice Helper probed on Monad Testnet fork to confirm EVM `blockhash` works over the last 256 blocks.
contract BlockhashProbe {
    function getHash(uint256 n) external view returns (bytes32) {
        return blockhash(n);
    }
}

contract CanliMuhurTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    CanliMuhur private muhur;

    event Sealed(
        bytes32 indexed videoHash,
        uint256 startBlock,
        uint256 endBlock,
        bytes32 startHash,
        address sealer
    );

    function setUp() public {
        if (block.number < 1_000) {
            vm.roll(1_000);
            vm.warp(1_797_660_000);
        }
        muhur = new CanliMuhur();
    }

    function test_MaxWindowConstantIs150() public view {
        require(muhur.MAX_WINDOW() == 150, "MAX_WINDOW != 150");
    }

    function test_GetSealUnsealedReturnsZeroEndBlock() public view {
        CanliMuhur.Seal memory s = muhur.getSeal(keccak256("unsealed"));
        require(s.startBlock == 0, "startBlock != 0");
        require(s.endBlock == 0, "endBlock != 0");
        require(s.sealedAt == 0, "sealedAt != 0");
        require(s.sealer == address(0), "sealer != 0");
        require(s.startHash == bytes32(0), "startHash != 0");
    }

    function test_SealSuccessStoresAllFields() public {
        bytes32 vh = keccak256("video-1");
        uint256 start = block.number - 12;
        bytes32 expectedHash = blockhash(start);
        require(expectedHash != bytes32(0), "expected nonzero blockhash");

        address sponsor = address(0xBEEF);
        vm.prank(sponsor);
        muhur.seal(vh, start);

        CanliMuhur.Seal memory s = muhur.getSeal(vh);
        require(s.startBlock == uint64(start), "wrong startBlock");
        require(s.endBlock == uint64(block.number), "wrong endBlock");
        require(s.sealedAt == uint64(block.timestamp), "wrong sealedAt");
        require(s.sealer == sponsor, "wrong sealer");
        require(s.startHash == expectedHash, "wrong startHash");
    }

    function test_SealEmitsSealedEventWithExactFields() public {
        bytes32 vh = keccak256("video-event");
        uint256 start = block.number - 5;
        bytes32 expectedHash = blockhash(start);
        address sponsor = address(0xCAFE);

        vm.expectEmit(true, false, false, true, address(muhur));
        emit Sealed(vh, start, block.number, expectedHash, sponsor);

        vm.prank(sponsor);
        muhur.seal(vh, start);
    }

    function test_RevertWhen_EmptyHash() public {
        vm.expectRevert(CanliMuhur.EmptyHash.selector);
        muhur.seal(bytes32(0), block.number - 1);
    }

    function test_RevertWhen_AlreadySealedSameSender() public {
        bytes32 vh = keccak256("duplicate-1");
        muhur.seal(vh, block.number - 3);

        vm.roll(block.number + 2);
        vm.expectRevert(CanliMuhur.AlreadySealed.selector);
        muhur.seal(vh, block.number - 1);
    }

    function test_RevertWhen_AlreadySealedDifferentSender() public {
        bytes32 vh = keccak256("duplicate-2");
        vm.prank(address(0x1111));
        muhur.seal(vh, block.number - 3);

        vm.prank(address(0x2222));
        vm.expectRevert(CanliMuhur.AlreadySealed.selector);
        muhur.seal(vh, block.number - 2);
    }

    function test_WindowBoundary_1BlockAgoPasses() public {
        bytes32 vh = keccak256("boundary-1");
        uint256 start = block.number - 1;
        muhur.seal(vh, start);

        CanliMuhur.Seal memory s = muhur.getSeal(vh);
        require(s.startBlock == uint64(start), "1-block window failed");
        require(s.endBlock == uint64(block.number), "endBlock mismatch");
    }

    function test_WindowBoundary_150BlocksAgoPasses() public {
        bytes32 vh = keccak256("boundary-150");
        uint256 start = block.number - 150;
        muhur.seal(vh, start);

        CanliMuhur.Seal memory s = muhur.getSeal(vh);
        require(s.startBlock == uint64(start), "150-block window failed");
        require(s.endBlock - s.startBlock == 150, "delta != 150");
        require(s.startHash == blockhash(start) && s.startHash != bytes32(0), "startHash invalid");
    }

    function test_RevertWhen_WindowExpired_151BlocksAgo() public {
        bytes32 vh = keccak256("boundary-151");
        uint256 start = block.number - 151;

        vm.expectRevert(CanliMuhur.WindowExpired.selector);
        muhur.seal(vh, start);
    }

    function test_RevertWhen_WindowExpired_256BlocksAgo() public {
        bytes32 vh = keccak256("boundary-256");
        uint256 start = block.number - 256;

        vm.expectRevert(CanliMuhur.WindowExpired.selector);
        muhur.seal(vh, start);
    }

    function test_RevertWhen_StartBlockEqualsCurrentBlock() public {
        bytes32 vh = keccak256("same-block");
        vm.expectRevert(CanliMuhur.WindowExpired.selector);
        muhur.seal(vh, block.number);
    }

    function test_RevertWhen_StartBlockInFuture() public {
        bytes32 vh = keccak256("future-block");
        vm.expectRevert(CanliMuhur.WindowExpired.selector);
        muhur.seal(vh, block.number + 1);
    }

    function test_RevertWhen_StartBlockMaxUint256() public {
        bytes32 vh = keccak256("max-uint");
        vm.expectRevert(CanliMuhur.WindowExpired.selector);
        muhur.seal(vh, type(uint256).max);
    }

    function test_RevertWhen_StartBlockZeroAtHighHeight() public {
        bytes32 vh = keccak256("zero-start");
        vm.expectRevert(CanliMuhur.WindowExpired.selector);
        muhur.seal(vh, 0);
    }

    function test_MultipleDistinctHashesIndependent() public {
        bytes32 vh1 = keccak256("multi-1");
        bytes32 vh2 = keccak256("multi-2");

        vm.prank(address(0xA1));
        muhur.seal(vh1, block.number - 10);

        vm.roll(block.number + 5);
        vm.prank(address(0xB2));
        muhur.seal(vh2, block.number - 20);

        CanliMuhur.Seal memory s1 = muhur.getSeal(vh1);
        CanliMuhur.Seal memory s2 = muhur.getSeal(vh2);

        require(s1.sealer == address(0xA1) && s2.sealer == address(0xB2), "sealers mixed");
        require(s1.endBlock != s2.endBlock, "endBlocks should differ");
    }

    function test_BlockhashLast256WindowSemantics() public {
        BlockhashProbe probe = new BlockhashProbe();
        uint256 current = block.number;
        require(probe.getHash(current - 1) != bytes32(0), "N-1 blockhash zero");
        require(probe.getHash(current - 150) != bytes32(0), "N-150 blockhash zero");
        require(probe.getHash(current - 256) != bytes32(0), "N-256 blockhash zero");
        require(probe.getHash(current) == bytes32(0), "current blockhash must be zero");
        require(probe.getHash(current - 257) == bytes32(0), "N-257 blockhash must be zero");

        bytes32 vh = keccak256("blockhash-window-check");
        muhur.seal(vh, current - 150);
        CanliMuhur.Seal memory s = muhur.getSeal(vh);
        require(s.startHash == probe.getHash(current - 150) && s.startHash != bytes32(0), "seal startHash mismatch");
    }

    function test_NoAdminFunctionsExist() public {
        bytes4[6] memory forbidden = [
            bytes4(keccak256("owner()")),
            bytes4(keccak256("admin()")),
            bytes4(keccak256("pause()")),
            bytes4(keccak256("transferOwnership(address)")),
            bytes4(keccak256("setMaxWindow(uint256)")),
            bytes4(keccak256("deleteSeal(bytes32)"))
        ];
        for (uint256 i = 0; i < forbidden.length; i++) {
            (bool ok,) = address(muhur).call(abi.encodeWithSelector(forbidden[i]));
            require(!ok, "forbidden admin selector succeeded");
        }
    }

    function test_DeployScriptDeploysWorkingContract() public {
        DeployScript deployer = new DeployScript();
        (CanliMuhur deployed, uint256 deployBlock) = deployer.run();
        require(address(deployed) != address(0), "deployed address zero");
        require(deployBlock == block.number, "deployBlock mismatch");
        require(deployed.MAX_WINDOW() == 150, "deployed MAX_WINDOW mismatch");
    }

    function testFuzz_ValidWindowPasses(bytes32 videoHash, uint8 deltaRaw, address caller) public {
        if (videoHash == bytes32(0)) {
            videoHash = bytes32(uint256(1));
        }
        uint256 delta = (uint256(deltaRaw) % 150) + 1; // [1..150]
        uint256 start = block.number - delta;

        vm.prank(caller);
        muhur.seal(videoHash, start);

        CanliMuhur.Seal memory s = muhur.getSeal(videoHash);
        require(s.startBlock == uint64(start), "fuzz startBlock mismatch");
        require(s.endBlock == uint64(block.number), "fuzz endBlock mismatch");
        require(s.sealer == caller, "fuzz sealer mismatch");
        require(s.startHash == blockhash(start) && s.startHash != bytes32(0), "fuzz startHash mismatch");
    }

    function testFuzz_InvalidWindowReverts(bytes32 videoHash, uint256 startBlock) public {
        if (videoHash == bytes32(0)) {
            videoHash = bytes32(uint256(1));
        }
        if (startBlock < block.number && block.number - startBlock <= 150) {
            return; // covered by testFuzz_ValidWindowPasses
        }

        vm.expectRevert(CanliMuhur.WindowExpired.selector);
        muhur.seal(videoHash, startBlock);
    }
}
