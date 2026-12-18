"use client";
import { useEffect, useRef, useState } from "react";
import { delay, logAttempt } from "@/lib/activity";
import { checkout } from "@/lib/checkout";

const colors = ["Cloud White / Volt","Cloud White / Cobalt","Cloud White / Coral"];
const price = "$"+(checkout.priceCents/100).toFixed(2);
type Step = "store"|"checkout"|"review"|"processing"|"failed"|"done";
type Popup = "bag"|"connect"|"approve"|"receipt"|"guide"|"zoom";
type Pair = {color:number; size:number};
function Shoe({color}:{color:number}){
  return <img src="/aero.png" className={"shoe tone"+color} alt={"Aero Runner 01 in "+colors[color]}/>;
}
function Line({label,value}:{label:string;value:string}){
  return <div className="line"><span>{label}</span><b>{value}</b></div>
}
function Item({pair}:{pair:Pair}){
  return <div className="item"><Shoe color={pair.color}/><div><b>Aero Runner 01</b><p>{colors[pair.color]}</p><p>US {pair.size} · 1 pair</p></div><b>{price}</b></div>
}
function Modal({kind,close,children}:{kind:Popup;close:()=>void;children:React.ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
  return <dialog aria-label={kind} ref={ref} className={kind} onCancel={close}
    onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="inside"><button className="close" aria-label="Close" onClick={close}>×</button>{children}</div>
  </dialog>
}
export default function Store(){
  const [step,setStep]=useState<Step>("store");
  const [popup,open]=useState<Popup|null>(null);
  const [size,choose]=useState(8);
  const [color,paint]=useState(0);
  const [pair,put]=useState<Pair|null>(null);
  const [balance,fund]=useState(250);
  const [fail,simulateFailure]=useState(false);
  const [order,record]=useState("");
  const [when,date]=useState("");
  const [angle,view]=useState(0);
  const [loaded,ready]=useState(false);
  useEffect(()=>{
    const saved=sessionStorage.getItem("stride-bag-v2");
    if(saved){const item=JSON.parse(saved);put(item);choose(item.size);paint(item.color)}
    ready(true)
  },[]);
  useEffect(()=>{if(loaded){
    if(pair && step!=="done" && (step!=="processing" || fail)) sessionStorage.setItem("stride-bag-v2",JSON.stringify(pair));
    else sessionStorage.removeItem("stride-bag-v2")
  }},[loaded,pair,step,fail]);
  useEffect(()=>{
    window.scrollTo(0,0);
    if(step==="processing"){
      const timer=setTimeout(()=>setStep(fail?"failed":"done"),delay);
      return ()=>clearTimeout(timer);
    }
  },[step,fail]);
  function go(next:Step){open(null);setStep(next)}
  function finish(){
    if(!pair || !ok) return;
    const entry=logAttempt(pair,colors[pair.color],checkout.priceCents,fail?"Failed":"Confirmed");
    record(entry.id);
    date(new Date(entry.created).toLocaleString());go("processing")
  }
  const total=checkout.priceCents/100;
  const ok=balance>=total;
  const transfer=<><Line label="From" value="Coinbase"/><Line label="Network" value="Ethereum"/><Line label="Destination" value="0x0Ff0…F0f0"/><Line label="Demo fee" value="$0.00"/><Line label="Total" value={total+" USDC"}/></>;
  const summary=pair && <><Item pair={pair}/><Line label="Subtotal" value={price}/><Line label="Standard shipping" value="Free"/><div className="total"><Line label="Total" value={price}/></div></>;
  return <>
    {step==="store" ? <>
      <div className="trail"><span>Store　 /　 Running　 /　 <b>Aero Runner 01</b></span>
        <button onClick={()=>open("bag")} className="bagBtn"><svg width="19" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h16l1 15H3zM8 9V5a4 4 0 0 1 8 0v4"/></svg>Bag ({pair?1:0})</button></div>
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
          <h1>Aero Runner 01</h1><div className="price">{price}</div>
          <p>Lightweight mesh, a cushioned sole and a reflective finish. Built for daily miles on city streets.</p>
          <hr/>
          <b>Color</b>　{colors[color]}
          <div className="swatches">{colors.map((c,i)=><button key={c} aria-label={c} aria-pressed={i===color} onClick={()=>paint(i)}><Shoe color={i}/></button>)}</div>
          <div className="line"><b>Select size (US)</b><button className="link" onClick={()=>open("guide")}>Size guide</button></div>
          <div className="sizes">{[6,6.5,7,7.5,8,8.5,9,9.5,10,11].map(n=><button key={n} aria-pressed={size===n} onClick={()=>choose(n)}>{n}</button>)}</div>
          <button className="cta" onClick={()=>{put({size,color});open("bag")}}>{pair?"Update bag":"Add to bag"}<span>→</span></button>
          <div className="trust">Free shipping　 ·　 Pay with crypto via <b>Mesh</b></div>
        </div>
      </section>
    </> : pair && <div className="flow">
      <small>Simulated checkout · No real funds</small>
      {step==="checkout" && <><h2>Checkout</h2>{summary}
        <h3>Payment method</h3><div className="method"><b>◉　Pay with crypto</b><p>Coinbase · USDC on Ethereum</p></div>
        <button className="cta" onClick={()=>open("connect")}>Connect with Mesh <span>↗</span></button>
        <button className="back" onClick={()=>{go("store");open("bag")}}>Back to bag</button></>}
      {step==="review" && <><h2>Review payment</h2><Item pair={pair}/>
        <div className="line"><b>Coinbase</b><span className="success">● Connected</span></div>
        <details><summary>View portfolio</summary><Line label="USDC" value={"$"+balance+".00"}/><Line label="Ethereum" value="$1,250.00"/><Line label="Bitcoin" value="$3,500.00"/></details>
        <Line label="Available USDC" value={balance.toFixed(2)}/><Line label="Purchase on Ethereum" value={price}/>
        <Line label={ok?"Remaining USDC":"Shortfall in USDC"} value={Math.abs(balance-total).toFixed(2)}/>
        {ok?<button className="cta" onClick={()=>{simulateFailure(false);open("approve")}}>Continue to pay {price} <span>→</span></button>:<p role="alert">Insufficient USDC. Choose the funded demo account to continue.</p>}
        <button className="back" onClick={()=>open("connect")}>Change demo account</button>
        <button className="back" onClick={()=>go("checkout")}>Back to checkout</button></>}
      {step==="processing" && <div role="status"><div className="spinner"/><h2>Processing payment</h2><p>50 USDC submitted. Waiting for simulated confirmation on Ethereum.</p></div>}
      {step==="failed" && <><h2>Transfer failed</h2><p>Demo transfer #{order} was declined. No funds moved.</p><button className="cta" onClick={()=>{simulateFailure(false);go("review")}}>Try again →</button></>}
      {step==="done" && <><div className="tick">✓</div><h2>Order confirmed</h2><p>Demo order #{order} · No payment or shipment was made.</p>
        <Item pair={pair}/><Line label="Paid in demo" value="50 USDC"/><Line label="Status" value="Confirmed"/>
        <button className="cta" onClick={()=>open("receipt")}>View receipt <span>↗</span></button>
        <button className="back" onClick={()=>{put(null);go("store")}}>Continue shopping</button></>}
    </div>}
    {popup && <Modal kind={popup} close={()=>open(null)}>
      {popup==="bag" && <><h2>Your bag ({pair?1:0})</h2>{pair?<>{summary}
        <button className="link" onClick={()=>{put(null);open(null)}}>Remove item</button>
        <button className="cta" onClick={()=>go("checkout")}>Continue to checkout <span>→</span></button></>:<p>Your bag is empty.</p>}
        <button className="back" onClick={()=>open(null)}>Continue shopping</button></>}
      {popup==="guide" && <><h2>Size guide</h2><p>Approximate foot lengths for this demo model.</p>{[6,6.5,7,7.5,8,8.5,9,9.5,10,11].map(n=><Line key={n} label={"US "+n} value={(18+n)+" cm"}/>)}</>}
      {popup==="zoom" && <Shoe color={color}/>}
      {popup==="connect" && <><small>Mesh Link · Simulation</small><h2>Connect Coinbase</h2><p>Choose a sample account. Authentication is simulated. No login or code required.</p>
        {[250,20].map(n=><button className="account" key={n} onClick={()=>{if(n<total && pair) logAttempt(pair,colors[pair.color],checkout.priceCents,"Blocked");fund(n);go("review")}}><b>{n===250?"Funded":"Low balance"}</b> {n} USDC →</button>)}</>}
      {popup==="approve" && <><small>Mesh Link · Simulation</small><h2>Review transfer</h2>{transfer}
        <p>No funds will move. This button simulates final approval.</p>
        <label className="failure"><input type="checkbox" checked={fail} onChange={e=>simulateFailure(e.target.checked)}/> Simulate a failed transfer (withdrawal limit exceeded)</label>
        <button className="cta" onClick={finish}>Confirm demo payment <span>→</span></button>
        <button className="back" onClick={()=>open(null)}>Cancel</button></>}
      {popup==="receipt" && pair && <><small>Simulated receipt</small><h2>#{order}</h2><p>{when}</p><Item pair={pair}/>{transfer}<button className="back" onClick={()=>open(null)}>Done</button></>}
    </Modal>}
  </>
}
