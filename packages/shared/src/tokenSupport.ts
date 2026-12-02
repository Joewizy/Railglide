/**
 * Which stablecoins each provider supports on each chain.
 *
 * /api/tokens fetches this live from Paycrest (/v1/tokens). The table below is
 * the fallback when Paycrest errors or rate-limits — copied from that same
 * endpoint on 2026-10-27.
 *
 * This only says WHICH tokens are supported. The token contract addresses we
 * send to stay in network.ts and are never fetched. Used by web and mobile.
 */

export type Stablecoin = "USDC" | "USDT";

/** Paycrest network slug → tokens, e.g. { base: ["USDC", "USDT"] }. */
export type PaycrestTokenMap = Record<string, Stablecoin[]>;

export type TokenSupport = {
  paycrest: PaycrestTokenMap;
};

export const PAYCREST_TOKENS_FALLBACK: PaycrestTokenMap = {
  ethereum: ["USDC", "USDT"],
  base: ["USDC", "USDT"],
  "arbitrum-one": ["USDC", "USDT"],
  polygon: ["USDC", "USDT"],
  "bnb-smart-chain": ["USDC", "USDT"],
  celo: ["USDC", "USDT"],
  starknet: ["USDC", "USDT"],
  solana: ["USDC", "USDT"],
  tron: ["USDT"],
};

export const TOKEN_SUPPORT_FALLBACK: TokenSupport = {
  paycrest: PAYCREST_TOKENS_FALLBACK,
};

/** Keep only USDC / USDT from a provider's symbol list. */
export function onlyStablecoins(symbols: string[]): Stablecoin[] {
  return [...new Set(symbols)].filter(
    (s): s is Stablecoin => s === "USDC" || s === "USDT"
  );
}
