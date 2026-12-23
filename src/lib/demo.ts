import type {Pair,Decision} from "./bag";
import type {Metric,Position} from "./activity";

async function request(path:string,body:Record<string,unknown>){
  const start=performance.now();
  const response=await fetch("/api/mesh/"+path,{
    method:"POST",cache:"no-store",signal:AbortSignal.timeout(12000),
    headers:{"Content-Type":"application/json","X-Stride-Demo":"1"},
    body:JSON.stringify(body)
  });
  const data=await response.json();
  const metric:Metric={ms:Math.round(performance.now()-start),status:response.status};
  if(!response.ok || data.mode!=="mock")throw new Error("The store "+path+" · HTTP "+metric.status+" · "+metric.ms+" ms");
  return {metric,data};
}
export async function session(purpose:"connect"|"payment",items?:Pair[],funded?:boolean){
  const {data,metric}=await request("link",items?{purpose,items,accessToken:funded?"demo-funded":"demo-low"}:{purpose});
  if(typeof data.linkToken!=="string"||!data.linkToken.startsWith("demo-"))throw new Error("Unexpected session");
  if(purpose==="payment" && typeof data.transactionId!=="string")throw new Error("Missing reference");
  return {metric,transactionId:data.transactionId as string|undefined};
}
export async function portfolio(funded:boolean,items:Pair[]){
  const {data,metric}=await request("holdings",{items,accessToken:funded?"demo-funded":"demo-low"});
  const positions:Position[]=data.positions.map(({symbol,amount,marketValue}:Position)=>({symbol,amount,marketValue}));
  return {metric,positions,decision:data.decision as Decision};
}
