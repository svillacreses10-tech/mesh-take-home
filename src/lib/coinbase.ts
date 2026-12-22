import type { LinkOptions } from "@meshconnect/web-link-sdk";

export type Outcome = "connected" | "cancelled" | "wrong-provider" | "error";

export type Account = { type: "coinbase" | "sandboxCoinbase"; accessToken: string };
export function connectionCallbacks(finish: (result: Outcome, account?: Account) => void) {
  let active = true;
  function settle(result: Outcome, account?: Account) {
    if (!active) return;
    active = false;
    finish(result, account);
  }
  const options: LinkOptions = {
    onIntegrationConnected(payload) {
      const auth = payload?.accessToken;
      if (!auth) return settle("error");
      const type = String(auth.brokerType).toLowerCase();
      if (type !== "coinbase" && type !== "sandboxcoinbase") return settle("wrong-provider");
      const token = auth.accountTokens?.[0]?.accessToken;
      if (typeof token !== "string" || !token.trim()) return settle("error");
      settle("connected", { type: type === "coinbase" ? "coinbase" : "sandboxCoinbase", accessToken: token });
    },
    onExit(error) {
      settle(error ? "error" : "cancelled");
    },
  };
  return { options, dispose() { active = false; } };
}
