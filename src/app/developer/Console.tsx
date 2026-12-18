"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {delay,historyRows,trace,type Entry} from "@/lib/activity";
import "./console.css";
import {Architecture,Mark} from "./Architecture";

function Inspector({row,now,diagram,setDiagram}:{row:Entry;now:number;diagram:boolean;setDiagram:(v:boolean)=>void}){
  const {events,message,state}=trace(row,now);
  const [index,choose]=useState<number|null>(null);
  const [copied,setCopied]=useState("");
  const active=Math.min(index??(state==="Failed"?5:events.length-1),events.length-1);
  const delivery=events.find(e=>e.kind==="Webhook");
  const event=events[active]??events.at(-1)!;
  const summaries=[
    "Mesh issued a Link token to initialize the connection session.",
    "The exchange authorized access. STRIDE received an access token for account requests.",
    "The connected account returned "+events[2].output.available+" USDC in available funds.",
    state==="Blocked"?"The balance was "+events[3].output.shortfall+" USDC short. Checkout stopped before submission.":"The available USDC balance covered the purchase amount.",
    "The shopper authorized the transfer. STRIDE is awaiting the final payment status.",
    state==="Failed"?"The exchange declined the transfer due to a withdrawal limit. STRIDE acknowledged the webhook with HTTP 200.":"The webhook reported a successful transfer. STRIDE acknowledged receipt with HTTP 200.",
    state==="Failed"?"The order remains unfulfilled. Confirmed volume did not change.":"STRIDE matched the payment to the order and approved fulfillment."
  ];
  const clock=(n:number)=>new Date(n).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit",second:"2-digit"});
  async function copy(){
    try{
      await navigator.clipboard.writeText(JSON.stringify({demo:true,reference:row.id,...event},null,2));
      setCopied("Copied");
    }catch{setCopied("Select text to copy")}
  }
  useEffect(()=>setCopied(""),[active]);
  return <>
    <div className="dmeta">
      <strong>{row.id}</strong><span>{clock(row.created)}</span><span>Coinbase / Ethereum</span><b>{row.cents/100} USDC</b>
    </div>
    <div role="status" className={"diagnosis "+state}><b>{state}</b><span>{message}</span></div>
    {delivery && <div className="verdict">
      <div>Webhook delivery <b className="good">✓ {delivery.result}</b></div>
      <div>Transfer outcome <b className={state==="Failed"?"bad":"good"}>{state==="Failed"?"× Failed":"✓ Succeeded"}</b></div>
      <div>Confirmed volume added <b>{state==="Failed"?"$0.00":"$"+(row.cents/100).toFixed(2)}</b></div>
    </div>}
    <div className="switcher" role="group" aria-label="Console view">
      <button aria-pressed={!diagram} onClick={()=>setDiagram(false)}>Event timeline</button>
      <button aria-pressed={diagram} onClick={()=>setDiagram(true)}>Architecture</button>
    </div>
    <p className="viewHint">{diagram?"The arrows show how the shopper, STRIDE, Mesh and the exchange interact.":"The timeline lists the events for this checkout in order."} Select a step to inspect its summary and data in <button aria-controls="event-details" onClick={()=>{const panel=document.getElementById("event-details");panel?.focus({preventScroll:true});panel?.scrollIntoView({block:"start"})}}>Event details</button><span className={diagram?"mapBelow":"listBelow"}> below</span>.</p>
    <div className={diagram?"split mapMode":"split"}>
      {diagram?<Architecture events={events} state={state} active={active} choose={choose}/>: (
      <div className="stream">
        <h3>Event timeline <small>{events.length}</small></h3>
        {events.map((e,i)=><button key={e.action} aria-controls="event-details" aria-pressed={i===active} onClick={()=>choose(i)}>
          <Mark event={e}/><code>0{i+1}</code><span>{e.label}</span><em>{e.kind}</em>
        </button>)}
        {state==="Pending" && <p>Awaiting transfer update…</p>}
        <div className="streamNote">{state==="Blocked"?"Stopped before transfer":state==="Pending"?"Transfer pending":"Transfer updated at "+clock(row.created+delay)}</div>
      </div>)}
      <section className="inspect" id="event-details" aria-label="Event details" tabIndex={-1}>
        <h3><span>Event details</span> <button onClick={copy}>{copied||"Copy JSON"}</button></h3>
        <h4 aria-live="polite"><small>Step {active+1}</small> {event.label}</h4>
        <div className="route"><code>{event.action}</code><span>{event.result}</span></div>
        <p className="eventSummary">{summaries[active]}</p>
        <small>{event.kind==="API"||event.kind==="Webhook"?"Request":"Input"}</small>
        <pre>{JSON.stringify(event.input,null,2)}</pre>
        <small>{event.kind==="API"||event.kind==="Webhook"?"Response":"Output"}</small>
        <pre>{JSON.stringify(event.output,null,2)}</pre>
      </section>
    </div>
  </>
}

export default function Console(){
  const [diagram,setDiagram]=useState(false);
  const [rows,setRows]=useState<Entry[]>([]);
  const [now,setNow]=useState(0);
  const [pin,setPin]=useState("");
  useEffect(()=>{
    const refresh=()=>{setRows(historyRows());setNow(Date.now())};
    const readHash=()=>setPin(location.hash.slice(1));
    refresh();readHash();
    window.addEventListener("storage",refresh);
    window.addEventListener("focus",refresh);
    window.addEventListener("hashchange",readHash);
    return ()=>{
      window.removeEventListener("storage",refresh);
      window.removeEventListener("focus",refresh);
      window.removeEventListener("hashchange",readHash);
    }
  },[]);
  const row=pin?rows.find(r=>r.id===pin):rows[0];
  useEffect(()=>{
    if(!row||row.result==="Blocked"||now>=row.created+delay)return;
    const timer=setTimeout(()=>setNow(Date.now()),Math.max(1,row.created+delay-Date.now()+20));
    return ()=>clearTimeout(timer);
  },[row,now]);
  function select(id:string){
    setPin(id);
    history.replaceState(history.state,"",location.pathname+(id?"#"+id:""));
  }
  return <div className="console">
    <div className="devTop">
      <div><small className="eyebrow">Integration tools</small><h1>Developer console</h1></div>
      <select aria-label="Checkout reference" value={pin} onChange={e=>select(e.target.value)}>
        <option value="">Follow latest checkout</option>
        {pin&&!row&&<option value={pin}>Unavailable reference</option>}
        {rows.map(r=><option key={r.id} value={r.id}>{r.id} · {trace(r,now).state}</option>)}
      </select>
    </div>
    <p className="disclaimer">Simulated events and example payloads from this browser. No live Mesh requests.</p>
    {row?<Inspector key={row.id} row={row} now={now} diagram={diagram} setDiagram={setDiagram}/>:<div className="vacant">
      <h3>{pin?"This checkout is no longer available":"No checkout activity yet"}</h3>
      {rows.length?<button onClick={()=>select("")}>Follow latest checkout →</button>:<Link href="/">Start a demo checkout →</Link>}
    </div>}
  </div>
}
