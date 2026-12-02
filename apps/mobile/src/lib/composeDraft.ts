// On-device draft persistence for the guided flows — the mobile counterpart to
// the web's sessionStorage compose drafts. Saves what the user has typed so
// leaving a flow (or the app being killed) doesn't wipe a half-filled form; the
// draft is cleared once the order is created.
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ComposeFlow = "buy" | "cashout";

/** Raw compose-form inputs for the Paycrest Buy / Sell flows. */
export type ComposeDraft = {
  amount?: string;
  currency?: string;
  token?: string;
  /** Buy: the receive chain. Sell: the source chain. A ChainId. */
  chain?: string;
};

const composeKey = (flow: ComposeFlow) => `railglide:compose:${flow}`;

async function loadJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function saveJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable — the draft just won't persist.
  }
}

async function remove(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export const loadComposeDraft = (flow: ComposeFlow) =>
  loadJson<ComposeDraft>(composeKey(flow));
export const saveComposeDraft = (flow: ComposeFlow, draft: ComposeDraft) =>
  saveJson(composeKey(flow), draft);
export const clearComposeDraft = (flow: ComposeFlow) => remove(composeKey(flow));
