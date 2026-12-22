import type { LinkOptions } from "@meshconnect/web-link-sdk";
import { checkout } from "./checkout.ts";
import { ethereumId } from "./link.ts";

export type Result = "submitted" | "closed" | "unknown";

export function paymentCallbacks(id: string, amount: number, finish: (result: Result) => void) {
  let active = true;
  function settle(result: Result) {
    if (!active) return;
    active = false;
    finish(result);
  }
  const options: LinkOptions = {
    onTransferFinished(payment) {
      const matches = payment?.status === "success" &&
        (!payment.clientTransactionId || payment.clientTransactionId === id) &&
        payment.symbol === checkout.asset && payment.networkId === ethereumId &&
        payment.toAddress?.toLowerCase() === checkout.destination.toLowerCase() &&
        payment.amount === amount;
      settle(matches ? "submitted" : "unknown");
    },
    onExit(error) { settle(error ? "unknown" : "closed"); },
  };
  return { options, dispose() { active = false; } };
}
