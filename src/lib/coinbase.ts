import type { IntegrationAccessToken, LinkOptions } from "@meshconnect/web-link-sdk";

export type Outcome = "connected" | "cancelled" | "wrong-provider" | "error";

export type Account = { type: "coinbase" | "sandboxCoinbase"; accessToken: string };
export function connectionCallbacks(finish: (result: Outcome, account?: Account, integration?: IntegrationAccessToken) => void) {
  let active = true;
  function settle(result: Outcome, account?: Account, integration?: IntegrationAccessToken) {
    if (!active) return;
    active = false;
    finish(result, account, integration);
  }
  const options: LinkOptions = {
    onIntegrationConnected(payload) {
      const auth = payload?.accessToken;
      if (!auth) return settle("error");
      const type = String(auth.brokerType).toLowerCase();
      if (type !== "coinbase" && type !== "sandboxcoinbase") return settle("wrong-provider");
      const token = auth.accountTokens?.[0]?.accessToken;
      if (typeof token !== "string" || !token.trim()) return settle("error");
      settle("connected", { type: type === "coinbase" ? "coinbase" : "sandboxCoinbase", accessToken: token }, {
        accountId: auth.accountTokens[0].account?.accountId ?? "",
        accountName: auth.accountTokens[0].account?.accountName ?? "Coinbase",
        brokerType: auth.brokerType,
        brokerName: auth.brokerName ?? "Coinbase",
        accessToken: token,
      });
    },
    onExit(error) {
      settle(error ? "error" : "cancelled");
    },
  };
  return { options, dispose() { active = false; } };
}
