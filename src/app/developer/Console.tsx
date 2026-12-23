"use client";
import {EnvironmentPicker,useEnvironment} from "../Environment";
import BackendCheck from "./BackendCheck";
import CopyReference from "../CopyReference";
import type {Notice,Observation} from "@/lib/observations";
import {notificationSummary,sandboxTrace,type Step} from "@/lib/sandboxTrace";
import type {MerchantEntry,SandboxEntry} from "@/lib/activity";
import Link from "next/link";
import {useEffect,useState} from "react";
import {delay,historyRows,trace,type Entry} from "@/lib/activity";
import "./console.css";
import {Architecture,Mark} from "./Architecture";

function Inspector({row,now,diagram,setDiagram,metrics,notifications,focusId}:{focusId:string;row:MerchantEntry;metrics?:Observation;notifications:Notice[];now:number;diagram:boolean;setDiagram:(v:boolean)=>void}){
  const sandbox="sandbox" in row;
  const info=sandbox?sandboxTrace(row,metrics,notifications):trace(row,now);
  const {message,state}=info;
  const events:Step[]=info.events;
  const initial=events.findIndex(event=>event.input.EventId===focusId);
  const [index,choose]=useState<number|null>(initial>=0?initial:null);
  const [copied,setCopied]=useState("");
  const active=Math.min(index??(!sandbox&&state==="Failed"?events.length-2:events.length-1),events.length-1);
  const delivery=events.find(e=>e.kind==="Webhook");
  const event=events[active]??events.at(-1)!;
  const summaries=sandbox?events.map(e=>e.summary):[
    "Mesh issued a Link token to initialize the connection session.",
    "The exchange authorized access. The store received an access token for account requests.",
    "The connected account returned "+events[3].input.available+" USDC in available funds.",
    state==="Blocked"?"The balance was "+events[3].output.shortfall+" USDC short. Checkout stopped before submission.":"The available USDC balance covered the purchase amount.",
    "The shopper authorized the transfer. The store is awaiting the final payment status.",
    state==="Failed"?"The exchange declined the transfer due to a withdrawal limit. The store acknowledged the webhook with HTTP 200.":"The webhook reported a successful transfer. The store acknowledged receipt with HTTP 200.",
    state==="Failed"?"The order remains unfulfilled. Confirmed volume did not change.":"The store matched the payment to the order and approved fulfillment."
  ];
  if(!sandbox && row.evidence?.decision)summaries[3]="The store’s backend checked the full order against available USDC. "+summaries[3];
  if(!sandbox && row.evidence?.payment)summaries.splice(4,0,"The store prepared a second Link session with the amount, destination and transaction ID. Approval is still pending.");
  const clock=(n:number)=>new Date(n).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit",second:"2-digit"});
  async function copy(){
    try{
      await navigator.clipboard.writeText(JSON.stringify({demo:!sandbox,reference:row.id,...event},null,2));
      setCopied("Copied");
    }catch{setCopied("Select text to copy")}
  }
  useEffect(()=>setCopied(""),[active]);
  return <>
    <section aria-label="Selected checkout" className={"diagnosis "+state} role="status">
    <div className="dmeta">
      <strong>{row.id}</strong><CopyReference id={row.id}/><span className="checkoutStatus">{state}</span>{row.created>0 && <span>{new Date(row.created).toLocaleDateString()} · {clock(row.created)}</span>}<span>Coinbase / Ethereum</span><b>{row.cents/100} USDC</b>
    </div>
    <div>{message}</div>
    </section>
    {sandbox && <div className="verdict">
      <div>Verification <b>{row.verification??"Balance check"}</b></div>
      <div>Signed notifications <b>{events.filter(e=>e.kind==="Webhook").length}</b></div>
      <div>Confirmed volume added <b>${state==="Confirmed"?(row.cents/100).toFixed(2):"0.00"}</b></div>
    </div>}
    {sandbox&&!metrics&&<p>Earlier checkout · Only saved payment and notification records are available.</p>}
    {!sandbox && delivery && <div className="verdict">
      <div>Simulated webhook <b className="good">✓ {delivery.result}</b></div>
      <div>Transfer outcome <b className={state==="Failed"?"bad":"good"}>{state==="Failed"?"× Failed":"✓ Succeeded"}</b></div>
      <div>Confirmed volume added <b>{state==="Failed"?"$0.00":"$"+(row.cents/100).toFixed(2)}</b></div>
    </div>}
    <div className="switcher" role="group" aria-label="Console view">
      <button aria-pressed={!diagram} onClick={()=>setDiagram(false)}>Event timeline</button>
      <button aria-pressed={diagram} onClick={()=>setDiagram(true)}>Architecture</button>
    </div>
    <p className="viewHint">{sandbox?"This view shows recorded sandbox events.":diagram?"The browser calls The store’s backend. Mesh, exchange and webhook interactions show the planned integration.":"The timeline lists the events for this checkout in order."} Select a step to inspect its summary and data in <button aria-controls="event-details" onClick={()=>{const panel=document.getElementById("event-details");panel?.focus({preventScroll:true});panel?.scrollIntoView({block:"start"})}}>Event details</button><span className={diagram?"mapBelow":"listBelow"}> below</span>.</p>
    <div className={diagram?"split mapMode":"split"}>
      {diagram?<Architecture sandbox={sandbox} events={events} state={state} active={active} choose={choose}/>: (
      <div className="stream">
        <h3>Event timeline <small>{events.length}</small></h3>
        {events.map((e,i)=><button key={e.label+i} aria-controls="event-details" aria-pressed={i===active} onClick={()=>choose(i)}>
          <Mark event={e}/><code>{String(i+1).padStart(2,"0")}</code><span>{e.label}</span><em>{e.kind}</em>
        </button>)}
        {state==="Pending" && <p>Awaiting transfer update…</p>}
        <div className="streamNote">{sandbox?"Sandbox · Recorded events only":state==="Blocked"?"Stopped before transfer":state==="Pending"?"Transfer pending":"Transfer updated at "+clock(row.created+delay)}</div>
      </div>)}
      <section className="inspect" id="event-details" aria-label="Event details" tabIndex={-1}>
        <h3><span>Event details</span> <button onClick={copy}>{copied||"Copy JSON"}</button></h3>
        <h4 aria-live="polite"><small>Step {active+1}</small> {event.label}</h4>
        {event.local&&<div className="measured">
          <b>Store backend · Browser round trip</b>
          <div className="route"><code>{event.local.path}</code><span>HTTP {event.local.status} · {event.local.ms} ms</span></div>
        </div>}
        <small>{sandbox?event.kind+" · Sandbox"+(event.at?" · "+clock(event.at):""):event.kind==="API"?"Mesh API · Simulated":event.kind==="Backend"?"Store backend · Holdings response":event.kind==="App"?"The store logic":event.kind+" · Simulated"}</small>
        <div className="route"><code>{event.action}</code><span>{event.result}</span></div>
        <p className="eventSummary">{summaries[active]}</p>
        <small>{sandbox?"Recorded input":event.kind==="API"||event.kind==="Webhook"?"Request":"Input"}</small>
        <pre>{JSON.stringify(event.input,null,2)}</pre>
        <small>{sandbox?"Recorded result":event.kind==="API"||event.kind==="Webhook"?"Response":"Output"}</small>
        <pre>{JSON.stringify(event.output,null,2)}</pre>
      </section>
    </div>
  </>
}

