"use client";
import { useEffect, useRef, useState } from "react";
import SandboxConnect from "./SandboxConnect";
import {portfolio,session} from "@/lib/demo";
import { delay, logAttempt,type Evidence,type Metric } from "@/lib/activity";
import { checkout } from "@/lib/checkout";

import {colors,sizes,count,cost,maxPerLine,addPair,type Pair} from "@/lib/bag";
const dollars=(cents:number)=>"$"+(cents/100).toFixed(2);
type Step = "store"|"checkout"|"review"|"processing"|"failed"|"done"|"sandboxDone";
type Popup = "bag"|"connect"|"approve"|"receipt"|"guide"|"zoom";
function Quantity({value,change,label,max=maxPerLine}:{value:number;max?:number;change:(v:number)=>void;label:string}){
  return <span className="counter"><button aria-label={"Decrease quantity "+label} disabled={value<=1} onClick={()=>change(value-1)}>−</button><b aria-live="polite">{value}</b><button aria-label={"Increase quantity "+label} disabled={value>=max} onClick={()=>change(value+1)}>+</button></span>
}
function Shoe({color}:{color:number}){
  return <img src="/aero.png" className={"shoe tone"+color} alt={"Aero Runner 01 in "+colors[color]}/>;
}
function Line({label,value}:{label:string;value:string}){
  return <div className="line"><span>{label}</span><b>{value}</b></div>
}
function Item({pair}:{pair:Pair}){
  return <div className="item"><Shoe color={pair.color}/><div><b>Aero Runner 01</b><p>{colors[pair.color]}</p><p>US {pair.size} · {pair.qty} {pair.qty===1?"pair":"pairs"}</p></div><b>{dollars(cost([pair]))}</b></div>
}
function Modal({kind,close,children}:{kind:Popup;close:()=>void;children:React.ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
  return <dialog aria-label={kind} ref={ref} className={kind} onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="inside"><button className="close" aria-label="Close" onClick={close}>×</button>{children}</div>
  </dialog>
}
export default function Store(){
  const [sandboxAvailable, setSandboxAvailable] = useState(false);
  const [sandbox, setSandbox] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const controller = new AbortController();
    fetch("/api/health", {signal:controller.signal})
      .then(res => res.json())
      .then(data => {
        if (data.credentialsPresent && !controller.signal.aborted) setSandboxAvailable(true);
      }).catch(() => {});
    return () => controller.abort();
  }, []);
  const [step,setStep]=useState<Step>("store");
  const [popup,open]=useState<Popup|null>(null);
  const [size,choose]=useState(8);
  const [color,paint]=useState(0);
  const [items,put]=useState<Pair[]>([]);
  const [qty,setQty]=useState(1);
  const [fundedAccount,fund]=useState(false);
  const [busy,loading]=useState(false);
  const [problem,warn]=useState("");
  const [connection,saveConnection]=useState<Metric>();
  const [evidence,saveEvidence]=useState<Evidence>();
  async function run(action:()=>Promise<void>){
    if(busy)return;
    loading(true);warn("");
    try{await action()}catch(error){
      warn((error instanceof Error && error.message.startsWith("STRIDE ")?error.message:"Connection unavailable")+". Please retry.");
    }finally{loading(false)}
  }
  function connect(){return run(async()=>{
    const link=await session("connect");
    saveConnection(link.metric);open("connect");
  })}
  function account(funded:boolean){return run(async()=>{
    if(!items.length||!connection)return;
    const result=await portfolio(funded,items);
    const evidence={decision:result.decision,connect:connection,holdings:result.metric,positions:result.positions};
    if(!result.decision.eligible)logAttempt(items,"Blocked",evidence);
    saveEvidence(evidence);fund(funded);go("review");
  })}
  function prepare(){return run(async()=>{
    if(!evidence||!ok)return;
    const link=await session("payment",items,fundedAccount);
    saveEvidence({...evidence,payment:link.metric,transactionId:link.transactionId});
    simulateFailure(false);open("approve");
  })}
  const [fail,simulateFailure]=useState(false);
  const [order,record]=useState("");
  const [when,date]=useState("");
  const [angle,view]=useState(0);
  const [loaded,ready]=useState(false);
  useEffect(()=>{
    const saved=sessionStorage.getItem("stride-bag-v2");
    if(saved){const item=JSON.parse(saved);const bag:Pair[]=Array.isArray(item)?item:[{...item,qty:1}];
      put(bag.map(p=>({...p,qty:Math.min(p.qty,maxPerLine)})));if(bag.length){choose(bag[0].size);paint(bag[0].color)}}
    ready(true)
  },[]);
  useEffect(()=>{if(loaded){
    if(items.length && step!=="done" && step!=="sandboxDone" && (step!=="processing" || fail)) sessionStorage.setItem("stride-bag-v2",JSON.stringify(items));
    else sessionStorage.removeItem("stride-bag-v2")
  }},[loaded,items,step,fail]);
  useEffect(()=>{
    window.scrollTo(0,0);
    if(step==="processing"){
      const timer=setTimeout(()=>setStep(fail?"failed":"done"),delay);
      return ()=>clearTimeout(timer);
    }
  },[step,fail]);
  function go(next:Step){warn("");open(null);setStep(next)}
  function finish(){
    if(!items.length || !ok || !evidence?.transactionId) return;
    const entry=logAttempt(items,fail?"Failed":"Confirmed",evidence);
    record(entry.id);
    date(new Date(entry.created).toLocaleString());go("processing")
  }
  const inBag=items.find(p=>p.color===color&&p.size===size)?.qty??0;
  const remaining=maxPerLine-inBag;
  const toAdd=Math.min(qty,remaining);
  const total=cost(items)/100;
  const price=dollars(cost(items));
  const decision=evidence?.decision;
  const balance=decision?.available??0;
  const ok=decision?.eligible;
  const lines=items.map(pair=>{
    const label=colors[pair.color]+" US "+pair.size;
    return <div className="orderLine" key={label}>
      <Item pair={pair}/>
      {popup==="bag"&&<div className="editLine">
        <Quantity value={pair.qty} label={label} change={qty=>{setQty(1);put(items.map(p=>p===pair?{...p,qty}:p))}}/>
        <button className="link" aria-label={"Remove "+label} onClick={()=>put(items.filter(p=>p!==pair))}>Remove</button>
      </div>}
    </div>
  });
  const transfer=<><Line label="From" value="Coinbase"/><Line label="Network" value="Ethereum"/><Line label="Destination" value="0x0Ff0…F0f0"/><Line label="Demo fee" value="$0.00"/><Line label="Total" value={total+" USDC"}/></>;
  const summary=<>{lines}<Line label="Subtotal" value={price}/><Line label="Standard shipping" value="Free"/><div className="total"><Line label="Total" value={price}/></div></>;
  return <>
    {step==="store" ? <>
      <div className="trail"><span>Store　 /　 Running　 /　 <b>Aero Runner 01</b></span>
        <button onClick={()=>open("bag")} className="bagBtn"><svg width="19" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h16l1 15H3zM8 9V5a4 4 0 0 1 8 0v4"/></svg>Bag ({count(items)})</button></div>
      <section className="product">
        <div className={"gallery view"+angle}>
          <button className="photo" onClick={()=>open("zoom")} aria-label="Zoom product image"><Shoe color={color}/></button>
          <small className="badge">New release</small>
          <button className="expand" aria-label="Enlarge" onClick={()=>open("zoom")}>↗</button>
          <div className="pager"><button aria-label="Previous view" onClick={()=>view((angle+2)%3)}>←</button>
            <span>0{angle+1} / 03</span><button aria-label="Next view" onClick={()=>view((angle+1)%3)}>→</button></div>
        </div>
        <div className="info">
          <small className="eyebrow">Road running</small>
          <h1>Aero Runner 01</h1><div className="price">{dollars(checkout.priceCents)}</div>
          <p>Lightweight mesh, a cushioned sole and a reflective finish. Built for daily miles on city streets.</p>
          <hr/>
          <b>Color</b>　{colors[color]}
          <div className="swatches">{colors.map((c,i)=><button key={c} aria-label={c} aria-pressed={i===color} onClick={()=>{paint(i);setQty(1)}}><Shoe color={i}/></button>)}</div>
          <div className="line"><b>Select size (US)</b><button className="link" onClick={()=>open("guide")}>Size guide</button></div>
          <div className="sizes">{sizes.map(n=><button key={n} aria-pressed={size===n} onClick={()=>{choose(n);setQty(1)}}>{n}</button>)}</div>
          <div className="line">
            <b>Quantity</b>
            {remaining>0?<Quantity value={toAdd} max={remaining} change={setQty} label="for selected pair"/>:<b>{inBag} in bag</b>}
          </div>
          <div style={{fontSize:13,color:"#50564e"}} aria-live="polite">
            Limit {maxPerLine} per size and color{inBag&&remaining>0?" · "+inBag+" in bag":""}
          </div>
          {remaining>0?<button className="cta" onClick={()=>{
            put(addPair(items,{size,color,qty:toAdd}));
            setQty(1);
            open("bag");
          }}>Add to bag <span>{dollars(toAdd*checkout.priceCents)} →</span></button>
          :<button className="cta" onClick={()=>open("bag")}>View bag <span>→</span></button>}
          <div className="trust">Free shipping　 ·　 Pay with crypto via <b>Mesh</b></div>
        </div>
      </section>
    </> : items.length>0 && <div className="flow">
      <small>{sandbox ? "Mesh sandbox · Test payment" : "Simulated checkout · No real funds"}</small>
      {step==="sandboxDone" && <>
        <div className="tick">✓</div>
        <h2>Sandbox payment confirmed</h2>
        <p style={{overflowWrap:"anywhere"}}>Reference · {order}</p>
        {summary}
        <p>Mesh verified the transfer. No real funds moved.</p>
        <button className="cta" onClick={()=>{put([]);setQty(1);go("store")}}>Continue shopping <span>→</span></button>
      </>}
      {step==="checkout" && <><h2>Checkout</h2>{summary}
        {sandboxAvailable && <div className="modeChoice" role="group" aria-label="Checkout mode">
          <button disabled={busy} aria-pressed={sandbox} onClick={()=>setSandbox(true)}>Mesh sandbox</button>
          <button disabled={busy} aria-pressed={!sandbox} onClick={()=>setSandbox(false)}>Mock demo</button>
        </div>}
        {sandbox ? <SandboxConnect items={items} onConfirmed={reference=>{sessionStorage.removeItem("stride-bag-v2");record(reference);go("sandboxDone")}}/> : <><h3>Payment method</h3><div className="method"><b>◉　Pay with crypto</b><p>Coinbase · USDC on Ethereum</p></div>
        <button className="cta" disabled={busy} onClick={connect}>Connect with Mesh <span>↗</span></button></>}
        <button className="back" disabled={busy} onClick={()=>{go("store");open("bag")}}>Back to bag</button></>}
      {step==="review" && <><h2>Review payment</h2>{lines}
        <div className="line"><b>Coinbase</b><span className="success">● Connected</span></div>
        <details><summary>View portfolio</summary>{evidence?.positions.map(p=><Line key={p.symbol} label={p.symbol} value={p.marketValue.toLocaleString("en-US",{style:"currency",currency:"USD"})}/>)}</details>
        <Line label="Available USDC" value={balance.toFixed(2)}/><Line label="Purchase on Ethereum" value={price}/>
        <Line label={ok?"Remaining USDC":"Shortfall in USDC"} value={(ok?balance-total:decision?.shortfall??0).toFixed(2)}/>
        {ok?<button className="cta" disabled={busy} onClick={prepare}>Continue to pay {price} <span>→</span></button>:<p role="alert">Insufficient USDC. Reduce the quantity or change accounts.</p>}
        <button className="back" disabled={busy} onClick={connect}>Change demo account</button>
        <button className="back" disabled={busy} onClick={()=>go("checkout")}>Back to checkout</button></>}
      {step==="processing" && <div role="status"><div className="spinner"/><h2>Processing payment</h2><p>{total} USDC submitted. Waiting for simulated confirmation on Ethereum.</p></div>}
      {step==="failed" && <><h2>Transfer failed</h2><p>Demo transfer #{order} was declined. No funds moved.</p><button className="cta" onClick={()=>{simulateFailure(false);go("review")}}>Try again →</button></>}
      {step==="done" && <><div className="tick">✓</div><h2>Order confirmed</h2><p>Demo order #{order} · No payment or shipment was made.</p>
        {lines}<Line label="Paid in demo" value={total+" USDC"}/><Line label="Status" value="Confirmed"/>
        <button className="cta" onClick={()=>open("receipt")}>View receipt <span>↗</span></button>
        <button className="back" onClick={()=>{put([]);go("store")}}>Continue shopping</button></>}
    </div>}
    {!popup&&busy&&<p role="status">Contacting STRIDE…</p>}
    {!popup&&problem&&<p role="alert">{problem}</p>}
    {popup && <Modal kind={popup} close={()=>{if(!busy){warn("");open(null)}}}>
      {busy&&<p role="status">Retrieving holdings…</p>}{problem&&<p role="alert">{problem}</p>}
      {popup==="bag" && <><h2>Your bag ({count(items)})</h2>{items.length?<>{summary}
        <button className="cta" onClick={()=>go("checkout")}>Continue to checkout <span>→</span></button></>:<p>Your bag is empty.</p>}
        <button className="back" onClick={()=>open(null)}>Continue shopping</button></>}
      {popup==="guide" && <><h2>Size guide</h2><p>Approximate foot lengths for this demo model.</p>{sizes.map(n=><Line key={n} label={"US "+n} value={(18+n)+" cm"}/>)}</>}
      {popup==="zoom" && <Shoe color={color}/>}
      {popup==="connect" && <><small>Mesh Link · Simulation</small><h2>Connect Coinbase</h2><p>Choose a sample account. Authentication is simulated. No login or code required.</p>
        {[250,20].map(n=><button className="account" key={n} disabled={busy} onClick={()=>account(n===250)}><b>{n===250?"Funded":"Low balance"}</b> {n} USDC →</button>)}</>}
      {popup==="approve" && <><small>Mesh Link · Simulation</small><h2>Review transfer</h2>{transfer}
        <p>No funds will move. This button simulates final approval.</p>
        <label className="failure"><input type="checkbox" checked={fail} onChange={e=>simulateFailure(e.target.checked)}/> Simulate a failed transfer (withdrawal limit exceeded)</label>
        <button className="cta" onClick={finish}>Confirm demo payment <span>→</span></button>
        <button className="back" onClick={()=>open(null)}>Cancel</button></>}
      {popup==="receipt" && items.length>0 && <><small>Simulated receipt</small><h2>#{order}</h2><p>{when}</p>{lines}{transfer}<button className="back" onClick={()=>open(null)}>Done</button></>}
    </Modal>}
  </>
}
