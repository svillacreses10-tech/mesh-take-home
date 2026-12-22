"use client";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { IntegrationAccessToken } from "@meshconnect/web-link-sdk";
import type { Decision, Pair } from "@/lib/bag";
import { paymentCallbacks, type Result } from "@/lib/submission";

type Props = {
  account: RefObject<IntegrationAccessToken | undefined>;
  items: Pair[];
  decision: Decision;
  reconnect: () => void;
  children: ReactNode;
};

export default function SandboxPayment({account, items, decision, reconnect, children}: Props) {
  const [state, setState] = useState<Result | "ready" | "loading" | "open" | "error" | "short">("ready");
  const [reference, setReference] = useState("");
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);

  async function review() {
    const token = account.current;
    if (cleanup.current || !decision.eligible || !token) return;
    const controller = new AbortController();
    let dispose: (() => void) | undefined;
    cleanup.current = () => {
      cleanup.current = null;
      controller.abort();
      dispose?.();
    };
    setState("loading");
    setReference("");
    try {
      const {createLink} = await import("@meshconnect/web-link-sdk");
      const response = await fetch("/api/mesh/link", {
        method: "POST",
        headers: {"Content-Type":"application/json", "X-Stride-Sandbox":"1"},
        body: JSON.stringify({
          purpose: "payment", items, accessToken: token.accessToken,
          type: String(token.brokerType).toLowerCase() === "sandboxcoinbase" ? "sandboxCoinbase" : "coinbase",
        }),
        signal: controller.signal,
        cache: "no-store",
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || data.mode !== "sandbox" || !data.transactionId || !data.linkToken) {
        cleanup.current?.();
        setState(data.error === "insufficient_usdc" ? "short" : "error");
        return;
      }
      setReference(data.transactionId);
      const session = paymentCallbacks(data.transactionId, decision.amount, result => {
        if (result !== "closed") account.current = undefined;
        cleanup.current?.();
        setState(result);
      });
      const link = createLink({...session.options, accessTokens:[token]});
      dispose = () => { session.dispose(); link.closeLink(); };
      setState("open");
      link.openLink(data.linkToken);
    } catch {
      if (controller.signal.aborted) return;
      cleanup.current?.();
      setState("error");
    }
  }

  if (state === "submitted" || state === "unknown") return (
    <div className={state === "submitted" ? "method" : "method shortfall"} role="status">
      <b>{state === "submitted" ? "Sandbox payment submitted" : "Payment status unknown"}</b>
      <div>{state === "submitted" ? "Mesh reported submission. Settlement is unverified." :
        "Check the transfer in Mesh before trying again."}</div>
      <div style={{overflowWrap:"anywhere"}}>Reference · {reference}</div>
    </div>
  );
  if (state === "loading" || state === "open") return <p role="status">
    {state === "loading" ? "Rechecking your balance…" : "Select Coinbase if prompted, then review the test payment and fees in Mesh Link."}
  </p>;
  return <>
    {state === "short" ? <p role="alert">Your balance changed. Reconnect to check available USDC.</p> : children}
    {state === "error" && <p role="alert">Couldn’t open payment review. Reconnect and try again.</p>}
    {state === "closed" && <p role="status">Mesh closed without a submission result. If you authorized a transfer, check Mesh before retrying.</p>}
    {decision.eligible && state !== "short" && state !== "error" &&
      <button className="cta" onClick={review}>Review {decision.amount} USDC in Mesh <span>↗</span></button>}
    <button className="back" onClick={reconnect}>Change sandbox account</button>
  </>;
}