type LocalConfig = {available:boolean; signingConfigured:boolean};
export default function Console({local}:{local:LocalConfig|null}){
  const available=local?.available??false;
  const [latestNotice,setLatestNotice]=useState(false);
  const [focusId,setFocusId]=useState("");
  const [diagram,setDiagram]=useState(false);
  const [demoRows,setRows]=useState<Entry[]>([]);
  const {sandbox,setSandbox}=useEnvironment();
  const [problem,setProblem]=useState(false);
  const [revision,refreshConsole]=useState(0);
  const [data,setData]=useState<{rows:SandboxEntry[];notifications:Notice[];observations:(Observation&{id:string})[]}>({rows:[],notifications:[],observations:[]});
  const rows:MerchantEntry[]=sandbox?data.rows:demoRows;
  useEffect(()=>{
    if(!available||!sandbox)return;
    const controller=new AbortController();
    let busy=false;
    async function fetchRows(){
      if(busy||document.hidden)return;
      busy=true;
      try{
        const res=await fetch("/api/mesh/console",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",cache:"no-store",signal:controller.signal});
        if(!res.ok)throw new Error();
        const next=await res.json();
        if(!controller.signal.aborted){setData(next);setProblem(false)}
      }catch{if(!controller.signal.aborted)setProblem(true)}
      finally{busy=false}
    }
    void fetchRows();
    const timer=setInterval(fetchRows,7000);
    window.addEventListener("focus",fetchRows);
    return ()=>{controller.abort();clearInterval(timer);window.removeEventListener("focus",fetchRows)};
  },[available,sandbox,revision]);
  const [now,setNow]=useState(0);
  const [search,query]=useState("");
  const [pin,setPin]=useState("");
  useEffect(()=>{
    const refresh=()=>{setRows(historyRows());setNow(Date.now())};
    const readHash=()=>{
      query("");
      const hash=location.hash.slice(1);
      if(hash)setSandbox(available && hash.startsWith("sandbox/"));
      setPin(hash.replace(/^sandbox\//,""));
    };
    refresh();readHash();
    window.addEventListener("storage",refresh);
    window.addEventListener("focus",refresh);
    window.addEventListener("hashchange",readHash);
    return ()=>{
      window.removeEventListener("storage",refresh);
      window.removeEventListener("focus",refresh);
      window.removeEventListener("hashchange",readHash);
    }
  },[available,setSandbox]);
  const term=search.trim().toUpperCase().replace(/^#/,"");
  const matches=rows.filter(r=>r.id.toUpperCase().includes(term));
  const current=pin?matches.findIndex(r=>r.id===pin):0;
  const row=matches[current];
  function latest(){query("");select("");refreshConsole(n=>n+1);setRows(historyRows())}
  useEffect(()=>{
    if(!latestNotice)return;
    const timer=setTimeout(()=>setLatestNotice(false),2000);
    return ()=>clearTimeout(timer);
  },[latestNotice]);

  useEffect(()=>{
    if(!row||"sandbox" in row||row.result==="Blocked"||now>=row.created+delay)return;
    const timer=setTimeout(()=>setNow(Date.now()),Math.max(1,row.created+delay-Date.now()+20));
    return ()=>clearTimeout(timer);
  },[row,now]);
  function select(id:string){
    setFocusId("");
    setPin(id);
    history.replaceState(history.state,"",location.pathname+(id?"#"+(sandbox?"sandbox/":"")+id:""));
  }
  const order=row&&"sandbox" in row?row:undefined;
  const metrics=data.observations.find(m=>m.id===order?.id);
  const notices=data.notifications.filter(n=>n.reference===order?.id);
  const events=order?sandboxTrace(order,metrics,notices).events:[];
  const complete=metrics?.result==="submitted"&&metrics.payment!==undefined;
  return <div className="console">
    <div className="devTop">
      <div><small className="eyebrow">Integration tools</small><h1>Developer console</h1></div>
      <div className="finder">
      <input type="search" aria-label="Search by reference ID" placeholder="Search by reference ID" value={search} onChange={e=>{query(e.target.value);select("")}}/>
      <button className="latest" disabled={!rows.length} onClick={()=>{latest();setLatestNotice(true)}}>{latestNotice?"Latest checkout selected":"View latest checkout"} <span aria-hidden="true">→</span></button>
      </div>
    </div>
    <EnvironmentPicker onSwitch={latest}/>
    {sandbox&&problem&&<p role="alert">Couldn’t refresh sandbox records. Displaying the last available data.</p>}
    <p className="intro">Trace each checkout from account connection to payment outcome. Inspect requests, SDK events and webhooks to see where a payment succeeded or stopped.</p>
    {sandbox?<p className="disclaimer">Mesh sandbox · Local records and redacted event summaries. No real funds moved.</p>:<p className="disclaimer">Demo environment · Mesh API responses, SDK events and webhooks are simulated. {row&&!("sandbox" in row)&&!row.evidence&&"Earlier demo · No request timings recorded."}</p>}
    {term&&<div className="matchCount">
      <span aria-live="polite">{matches.length>1?(current+1)+" of "+matches.length+" matches":matches.length===1?"1 match":"0 matches"}</span>
      {matches.length>1&&<>
        <button disabled={current<=0} onClick={()=>select(matches[current-1].id)}>← Previous match</button>
        <button disabled={current>=matches.length-1} onClick={()=>select(matches[current+1].id)}>Next match →</button>
      </>}
      <button onClick={latest}>Clear search</button>
    </div>}
    {row?<Inspector focusId={focusId} metrics={data.observations.find(m=>m.id===row.id)} notifications={data.notifications} key={row.id+revision} row={row} now={now} diagram={diagram} setDiagram={setDiagram}/>:<div className="vacant">
      <h3>{term?"No matching checkouts":pin?"This checkout is no longer available":"No checkout activity yet"}</h3>
      {term||rows.length?null:<Link href="/">Start a checkout →</Link>}
    </div>}
    {local&&!sandbox&&<details>
      <summary>Backend validation · Local mock</summary>
      <BackendCheck/>
    </details>}
    {available&&sandbox&&order&&<details className="deliveries" open>
      <summary>Sandbox webhooks · {notices.length} {notices.length===1?"notification":"notifications"} for this order</summary>
      <div className="receiverInfo">
        <div><span>Local receiver</span><code>127.0.0.1:3101/api/mesh/webhook</code></div>
        <div><span>Signing secret</span><b>{local?.signingConfigured?"Configured":"Missing"}</b></div>
      </div>
      <h3>Order notifications</h3>
      <p>{notificationSummary(order,notices)}</p>
      {notices.length>0&&<div className="deliveryHead"><span>Timeline event</span><span>Event time</span></div>}
      {notices.map(n=>{
        const index=events.findIndex(event=>event.input.EventId===n.id);
        return <button className="deliveryRow" key={n.id} onClick={()=>{
        select(n.reference);setDiagram(false);setFocusId(n.id);refreshConsole(v=>v+1);
        document.querySelector(".console")?.scrollIntoView({block:"start"});
      }}>
        <strong className={n.status==="Pending"?"waiting":n.status==="Failed"?"declined":""}>
          {complete&&index>=0&&<small>Event {index+1} </small>}
          {events[index]?.label??"Transfer "+n.status.toLowerCase()}
        </strong>
        <span>{new Date(n.at).toLocaleString()}</span>
      </button>})}
    </details>}
  </div>
}
