import type {SandboxEntry,trace} from "./activity.ts";
import type {Notice,Observation} from "./observations.ts";

export type Step = ReturnType<typeof trace>["events"][number] & {
  summary?:string; at?:number;
};
export function sandboxTrace(row:SandboxEntry, metrics:Observation|undefined, notifications:Notice[]){
  const events:Step[]=[];
  const names=[...new Set(metrics?.sdk??[])];
  const amount=row.cents/100;
  const state=row.result;
  const ref=row.id;
  const matched=notifications.filter(n=>n.reference===ref).reverse();
  const blocked=state==="Blocked";
  const message={
    Blocked:"Checkout stopped before submission because available USDC was insufficient.",
    Pending:"Mesh reported a pending transfer. Confirmed volume is unchanged.",
    Confirmed:"Mesh verified "+amount+" USDC on Ethereum. This sandbox payment counts once toward confirmed volume.",
    Failed:"Mesh reported a failed transfer. Confirmed volume is unchanged."
  }[state];
  if(metrics){
    const local=(path:string,ms:number)=>({path:"POST /api/mesh/"+path,status:200,ms});
    events.push(
      {label:"Link session",kind:"API",action:"POST /api/v1/linktoken",result:"Ready",local:local("link",metrics.connect),
        input:{purpose:"connect"},output:{sessionReady:true},summary:"The local checkout received a sandbox Link session."},
      {label:"Account connected",kind:"SDK",action:"onIntegrationConnected",result:"Connected",
        input:{provider:"Coinbase"},output:{connected:true,events:metrics.sdk?names.filter(name=>name.startsWith("integration")):undefined},summary:"The SDK returned a Coinbase connection. No credentials are displayed."},
      {label:"Holdings retrieved",kind:"API",action:"POST /api/v1/holdings/get",result:"Retrieved",local:local("holdings",metrics.holdings),
        input:{provider:"Coinbase"},output:{positions:metrics.assets,availableUSDC:metrics.available},summary:"Mesh returned the connected account’s crypto positions."},
      {label:"Balance check",kind:"Backend",action:"assessCart",result:blocked?"Blocked":"Eligible",
        input:{available:metrics.available,amount},output:{eligible:!blocked,shortfall:Math.max(0,amount-metrics.available)},summary:blocked?message:"The backend checked the full bag against available USDC before fees."});
    if(metrics.payment!==undefined)events.push({label:"Payment session",kind:"API",action:"POST /api/v1/linktoken",result:"Ready",
      local:local("link",metrics.payment),input:{amount,symbol:"USDC",network:"Ethereum"},output:{reference:ref},
      summary:"The store rechecked the balance and prepared a payment session for this order."});
    if(metrics.result==="submitted")events.push({label:"Payment submitted",kind:"SDK",action:"onTransferFinished",result:"Submitted",
      input:{amount,asset:"USDC"},output:{submitted:true,events:metrics.sdk?names.filter(name=>name.startsWith("transfer")):undefined},summary:"The SDK reported submission. The store verifies settlement separately."});
    if(metrics.result==="unknown")events.push({label:"Submission unverified",kind:"SDK",action:"Mesh Link",result:"Unknown",
      input:{reference:ref},output:{verified:false},summary:"The browser could not verify the submission. Check the server result."});
  }
  for(const n of matched)events.push({
    label:"Transfer "+n.status.toLowerCase(),kind:"Webhook",action:"POST /api/mesh/webhook",result:n.status,at:n.at,
    input:{EventId:n.id,TransactionId:ref,TransferStatus:n.status,Timestamp:n.at/1000},
    output:{signatureVerified:true,matched:true},summary:"The store verified the signature and matched this notification to the order. Each event ID is counted once."
  });
  if(row.verification?.includes("history"))events.push({label:"Transfer history",kind:"API",action:"GET /api/v1/transfers/managed/mesh",result:state,
    input:{clientTransactionId:ref},output:{status:state},summary:"The store checked the transfer in Mesh’s sandbox history."});
  events.push({label:blocked?"Checkout blocked":state==="Confirmed"?"Order confirmed":"Payment "+state.toLowerCase(),kind:"App",action:"The store ledger",result:state,
    input:{reference:ref,amount,asset:"USDC"},output:{status:state,confirmedVolumeAdded:state==="Confirmed"?amount:0},summary:message});
  return {events,message,state};
}

export function notificationSummary(order:SandboxEntry, notices:Notice[]){
  if(order.result==="Blocked")return "No webhooks expected. The balance check stopped checkout before payment submission.";
  if(order.verification?.includes("history") && order.result!=="Pending" &&
    !notices.some(n=>n.status==="Succeeded"||n.status==="Failed")){
    return "The store verified the outcome through Mesh transfer history (polling). No final webhook has been recorded.";
  }
  if(order.result==="Pending")return notices.length
    ?"The transfer is pending. Waiting for a final update from Mesh."
    :"Waiting for a transfer update. Mesh may send the final status first.";
  return notices.length?"Select a signed update to inspect it in this order’s timeline.":"No signed webhook was recorded for this order.";
}
