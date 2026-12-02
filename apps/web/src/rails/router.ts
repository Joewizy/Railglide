/**
 * Rail router — picks which rail handles a given transfer.
 *
 * Pure decision logic, no I/O. Given a normalised transfer request it
 * returns the best rail plus the runners-up, so the API layer and the
 * UI share one source of truth for routing.
 *
 * The three rails:
 *   cctp     — Circle's native USDC burn/mint. Cheapest for USDC↔USDC.
 *   relay    — everything else crypto↔crypto (other tokens, Solana, swaps).
 *   paycrest — cash in and out (bank / mobile money).
 */

import { isCctpSupported } from "./cctp";
import { isPaycrestFiat, paycrestNetworkSlug } from "./paycrest";
import type { ChainId, TokenSymbol } from "@/config/network";

export type RailName = "cctp" | "relay" | "paycrest";

export type RouteAction = "bridge" | "swap" | "offramp" | "onramp";

/** A normalised transfer the router reasons about. */
export interface RouteRequest {
  action: RouteAction;
  fromChain: ChainId;
  fromToken: TokenSymbol;
  /** Decimal amount string. */
  amount: string;
  /** Required for bridge/swap; absent for offramp. */
  toChain?: ChainId;
  /** Defaults to fromToken when omitted. */
  toToken?: TokenSymbol;
  /** ISO fiat code — required for offramp. */
  fiatCurrency?: string;
}

export interface RailDecision {
  rail: RailName;
  /** Human-readable why-this-rail. */
  reason: string;
  /** Other rails that could also serve this route, best-first. */
  alternatives: RailName[];
}

/** Thrown when no rail can serve the request. */
export class NoRailError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NoRailError";
  }
}

/**
 * Picks the rail for a transfer. Throws NoRailError when nothing fits.
 *
 * Crypto→crypto: CCTP for USDC→USDC across CCTP chains, Relay for the rest.
 */
export function selectRail(req: RouteRequest): RailDecision {
  // --- 1. cash out -> Paycrest -------------------------------------------
  if (req.action === "offramp") {
    const fiat = req.fiatCurrency;
    if (!fiat || !isPaycrestFiat(fiat)) {
      throw new NoRailError(
        `No off-ramp rail for fiat "${fiat ?? "(none)"}" — ` +
          `we support a fixed set of payout currencies.`
      );
    }
    return {
      rail: "paycrest",
      reason: `Fiat off-ramp to ${fiat.toUpperCase()}.`,
      alternatives: [],
    };
  }

  // --- 2. cash in -> Paycrest --------------------------------------------
  if (req.action === "onramp") {
    if (!req.toChain || !paycrestNetworkSlug(req.toChain)) {
      throw new NoRailError(
        "Buying with cash is available only on supported destination chains."
      );
    }
    return {
      rail: "paycrest",
      reason: "Fiat on-ramp to a Paycrest-supported chain.",
      alternatives: [],
    };
  }

  // --- 3. crypto -> crypto (bridge / swap) -------------------------------
  const { fromChain, toChain, fromToken } = req;
  const toToken = req.toToken ?? req.fromToken;

  if (!toChain) {
    throw new NoRailError(
      `A destination chain is required for a ${req.action}.`
    );
  }

  // 3a. Same-chain swap — CCTP is cross-chain only.
  if (fromChain === toChain) {
    return {
      rail: "relay",
      reason: "Same-chain swap — handled by Relay.",
      alternatives: [],
    };
  }

  // 3b. USDC -> USDC across CCTP chains — native burn/mint, cheapest.
  const cctpFits =
    fromToken === "USDC" &&
    toToken === "USDC" &&
    isCctpSupported(fromChain) &&
    isCctpSupported(toChain);

  if (cctpFits) {
    return {
      rail: "cctp",
      reason:
        "USDC→USDC across CCTP-supported chains — Circle's native " +
        "burn/mint avoids bridge-liquidity fees.",
      alternatives: ["relay"],
    };
  }

  // 3c. Everything else — Relay has the widest coverage.
  return {
    rail: "relay",
    reason: "Relay covers this route.",
    alternatives: [],
  };
}
