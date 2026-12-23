export const sdkNames=["integrationSelected","integrationOAuthStarted","integrationConnected","transferStarted","transferPreviewed","transferMfaRequired","transferInitiated","transferExecuted","transferCompleted","transferDeclined"] as const;
export type Metrics={sdk?:string[];connect:number;holdings:number;available:number;assets:number;payment?:number};
export type Notice={id:string;reference:string;status:string;at:number};
export type Observation=Metrics & {result?:"submitted"|"closed"|"unknown"};
export function observe(id:string,metrics:Metrics,result?:Observation["result"]){
  // Only counts, timings and normalized outcomes. Never send an SDK payload.
  void fetch("/api/mesh/observe",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({id,...metrics,result}),keepalive:true}).catch(()=>{});
}
