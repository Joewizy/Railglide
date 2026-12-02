import { NextResponse } from "next/server";
import {
  PAYCREST_TOKENS_FALLBACK,
  onlyStablecoins,
  type PaycrestTokenMap,
  type TokenSupport,
} from "@/rails/tokenSupport";

/**
 * GET /api/tokens — which stablecoins Paycrest supports on each chain.
 * Fetched live, kept for an hour, and falls back to the table in
 * rails/tokenSupport.ts if the request fails (errors, 429s, timeouts).
 */

const ONE_HOUR = 60 * 60 * 1000;
let cached: { data: TokenSupport; at: number } | null = null;

async function fetchPaycrest(): Promise<PaycrestTokenMap> {
  const res = await fetch("https://api.paycrest.io/v1/tokens", {
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Paycrest tokens ${res.status}`);
  const body = (await res.json()) as {
    data?: { symbol: string; network: string }[];
  };
  const map: Record<string, string[]> = {};
  for (const t of body.data ?? []) (map[t.network] ??= []).push(t.symbol);
  const result: PaycrestTokenMap = {};
  for (const [network, symbols] of Object.entries(map))
    result[network] = onlyStablecoins(symbols);
  if (!Object.keys(result).length) throw new Error("Paycrest tokens empty");
  return result;
}

export async function GET() {
  if (cached && Date.now() - cached.at < ONE_HOUR) {
    return NextResponse.json(cached.data);
  }

  const paycrest = await fetchPaycrest().catch((err) => {
    console.error(`[tokens] ${String(err)} — using fallback`);
    return PAYCREST_TOKENS_FALLBACK;
  });

  const data: TokenSupport = { paycrest };
  cached = { data, at: Date.now() };
  return NextResponse.json(data);
}
