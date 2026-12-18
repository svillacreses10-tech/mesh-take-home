import {useState} from "react";
import type {trace} from "@/lib/activity";
type Trace = ReturnType<typeof trace>;
type Step = Trace["events"][number];
const actors=["Shopper","STRIDE","Mesh","Coinbase"];
type Arrow=[number,number,string,("reply"|"notice")?];
export function marker(event:Step){
  if(event.input.status==="Failed")return ["bad","×","Transfer declined"];
  if(event.result==="Failed")return ["warn","!","Order held"];
  if(event.result==="Blocked")return ["warn","!","Blocked"];
  if(event.result==="Submitted")return ["wait","↑","Submitted"];
  return ["good","✓","Succeeded"];
}
export function Mark({event}:{event:Step}){
  const [tone,icon,text]=marker(event);
  return <span className={"mark "+tone} aria-label={text} title={text}>{icon}</span>;
}
export function Architecture({events,state,active,choose}:Pick<Trace,"events"|"state">&{active:number;choose:(i:number)=>void}){
  const failed=state==="Failed",blocked=state==="Blocked";
  const [all,expand]=useState(false);
  const lines:Arrow[][]=[
    [[0,1,"Start checkout"],[1,2,"Request Link token"],[2,1,"Return Link token","reply"]],
    [[0,2,"Select exchange"],[2,3,"Request access"],[3,2,"Access granted","reply"],[2,1,"Account connected","notice"]],
    [[1,2,"Retrieve holdings"],[2,1,"Holdings returned","reply"]],
    [[1,1,blocked?"Insufficient funds":"Balance validated"]],
    [[0,2,"Authorize payment"],[2,3,"Request transfer"],[2,1,"Transfer pending","notice"]],
    [[3,2,failed?"Withdrawal declined":"Transfer completed","reply"],[2,1,failed?"Transfer failed":"Transfer succeeded","notice"],[1,2,"Received · 200 OK","reply"]],
    [[1,1,failed?"Keep order on hold":"Mark order paid"],[1,0,failed?"Show decline":"Show receipt"]]
  ];
  return <section className="diagram">
    <div className="controls"><b>Step {active+1} of {events.length}</b>
      <button disabled={!active} onClick={()=>choose(active-1)}>← Back</button>
      <button disabled={active===events.length-1} onClick={()=>choose(active+1)}>Next →</button>
    </div>
    <div className="arrowKey"><span>Action</span><span>Reply</span><span>Notification</span>
      <button aria-pressed={all} onClick={()=>expand(!all)}>{all?"Focus step":"Label all arrows"}</button>
    </div>
    <div className="actors">{actors.map(a=><b key={a}>{a}</b>)}</div>
    {events.map((event,i)=><button key={event.action} aria-controls="event-details" className={"sequence"+(all||active===i?" labeled":"")} aria-pressed={active===i} onClick={()=>choose(i)}>
      <span className="seqTitle"><Mark event={event}/>{i+1}. {event.label}</span>
      <span className="lanes">
        {lines[i].map(([a,b,label,kind],j)=>{
          const tone=i===5&&j===2?"good":marker(event)[0];
          return <span className={"message "+tone+" "+(kind||"action")} key={label}
            aria-label={actors[a]+" to "+actors[b]+", "+label}>
              <span className="caption" style={{left:"clamp(21%, "+(12.5+(a+b)*12.5)+"%, 79%)"}}>{label}</span>
              <span className={"arrow"+(a>b?" reverse":"")+(a===b?" self":"")}
                style={{left:(12.5+Math.min(a,b)*25)+"%",width:Math.abs(a-b)*25+"%"}}/>
          </span>
        })}
      </span>
    </button>)}
  </section>
}
