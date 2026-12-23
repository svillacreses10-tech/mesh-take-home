"use client";
import { useEffect, useEffectEvent, useState } from "react";

const labels = {
  pending: ["Checking payment status…", "Waiting for Mesh to verify the sandbox transfer."],
  delayed: ["Payment pending", "Mesh hasn’t reported a final result. Check again before paying twice."],
  failed: ["Sandbox transfer failed", "Mesh reported that the transfer failed."],
  unverified: ["Payment unverified", "We couldn’t verify this transfer. Check again before retrying payment."],
};
type State = keyof typeof labels;

export default function Settlement({reference,onConfirmed}: {reference:string; onConfirmed:(reference:string)=>void}) {
  const confirm = useEffectEvent(onConfirmed);
  const [state, setState] = useState<State>("pending");
  const [round, setRound] = useState(0);
  useEffect(() => {
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch("/api/mesh/status", {
          method:"POST", cache:"no-store", signal:controller.signal,
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({transactionId:reference,firstCheck:attempts===0 && round===0}),
        });
        if (!response.ok) throw new Error();
        const {status} = await response.json();
        if (controller.signal.aborted) return;
        if (status === "pending") {
          if (++attempts < 10) timer = setTimeout(check, 3000);
          else setState("delayed");
        } else if (status === "confirmed") confirm(reference);
        else setState(status === "failed" ? status : "unverified");
      } catch {
        if (!controller.signal.aborted) setState("unverified");
      }
    }
    void check();
    return () => {controller.abort(); clearTimeout(timer);};
  }, [reference, round]);

  return <>
    <div className="method shortfall" role="status">
      <b>{labels[state][0]}</b>
      <div>{labels[state][1]}</div>
      <div style={{overflowWrap:"anywhere"}}>Reference · {reference}</div>
    </div>
    {(state === "delayed" || state === "unverified") &&
      <button className="cta" onClick={() => {setState("pending"); setRound(n => n+1);}}>Check payment status</button>}
  </>;
}
