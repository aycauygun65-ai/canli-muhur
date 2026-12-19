import {
  createPublicClient,
  defineChain,
  fallback,
  http,
  webSocket,
  type Chain,
  type PublicClient,
} from "viem";

const DEFAULT_HTTP_RPC = "https://testnet-rpc.monad.xyz";
const FALLBACK_HTTP_RPC = "https://rpc-testnet.monadinfra.com";
const DEFAULT_WS_RPC = "wss://testnet-rpc.monad.xyz";
const FALLBACK_WS_RPC = "wss://rpc-testnet.monadinfra.com";

const rpcHttpUrl =
  (import.meta.env?.VITE_MONAD_RPC_URL as string | undefined) || DEFAULT_HTTP_RPC;
const rpcWsUrl =
  (import.meta.env?.VITE_MONAD_WS_URL as string | undefined) || DEFAULT_WS_RPC;

export const monadTestnet: Chain = defineChain({
  id: 10143,
  name: "Monad Testnet",
  nativeCurrency: {
    name: "Monad",
    symbol: "MON",
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: [rpcHttpUrl, FALLBACK_HTTP_RPC],
      webSocket: [rpcWsUrl, FALLBACK_WS_RPC],
    },
  },
  blockExplorers: {
    default: {
      name: "MonadVision",
      url: "https://testnet.monadvision.com",
    },
  },
  testnet: true,
});

export const publicClient: PublicClient = createPublicClient({
  chain: monadTestnet,
  pollingInterval: 500,
  transport: fallback([
    webSocket(rpcWsUrl, {
      reconnect: {
        attempts: 5,
        delay: 1_000,
      },
    }),
    webSocket(FALLBACK_WS_RPC, {
      reconnect: {
        attempts: 5,
        delay: 1_000,
      },
    }),
    http(rpcHttpUrl, {
      batch: {
        batchSize: 160,
        wait: 16,
      },
    }),
    http(FALLBACK_HTTP_RPC, {
      batch: {
        batchSize: 160,
        wait: 16,
      },
    }),
  ]),
});
