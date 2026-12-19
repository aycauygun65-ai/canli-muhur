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
const MONADINFRA_HTTP_RPC = "https://rpc-testnet.monadinfra.com";
const DRPC_HTTP_RPC = "https://monad-testnet.drpc.org";

const DEFAULT_WS_RPC = "wss://testnet-rpc.monad.xyz";
const MONADINFRA_WS_RPC = "wss://rpc-testnet.monadinfra.com";
const DRPC_WS_RPC = "wss://monad-testnet.drpc.org";

const customHttp = (import.meta.env?.VITE_MONAD_RPC_URL as string | undefined)?.trim();
const customWs = (import.meta.env?.VITE_MONAD_WS_URL as string | undefined)?.trim();

function uniqueUrls(urls: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const url of urls) {
    if (url && !seen.has(url)) {
      seen.add(url);
      result.push(url);
    }
  }
  return result;
}

const httpUrls = uniqueUrls([
  customHttp,
  DRPC_HTTP_RPC,
  MONADINFRA_HTTP_RPC,
  DEFAULT_HTTP_RPC,
]);

const wsUrls = uniqueUrls([
  customWs,
  DRPC_WS_RPC,
  MONADINFRA_WS_RPC,
  DEFAULT_WS_RPC,
]);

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
      http: httpUrls,
      webSocket: wsUrls,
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
    ...wsUrls.map((url) =>
      webSocket(url, {
        reconnect: {
          attempts: 5,
          delay: 1_000,
        },
      }),
    ),
    ...httpUrls.map((url) =>
      http(url, {
        batch: {
          batchSize: 100,
          wait: 16,
        },
        retryCount: 1,
        retryDelay: 150,
      }),
    ),
  ]),
});
