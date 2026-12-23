"use client";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { IntegrationAccessToken } from "@meshconnect/web-link-sdk";
import type { Decision, Pair } from "@/lib/bag";
import {observe,sdkNames,type Metrics} from "@/lib/observations";
import Settlement from "./Settlement";
import { paymentCallbacks, type Result } from "@/lib/submission";

type Props = {
  metrics:Metrics;
  account: RefObject<IntegrationAccessToken | undefined>;
  items: Pair[];
  decision: Decision;
  reconnect: () => void;
  onConfirmed: (reference:string) => void;
  children: ReactNode;
};

export default function SandboxPayment({metrics,account, items, decision, reconnect, onConfirmed, children}: Props) {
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
      const started=performance.now();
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
      const measured={...metrics,sdk:[...(metrics.sdk??[])],payment:Math.round(performance.now()-started)};
      setReference(data.transactionId);
      const session = paymentCallbacks(data.transactionId, decision.amount, result => {
        observe(data.transactionId,measured,result);
        if (result !== "closed") account.current = undefined;
        cleanup.current?.();
        setState(result);
      });
      const link = createLink({...session.options, accessTokens:[token],onEvent:({type})=>{if(sdkNames.some(n=>n===type)&&measured.sdk.length<32)measured.sdk.push(type)}});
      dispose = () => { session.dispose(); link.closeLink(); };
      setState("open");
      link.openLink(data.linkToken);
    } catch {
      if (controller.signal.aborted) return;
      cleanup.current?.();
      setState("error");
    }
  }

  if (state === "submitted" || state === "unknown") return <Settlement reference={reference} onConfirmed={onConfirmed}/>;
  if (state === "loading" || state === "open") return <p role="status">
    {state === "loading" ? "Rechecking your balance…" : "Review the test payment and fees in Mesh Link."}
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
