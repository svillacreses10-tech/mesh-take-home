export const key = "stride.demo.activity.v3";
export const delay = 5000;
export type Result = "Confirmed" | "Blocked" | "Failed";
export type Entry = {
  id: string;
  created: number;
  result: Result;
  size: number;
  color: number;
  variant: string;
  cents: number;
};
export function statusOf(entry: Entry, now: number) {
  return entry.result !== "Blocked" && now < entry.created + delay ? "Pending" : entry.result;
}
export function totals(entries: Entry[], now: number) {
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
export function logAttempt(pair:{size:number;color:number},variant:string,cents:number,result:Result) {
  const entry:Entry = {
    ...pair, variant, cents, result, created:Date.now(),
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
  const balance = blocked ? 20 : 250;
  const ref = entry.id;
  const source = "Coinbase";
  const asset = "USDC";
  const events: {
    label:string; kind:string; action:string; result:string;
    input:Record<string,unknown>; output:Record<string,unknown>;
  }[] = [];
  function add(label:string,kind:string,action:string,result:string,
    input:Record<string,unknown>,output:Record<string,unknown>){
    events.push({label,kind,action,result,input,output});
  }
  add("Link session","API","POST /demo/link","200 OK",
    {source,mode:"connect"},{linkToken:"[redacted]"});
  add("Account connected","SDK","onIntegrationConnected","Connected",
    {source},{source,accessToken:"[redacted]"});
  add("Holdings retrieved","API","POST /demo/holdings","200 OK",
    {source,authToken:"[redacted]"},{asset,available:balance});
  add("Balance check","App","validateBalance",blocked?"Blocked":"Passed",
    {asset,amount,available:balance},blocked?{reason:"INSUFFICIENT_USDC",shortfall:amount-balance}:{eligible:true});
  if(!blocked){
    add("Payment submitted","SDK","onTransferFinished","Submitted",
      {transactionId:ref,asset,amount,network:"Ethereum"},{status:"Pending"});
    if(state!=="Pending"){
      const failed=state==="Failed";
      add("Transfer update","Webhook","POST /demo/webhook","200 OK",
        {transactionId:ref,status:failed?"Failed":"Succeeded",...(failed?{reason:"DEMO_WITHDRAWAL_LIMIT"}:{})},
        {received:true,orderStatus:state});
      add(failed?"Payment failed":"Order confirmed","App","reconcilePayment",state,
        {transactionId:ref,amount,asset},{fulfill:!failed,confirmedVolumeAdded:failed?0:amount});
    }
  }
  const message = {
    Blocked:"The account was "+(amount-balance)+" USDC short. No transfer was submitted. Ask the shopper to switch accounts.",
    Failed:"Simulated withdrawal limit exceeded. Coinbase declined the transfer despite sufficient funds. The order remains unfulfilled.",
    Pending:"Waiting for a transfer update. Keep the order on hold and avoid a second payment.",
    Confirmed:"The transfer succeeded. The order and merchant total both reflect the "+amount+" USDC payment."
  }[state];
  return {events,message,state};
}
