"use client";
import {Shoe} from "../Collection";
import {productOf,count,type Pair} from "@/lib/bag";
import "./merchant.css";
import {EnvironmentPicker,useEnvironment} from "../Environment";
import CopyReference from "../CopyReference";
import Link from "next/link";
import {useEffect,useState,useRef} from "react";
import {historyRows,key,delay,statusOf,totals,type MerchantEntry, type SandboxEntry} from "@/lib/activity";

const states=["Confirmed","Pending","Failed","Blocked"] as const;
const dollars=(cents:number)=>"$"+(cents/100).toFixed(2);
const time=(ms:number)=>new Date(ms).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit",second:"2-digit"});
const day=(ms:number)=>new Date(ms).toLocaleDateString("en-US",{month:"short",day:"numeric"});
function Details({entry,now}:{entry:MerchantEntry;now:number}){
  const state=statusOf(entry,now);
  const blocked=state==="Blocked";
  const sandbox="sandbox" in entry;
  const items:Pair[]=entry.items??(sandbox?[]:[{size:entry.size,color:entry.color,qty:1}]);
  const pairs=count(items);
  const events=[
    "Coinbase account connected",
    blocked?"Insufficient USDC · Checkout blocked":"USDC balance verified",
    ...blocked?[]:["Transfer submitted"],
    ...state==="Confirmed"?["Payment confirmed"]:state==="Failed"?["Transfer declined"]:[]
  ];
  return <>
    <small>{sandbox?"Mesh sandbox":"Simulated"} {blocked?"checkout":"payment"} {entry.created ? "· "+day(entry.created)+" "+time(entry.created) : ""}</small>
    <h2>{entry.id}</h2><CopyReference id={entry.id}/>
    <div className="line"><strong>{dollars(entry.cents)}</strong><span className={"pill "+state}>{state}</span></div>
    <h3>Order details {pairs>0 && <>· {pairs} {pairs===1?"pair":"pairs"}</>}</h3>
    {!items.length && <p>Item details and checkout time were not recorded for this earlier payment.</p>}
    {items.map(p=>{
      const product=productOf(p);
      return <div className="orderLine" key={p.color+"-"+p.size}><div className="item">
        {p.product?<Shoe color={p.color}/>:<img src="/aero.png" alt="" className={"shoe tone"+p.color}/>}
        <div><b>{product.name}</b><p>{product.color} · US {p.size}</p><p>{p.qty} × {dollars(product.cents)}</p></div>
        <b>{dollars(product.cents*p.qty)}</b>
      </div></div>
    })}
    <div className="line">Payment source <b>Coinbase</b></div>
    <div className="line">Asset / Network <b>USDC / Ethereum</b></div>
    {sandbox ? <><div className="method">
      <b>{blocked?"Balance check":"Settlement status"}</b>
      {entry.verification && <div>Source · {entry.verification}</div>}
      <div>{{Blocked:"Insufficient USDC. No transfer was submitted.",Pending:"Mesh reports a pending transfer. Hold the order.",Failed:"Mesh reported a failed transfer. No volume added.",Confirmed:"Mesh verified the payment. No real funds moved."}[state]}</div>
    </div><Link className="traceLink" href={"/developer#sandbox/"+entry.id} onClick={()=>document.querySelector("dialog")?.close()}>Inspect in Developer console →</Link></> : <>
    <h3>Event timeline</h3>
    {events.map((text,i)=><div className="event" key={text}>{text}<span>{time(entry.created+(i===3?delay:0))}</span></div>)}
    <p>{{Blocked:"No transfer was submitted. The shopper can change accounts.",Pending:"Awaiting simulated confirmation. Hold the order.",Failed:"The transfer failed. No funds were collected.",Confirmed:"Payment confirmed in the demo. No real funds moved."}[state]}</p><Link className="traceLink" href={"/developer#"+entry.id} onClick={()=>document.querySelector("dialog")?.close()}>Inspect in Developer console →</Link></>}
  </>
}
export default function Merchant(){
  const [demoRows,setRows]=useState<MerchantEntry[]>([]);
  const [payments,setPayments]=useState<SandboxEntry[]>([]);
  const {sandbox}=useEnvironment();
  const [lastRefresh,setLastRefresh]=useState("");
  const [notice,setNotice]=useState("");
  const [loading,setLoading]=useState(false);
  const rows=sandbox?payments:demoRows;
  const request=useRef<AbortController|null>(null);
  async function load(refresh=false){
    request.current?.abort();
    const controller=new AbortController();
    request.current=controller;
    setLoading(refresh);
    try{
      const response=await fetch("/api/mesh/merchant",{
        method:"POST",cache:"no-store",signal:controller.signal,
        headers:{"Content-Type":"application/json"},body:JSON.stringify({refresh}),
      });
      if(!response.ok)throw new Error();
      const data=await response.json();
      if(controller.signal.aborted)return;
      setPayments(data.rows);
      if(refresh)setLastRefresh(new Date().toLocaleTimeString());
      if(refresh)setNotice(data.issues?"Some transfers could not be verified. Showing saved records.":"");
      else setNotice(previous=>previous.startsWith("Couldn’t")?"":previous);
    }catch{
      if(!controller.signal.aborted)setNotice("Couldn’t load sandbox activity. Try refreshing.");
    }finally{if(!controller.signal.aborted){setLoading(false); request.current=null}}
  }
  useEffect(()=>{
    if(!sandbox)return;
    const read=()=>{if(!document.hidden && !request.current)void load()};
    void load();
    window.addEventListener("focus",read);
    const interval=setInterval(()=>{if(!document.hidden && !request.current)void load()},10000);
    return ()=>{
      clearInterval(interval);
      window.removeEventListener("focus",read);
      request.current?.abort();
      request.current=null;
      setLoading(false);
    };
  },[sandbox]);
  const [now,setNow]=useState(0);
  const [filter,setFilter]=useState("All");
  const [search,query]=useState("");
  const [selected,select]=useState<string|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    function refresh(){setRows(historyRows());setNow(Date.now())}
    refresh();
    window.addEventListener("storage",refresh);
    window.addEventListener("focus",refresh);
    return ()=>{window.removeEventListener("storage",refresh);window.removeEventListener("focus",refresh)}
  },[]);
  useEffect(()=>{
    if(sandbox)return;
    const next=Math.min(...rows.filter(r=>statusOf(r,now)==="Pending").map(r=>r.created+delay));
    if(!Number.isFinite(next))return;
    const timer=setTimeout(()=>setNow(Date.now()),Math.max(1,next-Date.now()+10));
    return ()=>clearTimeout(timer);
  },[rows,now,sandbox]);
  const entry=rows.find(r=>r.id===selected);
  const stats=totals(rows,now);
  const visible=rows.filter(r=>(filter==="All"||statusOf(r,now)===filter)&&r.id.toUpperCase().includes(search.trim().toUpperCase().replace(/^#/,"")));
  function show(id:string){select(id);dialog.current?.showModal()}
  function clearFilters(){setFilter("All");query("")}
  function reset(){localStorage.removeItem(key);setRows([]);clearFilters();dialog.current?.close()}
  return <section className="merchant">
    <div className="mhead"><div><small className="eyebrow">Merchant overview</small><h1>Payment activity</h1></div>
      {!sandbox&&<button className="reset" disabled={!rows.length} onClick={()=>show("reset")}>↺ Reset demo data</button>}
    </div>
    <EnvironmentPicker onSwitch={clearFilters}/>
    {sandbox && notice && <p role="alert">{notice}</p>}
    <div className="stats">
      <div className="volume"><span>Confirmed volume</span><strong>{dollars(stats.cents)}</strong></div>
      {states.map(state=><button key={state} aria-pressed={filter===state} onClick={()=>{setFilter(filter===state?"All":state);query("")}}>
        <span className={state}>{state==="Blocked"?"Blocked checkouts":state}</span><strong>{stats[state]}</strong>
      </button>)}
    </div>
    <div className="ledger">
      <div className="bar"><div className="historyTitle"><h3>Transaction history</h3>
          {sandbox&&<span role="status">{loading?"Refreshing…":lastRefresh&&"Last refreshed at "+lastRefresh}</span>}
        </div>
        {sandbox&&<button className="reset" disabled={loading} onClick={()=>load(true)}>↻ Refresh payment status</button>}
        <input aria-label="Search by ID" type="search" placeholder="Search by ID" value={search} onChange={e=>query(e.target.value)}/>
        <select aria-label="Filter by status" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="All">All statuses</option>{states.map(s=><option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="record labels"><span>Reference</span><span>Source</span><span>Asset</span><span>Amount</span><span>Status</span><span/></div>
      {visible.map(r=><button className="record" key={r.id} onClick={()=>show(r.id)}>
        <span><b title={r.id}>{sandbox?r.id.slice(0,8)+"…"+r.id.slice(-4):r.id}</b><em>{r.created?day(r.created)+" · "+time(r.created):"Earlier payment"}</em></span>
        <span>Coinbase</span><span>USDC<em>Ethereum</em></span><b>{dollars(r.cents)}</b>
        <span className={"pill "+statusOf(r,now)}>{statusOf(r,now)}</span><span>›</span>
      </button>)}
      {!visible.length && <div className="empty">{rows.length?<><h3>No matching activity</h3><button className="link" onClick={clearFilters}>Clear filters</button></>:<>
        <h3>{sandbox && loading?"Checking activity…":"No activity yet"}</h3><p>{sandbox?"Connect Coinbase in Mesh sandbox at checkout to get started.":"Try the $50 checkout to see your first simulated payment here."}</p><Link className="reset" href="/">Go to store →</Link></>}</div>}
    </div>
    <p className="note">{sandbox?"Local sandbox orders only. Refresh payment status checks recent open sessions with Mesh. Only confirmed transfers count toward volume.":"Demo activity on this browser only. Blocked checkouts never reach payment submission."}</p>
    <dialog ref={dialog} aria-label="Merchant activity" onClose={()=>select(null)} onClick={e=>{if(e.target===dialog.current)dialog.current?.close()}}>
      <div className="inside"><button className="close" aria-label="Close" onClick={()=>dialog.current?.close()}>×</button>
        {selected==="reset"?<><h2>Reset demo data?</h2><p>This clears mock payment and checkout history in this browser. Sandbox records are unaffected. Your bag stays intact.</p><button className="cta" onClick={reset}>Clear demo history</button><button className="back" onClick={()=>dialog.current?.close()}>Cancel</button></>:entry?<Details entry={entry} now={now}/>:<p>This record has been cleared.</p>}
      </div>
    </dialog>
  </section>
}
