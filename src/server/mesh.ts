import { randomUUID } from "node:crypto";
import { z } from "zod";
import {linkBody} from "../lib/link.ts";
export {ethereumId,linkBody} from "../lib/link.ts";
import { meshOrigin } from "./sandbox.ts";

export type Env = Record<string,string|undefined>;
export function mode(env:Env) {
  const value=env.MESH_MODE ?? "mock";
  if(value!=="mock" && value!=="sandbox") throw new Error("invalid_mode");
  return value;
}
const linkResponse=z.object({status:z.literal("ok"),content:z.object({linkToken:z.string().min(1)})});
export const coinbaseType=z.enum(["coinbase","sandboxCoinbase"]);
export type CoinbaseType=z.infer<typeof coinbaseType>;
const holdingsResponse=z.object({status:z.literal("ok"),content:z.object({
  status:z.literal("succeeded"),type:coinbaseType.optional(),
  cryptocurrencyPositions:z.array(z.object({
    symbol:z.string().min(1),amount:z.number(),marketValue:z.number().nullish()
  }))
})});

export function client(env:Env,send:typeof fetch=fetch) {
  const mock=mode(env)==="mock";
  const id=env.MESH_CLIENT_ID?.trim(),secret=env.MESH_SANDBOX_API_KEY?.trim();
  if(!mock && (!id || !secret))throw new Error("credentials_missing");
  const provider=env.MESH_COINBASE_INTEGRATION_ID?.trim();
  if(!mock && provider && !z.uuid().safeParse(provider).success)throw new Error("invalid_provider");
  async function post(path:string,data:unknown) {
    const response=await send(meshOrigin+path,{
      method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000),
      headers:{"Content-Type":"application/json","X-Client-Id":id!,"X-Client-Secret":secret!},
      body:JSON.stringify(data)
    });
    if(!response.ok)throw new Error("mesh_http_error");
    return response.json();
  }
  return {
    async link(userId:string,transactionId?:string,amount?:number){
      // Mesh sandbox catalog: preselect sandboxCoinbase only for the payment Link.
      const paymentProvider=transactionId?"721a5035-029f-4e05-bf3c-009da2fe381b":undefined;
      const body=linkBody(userId,transactionId,mock?undefined:provider||paymentProvider,amount);
      const raw=mock?{status:"ok",content:{linkToken:"demo-"+randomUUID()}}:
        await post("/api/v1/linktoken",body);
      return linkResponse.parse(raw).content.linkToken;
    },
    async holdings(authToken:string,type:CoinbaseType="coinbase"){
      if(mock && !["demo-funded","demo-low"].includes(authToken))throw new Error("invalid_demo_account");
      const usdc=authToken==="demo-low"?20:250;
      const raw=mock?{status:"ok",content:{status:"succeeded",type:"coinbase",cryptocurrencyPositions:[
        {symbol:"USDC",amount:usdc,marketValue:usdc},
        ...(usdc===20?[]:[{symbol:"ETH",amount:0.5,marketValue:1250},
        {symbol:"BTC",amount:0.05,marketValue:3500}])
      ]}}:await post("/api/v1/holdings/get",{authToken,type,includeMarketValue:true});
      const content=holdingsResponse.parse(raw).content;
      return content.cryptocurrencyPositions;
    }
  };
}
