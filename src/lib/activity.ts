import {productOf,type Pair,type Decision} from "./bag.ts";
import {linkBody} from "./link.ts";
export type Metric={ms:number;status:number};
export type Position={symbol:string;amount:number;marketValue:number};
export type Evidence={decision?:Decision;connect:Metric;holdings:Metric;positions:Position[];payment?:Metric;transactionId?:string};
export const key = "stride.demo.activity.v3";
export const delay = 10000;
export type Result = "Confirmed" | "Blocked" | "Failed";
export type Entry = {
  id: string;
  items?:Pair[];
  evidence?:Evidence;
  created: number;
  result: Result;
  size: number;
  color: number;
  variant: string;
  cents: number;
};
export type SandboxEntry = {
  sandbox:true; verification?:string; id:string; created:number; items?:Pair[]; cents:number;
  result:Result | "Pending";
};
export type MerchantEntry=Entry | SandboxEntry;
export function statusOf(entry: MerchantEntry, now: number) {
  if ("sandbox" in entry) return entry.result;
  return entry.result !== "Blocked" && now < entry.created + delay ? "Pending" : entry.result;
}
export function totals(entries: MerchantEntry[], now: number) {
  const stats = {Confirmed:0, Pending:0, Failed:0, Blocked:0, cents:0};
  for (const entry of entries) {
    const state = statusOf(entry, now);
    stats[state]++;
    if (state === "Confirmed") stats.cents += entry.cents;
  }
  return stats;
}
export function historyRows(): Entry[] {
  const json = localStorage.getItem(key);
  return json ? JSON.parse(json) : [];
}
export function logAttempt(items:Pair[],result:Result,evidence:Evidence) {
  const entry:Entry = {
    items, size:items[0].size,color:items[0].color, evidence, variant:productOf(items[0]).color, cents:evidence.decision!.amount*100, result, created:Date.now(),
    id:(result==="Blocked"?"CHK-":"STR-")+crypto.randomUUID().slice(0,8).toUpperCase()
  };
  localStorage.setItem(key, JSON.stringify([entry,...historyRows()]));
  return entry;
}

// Only build examples from allowed fields. Never dump stored objects or SDK payloads.
export function trace(entry: Entry, now: number) {
  const state = statusOf(entry, now);
  const blocked = state === "Blocked";
  const amount = entry.cents / 100;
  const data=entry.evidence;
  const positions=data?.positions.map(({symbol,amount,marketValue})=>({symbol,amount,marketValue}))??[{symbol:"USDC",amount:blocked?20:250,marketValue:blocked?20:250}];
  const balance=positions.find(p=>p.symbol==="USDC")!.amount;
  const ref = data?.transactionId??entry.id;
  const source = "Coinbase";
  const asset = "USDC";
  const events: {
    local?:{path:string;ms:number;status:number}; label:string; kind:string; action:string; result:string;
    input:Record<string,unknown>; output:Record<string,unknown>;
  }[] = [];
  function add(label:string,kind:string,action:string,result:string,
    input:Record<string,unknown>,output:Record<string,unknown>,metric?:Metric){
    const local=metric?{path:"POST /api/mesh/"+(action.endsWith("/get")?"holdings":"link"),ms:metric.ms,status:metric.status}:undefined;
    events.push({local,label,kind,action,result,input,output});
  }
  function link(label:string,metric?:Metric,transactionId?:string){
    add(label,"API","POST /api/v1/linktoken","200 OK",linkBody("[redacted]",transactionId,undefined,amount),
      {status:"ok",content:{linkToken:"[redacted]"}},metric);
  }
  link("Link session",data?.connect);
  add("Account connected","SDK","onIntegrationConnected","Connected",
    {source},{accessToken:{brokerType:"coinbase",accountTokens:[{accessToken:"[redacted]"}]}});
  add("Holdings retrieved","API","POST /api/v1/holdings/get","200 OK",
    {authToken:"[redacted]",type:"coinbase",includeMarketValue:true},
    {status:"ok",content:{type:"coinbase",status:"succeeded",cryptocurrencyPositions:positions}},data?.holdings);
  add("Balance check",data?.decision?"Backend":"App","validateBalance",blocked?"Blocked":"Passed",
    {asset,amount,available:balance},data?.decision?{eligible:data.decision.eligible,shortfall:data.decision.shortfall}:blocked?{reason:"INSUFFICIENT_USDC",shortfall:amount-balance}:{eligible:true});
  if(!blocked){
    if(data?.payment)link("Payment session",data.payment,ref);
    add("Payment submitted","SDK","onTransferFinished","Submitted",
      {transactionId:ref,asset,amount,network:"Ethereum"},{status:"Pending"});
    if(state!=="Pending"){
      const failed=state==="Failed";
      add("Transfer update","Webhook","POST /api/mesh/webhook","200 OK",
        {EventId:"demo-"+entry.id,TransactionId:ref,TransferStatus:failed?"Failed":"Succeeded",
          Chain:"Ethereum",Token:asset,SourceAccountProvider:source,...(failed?{}:{DestinationAmount:amount})},
        {received:true,orderStatus:state});
      add(failed?"Payment failed":"Order confirmed","App","reconcilePayment",state,
        {transactionId:ref,amount,asset},{fulfill:!failed,confirmedVolumeAdded:failed?0:amount});
    }
  }
  const message = {
    Blocked:"The account was "+(amount-balance)+" USDC short. No transfer was submitted. Reduce the order or use another account.",
    Failed:"Simulated withdrawal limit exceeded. Coinbase declined the transfer despite sufficient funds. The order remains unfulfilled.",
    Pending:"Waiting for a transfer update. Keep the order on hold and avoid a second payment.",
    Confirmed:"The transfer succeeded. The order and merchant total both reflect the "+amount+" USDC payment."
  }[state];
  return {events,message,state};
}
