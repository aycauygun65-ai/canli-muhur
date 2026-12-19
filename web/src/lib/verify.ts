import { createPublicClient, fallback, http, type Abi } from "viem";
import canliMuhurAbiJson from "../abi/CanliMuhur.json";
import deployments from "../deployments.json";
import { monadTestnet } from "./chain";
import { blockCode } from "./code";

export type Expected = { number: bigint; code: string };

type RawSeal = {
  startBlock: bigint;
  endBlock: bigint;
  sealedAt: bigint;
  sealer: `0x${string}`;
  startHash: `0x${string}`;
};

const canliMuhurAbi = canliMuhurAbiJson as Abi;
const contractAddress = deployments.CanliMuhur.address as `0x${string}`;

// Monad Testnet public HTTP RPC'leri JSON-RPC batch başına en fazla 100 isteğe izin verir.
// WebSocket yerine HTTP batch kullanılarak [startBlock..endBlock] aralığı tek (<=100 blok)
// veya en fazla iki (101..151 blok) JSON-RPC HTTP batch çağrısında çekilir.
const verifyClient = createPublicClient({
  chain: monadTestnet,
  transport: fallback(
    monadTestnet.rpcUrls.default.http.map((url) =>
      http(url, {
        batch: {
          batchSize: 100,
          wait: 16,
        },
        retryCount: 1,
        retryDelay: 250,
      }),
    ),
  ),
});

export async function verifySeal(videoHash: `0x${string}`): Promise<null | {
  startBlock: bigint;
  endBlock: bigint;
  startHash: `0x${string}`;
  sealer: `0x${string}`;
  expected: Expected[];
}> {
  const seal = (await verifyClient.readContract({
    address: contractAddress,
    abi: canliMuhurAbi,
    functionName: "getSeal",
    args: [videoHash],
  })) as RawSeal;

  const startBlock = BigInt(seal.startBlock);
  const endBlock = BigInt(seal.endBlock);

  if (endBlock === 0n || endBlock < startBlock) {
    return null;
  }

  const totalBlocks = Number(endBlock - startBlock + 1n);
  const blockNumbers = Array.from(
    { length: totalBlocks },
    (_, i) => startBlock + BigInt(i),
  );

  const blocks = await Promise.all(
    blockNumbers.map((blockNumber) =>
      verifyClient.getBlock({
        blockNumber,
        includeTransactions: false,
      }),
    ),
  );

  const expected: Expected[] = blocks.map((block, index) => {
    const number = blockNumbers[index];
    if (!block.hash) {
      throw new Error(`Blok hash alınamadı: #${number.toString()}`);
    }
    return {
      number,
      code: blockCode(block.hash),
    };
  });

  return {
    startBlock,
    endBlock,
    startHash: seal.startHash,
    sealer: seal.sealer,
    expected,
  };
}
