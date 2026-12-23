"use client";

import { useEffect, useRef, useState } from "react";
import type { IntegrationAccessToken } from "@meshconnect/web-link-sdk";
import {observe,sdkNames,type Metrics} from "@/lib/observations";
import SandboxPayment from "./SandboxPayment";
import type { Decision, Pair } from "@/lib/bag";
import { connectionCallbacks, type Account, type Outcome } from "@/lib/coinbase";

const messages = {
  idle: "Use a Mesh test account only. Check your USDC balance without submitting a payment.",
  opening: "Opening Mesh Link…",
  waiting: "Select Coinbase in Mesh Link and sign in with a sandbox account.",
  connected: "Balance checked.",
  checking: "Retrieving your Coinbase portfolio…",
  unavailable: "Couldn’t retrieve your balance. Reconnect to try again.",
  cancelled: "Connection cancelled. Your bag is unchanged.",
  "wrong-provider": "This checkout supports Coinbase. Reopen Link and select Coinbase.",
  error: "Couldn’t connect to Coinbase. Check your sandbox setup and try again.",
};

type Portfolio = { positions: { symbol: string; amount: number }[]; decision: Decision };
const format = (value: number, digits = 6) => value.toLocaleString("en-US", {
  minimumFractionDigits: 2, maximumFractionDigits: digits,
});

function Balance({ positions, decision }: Portfolio) {
  const { available, amount, eligible, shortfall } = decision;
  return <>
    <div className="line"><b>Coinbase</b><span className="success">● Connected</span></div>
    <details open={positions.length <= 4}>
      <summary>Crypto portfolio ({positions.length})</summary>
      {positions.length === 0 && <p>No crypto holdings</p>}
      {positions.map(({symbol, amount}, i) =>
        <div className="line" key={i}><span>{symbol}</span><b>{format(amount, 12)}</b></div>)}
    </details>
    <div className="line"><span>Available USDC</span><b>{format(available)}</b></div>
    <div className="line"><span>Order total</span><b>{format(amount)} USDC</b></div>
    <div className="line"><span>{eligible ? "Remaining before fees" : "Shortfall"}</span>
      <b>{format(eligible ? available - amount : shortfall)} USDC</b>
    </div>
    <div className={eligible ? "method" : "method shortfall"} role="status">
      <b>{eligible ? "Sufficient USDC before fees" : "Insufficient USDC"}</b>
      <div>{eligible ? "Review the final amount and fees in Mesh before authorizing." :
        "Only USDC counts toward this order. Change accounts or adjust your bag."}</div>
    </div>
  </>;
}

export default function SandboxConnect({items,onConfirmed}: {items: Pair[]; onConfirmed:(reference:string)=>void}) {
  const metrics=useRef<Metrics>({connect:0,holdings:0,available:0,assets:0});
  const integration = useRef<IntegrationAccessToken | undefined>(undefined);
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [state, setState] = useState<Outcome | "idle" | "opening" | "waiting" | "checking" | "unavailable">("idle");
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);

  async function checkBalance(account: Account) {
    const controller = new AbortController();
    cleanup.current = () => { controller.abort(); cleanup.current = null; };
    setState("checking");
    try {
      const started=performance.now();
      const response = await fetch("/api/mesh/holdings", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Stride-Sandbox": "1" },
        body: JSON.stringify({...account, items}),
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (data.mode !== "sandbox" || !Array.isArray(data.positions) || !data.decision) throw new Error();
      metrics.current={sdk:metrics.current.sdk,connect:metrics.current.connect,holdings:Math.round(performance.now()-started),
        available:data.decision.available,assets:data.positions.length};
      if(data.blockedId)observe(data.blockedId,metrics.current);
      setPortfolio({positions: data.positions, decision: data.decision});
      setState("connected");
    } catch {
      if (!controller.signal.aborted) setState("unavailable");
    } finally {
      if (!controller.signal.aborted) cleanup.current = null;
    }
  }

  async function connect() {
    if (cleanup.current) return;
    integration.current = undefined;
    metrics.current.sdk=[];
    setPortfolio(null);
    setState("opening");
    const controller = new AbortController();
    let close: (() => void) | undefined;
    const session = connectionCallbacks((result, account, token) => {
      integration.current = token;
      cleanup.current?.();
      if (account) void checkBalance(account);
      else setState(result);
    });
    cleanup.current = () => {
      cleanup.current = null;
      session.dispose();
      controller.abort();
      close?.();
    };
    try {
      const {createLink}=await import("@meshconnect/web-link-sdk");
      const started=performance.now();
      const response=await fetch("/api/mesh/link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ purpose: "connect", mode: "sandbox" }),
          signal: controller.signal,
        });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (data.mode !== "sandbox" || !data.linkToken) throw new Error();
      metrics.current.connect=Math.round(performance.now()-started);
      const link = createLink({...session.options,onEvent:({type})=>{if(sdkNames.some(n=>n===type) && (metrics.current.sdk?.length??0)<32)metrics.current.sdk?.push(type)}});
      close = () => link.closeLink();
      setState("waiting");
      link.openLink(data.linkToken);
    } catch {
      if (controller.signal.aborted) return;
      cleanup.current?.();
      setState("error");
    }
  }

  if (portfolio) return <SandboxPayment metrics={metrics.current} items={items} decision={portfolio.decision}
    account={integration} reconnect={connect} onConfirmed={onConfirmed}><Balance {...portfolio}/></SandboxPayment>;
  const busy = state === "checking" || state === "opening" || state === "waiting";
  return <>
    <div className={state === "unavailable" || state === "error" ? "method shortfall" : "method"}>
      <b>Coinbase</b>
      <p role="status">{messages[state]}</p>
    </div>
    {busy ?
      <button className="back" onClick={() => { cleanup.current?.(); setState("cancelled"); }}>Cancel connection</button> :
      <button className="cta" onClick={connect}>Connect with Mesh <span>↗</span></button>}
  </>;
}
