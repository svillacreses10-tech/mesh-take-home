import {recordObservation,notificationRows} from "@/server/observations";
import {merchantRows, refreshTransfers} from "@/server/merchant";
import type {Pair} from "@/lib/bag";
import {verifySettlement} from "@/server/settlement";
import {assessCart} from "@/server/cart";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {client,mode} from "@/server/mesh";
import {database,register,receive,validSignature} from "@/server/ledger";
import {rehearse} from "@/server/rehearse";

export const runtime="nodejs";
const connect=z.object({purpose:z.literal("connect")}).strict();
function reply(body:unknown,status=200){
  return Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(req:Request,{params}:{params:Promise<{operation:string}>}){
  const {operation}=await params;
  if(!["check","link","holdings","webhook","status","merchant","observe","console"].includes(operation))return reply({error:"unknown_route"},404);
  const url=new URL(req.url);
  const local=["localhost","127.0.0.1"].includes(url.hostname)&&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get("host")??"");
  // Only explicit mock requests can reach the stateless hosted preview.
  const demo=req.headers.get("x-stride-demo")==="1" && ["link","holdings"].includes(operation);
  if(!demo && process.env.NODE_ENV!=="development")return reply({error:"local_only"},404);
  if(operation!=="webhook"){
    const origin=req.headers.get("origin");
    if(!demo && (!local || origin!==url.protocol+"//"+req.headers.get("host")))
      return reply({error:"local_origin_required"},403);
    if(demo && (!origin || !URL.canParse(origin) || new URL(origin).host!==req.headers.get("host") ||
       req.headers.get("sec-fetch-site")==="cross-site")) return reply({error:"origin_required"},403);
  }
  if(req.headers.get("content-type")?.split(";")[0].trim()!=="application/json")
    return reply({error:"json_required"},415);
  if(Number(req.headers.get("content-length"))>65536)return reply({error:"too_large"},413);
  try{
    if(operation==="check")return reply({mode:"mock",checks:await rehearse()});
    const raw=Buffer.from(await req.arrayBuffer());
    if(raw.length>65536)return reply({error:"too_large"},413);
    const env=demo?{MESH_MODE:"mock"}:process.env;
    const current=mode(env);
    if(operation==="webhook"){
      const secret=process.env.MESH_WEBHOOK_SECRET??"";
      if(!secret.trim())return reply({error:"webhook_disabled"},503);
      const sig=req.headers.get("x-mesh-signature-256");
      if(!validSignature(raw,sig,secret))return reply({error:"signature_invalid"},401);
      const db=database("sandbox");
      try{
        const outcome=receive(db,raw,sig,secret);
        return reply({outcome},outcome==="invalid"?400:outcome==="mismatch"?409:200);
      }finally{db.close()}
    }
    let body:unknown;
    try{body=JSON.parse(raw.toString("utf8"))}catch{return reply({error:"invalid_json"},400)}
    const visitor=req.headers.get("cookie")?.match(/(?:^|;\s*)stride_user=([\w-]+)/)?.[1]??"";
    if(operation==="observe" || operation==="console"){
      const db=database("sandbox");
      try{
        if(operation==="observe"){
          const saved=recordObservation(db,body,visitor);
          return reply({saved},saved?200:400);
        }
        const observations=db.prepare("SELECT data FROM observations").all().map(r=>JSON.parse(String(r.data)));
        return reply({rows:merchantRows(db),observations,notifications:notificationRows(db)});
      }finally{db.close()}
    }
    if(operation==="merchant"){
      const input=z.object({refresh:z.boolean()}).strict().safeParse(body);
      if(!input.success)return reply({error:"invalid_request"},400);
      const db=database("sandbox");
      try{
        const issues=input.data.refresh ? await refreshTransfers(db,process.env) : 0;
        return reply({rows:merchantRows(db),issues});
      }finally{db.close()}
    }
    if(operation==="status"){
      const input=z.object({transactionId:z.uuid(),firstCheck:z.boolean().optional()}).strict().safeParse(body);
      if(!input.success)return reply({error:"invalid_reference"},400);
      const shopper=z.uuid().safeParse(req.headers.get("cookie")?.match(/(?:^|;\s*)stride_user=([\w-]+)/)?.[1]);
      if(!shopper.success)return reply({error:"order_not_found"},404);
      const db=database("sandbox");
      try{
        // Give the signed callback one polling interval before querying Mesh history.
        if(input.data.firstCheck && process.env.MESH_WEBHOOK_SECRET?.trim()){
          const order=db.prepare("SELECT state FROM attempts WHERE id=? AND shopper=?").get(input.data.transactionId,shopper.data);
          if(order && ["Created","Pending"].includes(String(order.state)))return reply({status:"pending"});
        }
        const status=await verifySettlement(db,input.data.transactionId,shopper.data,process.env);
        return status ? reply({status}) : reply({error:"order_not_found"},404);
      }finally{db.close()}
    }
    const sandboxConnect = !demo && operation === "link" &&
      connect.extend({mode:z.literal("sandbox")}).strict().safeParse(body).success;
    const sandboxHoldings = !demo && operation === "holdings" && req.headers.get("x-stride-sandbox") === "1";
    // Explicit local SDK preview permits submission without a webhook. Never settle from a browser callback.
    const sandboxPayment = !demo && operation === "link" && req.headers.get("x-stride-sandbox") === "1"
      && z.object({purpose:z.literal("payment")}).safeParse(body).success;
    const selected = sandboxConnect || sandboxHoldings || sandboxPayment ? "sandbox" : current;
    const api=client(selected === "sandbox" ? {...process.env,MESH_MODE:"sandbox"} : env);
    let blockedId:string|undefined;
    let cents:number|undefined;
    let items:Pair[]|undefined;
    if(operation==="holdings" || (!sandboxConnect && !connect.safeParse(body).success)){
      const cart=await assessCart(api,selected,operation==="holdings"?"holdings":"payment",body);
      if(!cart)return reply({error:"invalid_cart"},400);
      const {positions,decision}=cart;
      items=cart.items;
      if(selected==="sandbox" && !decision.eligible){
        const db=database("sandbox");
        blockedId="CHK-"+randomUUID();
        try{register(db,blockedId,visitor,cart.cents,items,true)}finally{db.close()}
      }
      if(operation==="holdings")return reply({mode:selected,positions,decision,blockedId});
      if(!decision.eligible)return reply({error:"insufficient_usdc"},409);
      cents=cart.cents;
    }
    const existing=req.headers.get("cookie")?.match(/(?:^|;\s*)stride_user=([\w-]+)/)?.[1];
    const user=z.uuid().safeParse(existing).success?existing!:randomUUID();
    const id=cents!==undefined?randomUUID():undefined;
    if(id && !sandboxPayment && selected==="sandbox" && !process.env.MESH_WEBHOOK_SECRET?.trim())
      return reply({error:"webhook_secret_missing"},503);
    const linkToken=await api.link(user,id,cents===undefined?undefined:cents/100);
    if(demo)return reply({mode:current,linkToken,transactionId:id});
    if(id && cents!==undefined){
      const db=database(selected);
      try{register(db,id,user,cents,items)}finally{db.close()}
    }
    const response=reply({mode:selected,linkToken,transactionId:id});
    response.headers.set("Set-Cookie","stride_user="+user+"; Path=/api/mesh; HttpOnly; SameSite=Strict; Max-Age=86400");
    return response;
  }catch(err){
    const code=err instanceof Error?err.message:"";
    if(["invalid_mode","invalid_provider","credentials_missing"].includes(code))return reply({error:code},503);
    if(code==="invalid_demo_account")return reply({error:code},400);
    return reply({error:"integration_unavailable"},502);
  }
}
