// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {CanliMuhur} from "../src/CanliMuhur.sol";
import {Vm} from "../test/Vm.sol";

contract DeployScript {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external returns (CanliMuhur deployed, uint256 deployBlock) {
        uint256 deployerKey = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (deployerKey == 0) {
            deployerKey = vm.envOr("SPONSOR_PRIVATE_KEY", uint256(0));
        }

        if (deployerKey != 0) {
            vm.startBroadcast(deployerKey);
        } else {
            vm.startBroadcast();
        }

        deployed = new CanliMuhur();
        deployBlock = block.number;

        vm.stopBroadcast();

        if (vm.envOr("WRITE_DEPLOYMENTS", false)) {
            string memory json = string.concat(
                '{\n  "chainId": ',
                vm.toString(block.chainid),
                ',\n  "CanliMuhur": {\n    "address": "',
                vm.toString(address(deployed)),
                '",\n    "deployBlock": ',
                vm.toString(deployBlock),
                "\n  }\n}\n"
            );
            vm.writeFile("../web/src/deployments.json", json);
        }
    }
}
