import {useState} from "react";
import type {trace} from "@/lib/activity";
type Trace = ReturnType<typeof trace>;
type Step = Trace["events"][number];
const actors=["Shopper","STRIDE frontend","STRIDE backend","Mesh","Coinbase"];
type Arrow=[number,number,string,("reply"|"notice")?];
export function marker(event:Step){
  if(event.result==="Pending"||event.result==="Unknown")return ["wait","…",event.result];
  if(event.input.TransferStatus==="Failed")return ["bad","×","Transfer declined"];
  if(event.result==="Failed")return ["warn","!","Order held"];
  if(event.result==="Blocked")return ["warn","!","Blocked"];
  if(event.result==="Submitted")return ["wait","↑","Submitted"];
  return ["good","✓","Succeeded"];
}
export function Mark({event}:{event:Step}){
  const [tone,icon,text]=marker(event);
  return <span className={"mark "+tone} aria-label={text} title={text}>{icon}</span>;
}
export function Architecture({events,state,active,choose,sandbox}:Pick<Trace,"events"|"state">&{sandbox?:boolean;active:number;choose:(i:number)=>void}){
  const failed=state==="Failed",blocked=state==="Blocked";
  const [all,expand]=useState(false);
  const lines:Arrow[][]=[
    [[0,1,"Start checkout"],[1,2,"Start session"],[2,3,"Request Link token"],[3,2,"Link token","reply"],[2,1,"Session ready","reply"]],
    [[0,3,"Select exchange"],[3,4,"Request access"],[4,3,"Access granted","reply"],[3,1,"Account connected","notice"]],
    [[1,2,"Check holdings"],[2,3,"Request holdings"],[3,2,"Return holdings","reply"],[2,1,"Show balances","reply"]],
    [[1,1,blocked?"Insufficient funds":"Balance validated"]],
    [[0,3,"Authorize payment"],[3,4,"Request transfer"],[3,1,"Transfer pending","notice"]],
    [[4,3,failed?"Withdrawal denied":"Transfer completed","reply"],[3,2,failed?"Transfer failed":"Transfer succeeded","notice"],[2,3,"Received · 200 OK","reply"]],
    [[2,2,failed?"Hold order":"Mark order paid"],[2,1,"Order status","reply"],[1,0,failed?"Show decline":"Show receipt"]]
  ];
  if(events[3]?.kind==="Backend"){
    lines[2].pop();
    lines[3]=[[2,2,blocked?"Insufficient funds":"Balance validated"],[2,1,"Return eligibility","reply"]];
  }
  if(events.some(e=>e.label==="Payment session"))lines.splice(4,0,[[1,2,"Prepare payment"],[2,3,"Request payment Link"],[3,2,"Link token","reply"],[2,1,"Ready for approval","reply"]]);
  const recorded=events.map((event):Arrow[]=>{
    if(event.kind==="Webhook")return [[3,2,event.result+" update","notice"],[2,3,"Acknowledge","reply"]];
    if(event.label==="Transfer history")return [[2,3,"Check transfer"],[3,2,event.result,"reply"]];
    if(event.label==="Link session")return lines[0];
    if(event.label==="Account connected")return lines[1];
    if(event.label==="Holdings retrieved")return lines[2];
    if(event.label==="Balance check")return lines[3];
    if(event.label==="Payment session")return lines[4];
    if(event.kind==="SDK")return [[3,1,event.result,"notice"]];
    return [[2,2,"Record "+event.result.toLowerCase()]];
  });
  return <section className="diagram">
    <div className="controls"><b>Step {active+1} of {events.length}</b>
      <button disabled={!active} onClick={()=>choose(active-1)}>← Back</button>
      <button disabled={active===events.length-1} onClick={()=>choose(active+1)}>Next →</button>
    </div>
    <div className="arrowKey"><span>Action</span><span>Reply</span><span>Notification</span>
      <button aria-pressed={all} onClick={()=>expand(!all)}>{all?"Focus step":"Label all arrows"}</button>
    </div>
    <div className="actors">{actors.map(a=><b key={a}>{a}</b>)}</div>
    {events.map((event,i)=><button key={event.label+i} aria-controls="event-details" className={"sequence"+(all||active===i?" labeled":"")} aria-pressed={active===i} onClick={()=>choose(i)}>
      <span className="seqTitle"><Mark event={event}/>{i+1}. {event.label}</span>
      <span className="lanes">
        {(sandbox?recorded:lines)[i].map(([a,b,label,kind],j)=>{
          const tone=event.kind==="Webhook"&&j===2?"good":marker(event)[0];
          return <span className={"message "+tone+" "+(kind||"action")} key={label}
            aria-label={actors[a]+" to "+actors[b]+", "+label}>
              <span className="caption" style={{left:"clamp(21%, "+(10+(a+b)*10)+"%, 79%)"}}>{label}</span>
              <span className={"arrow"+(a>b?" reverse":"")+(a===b?" self":"")}
                style={{left:(10+Math.min(a,b)*20)+"%",width:Math.abs(a-b)*20+"%"}}/>
          </span>
        })}
      </span>
    </button>)}
  </section>
}
