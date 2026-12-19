import {checkout} from "@/lib/checkout";
import {sizes,colors,cost} from "@/lib/bag";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {client,mode} from "@/server/mesh";
import {database,register,receive,validSignature} from "@/server/ledger";
import {rehearse} from "@/server/rehearse";

export const runtime="nodejs";
const link=z.object({purpose:z.enum(["connect","payment"])}).strict();
const cart=z.object({
  accessToken:z.enum(["demo-funded","demo-low"]),
  items:z.array(z.object({size:z.number().refine(n=>sizes.includes(n)),color:z.int().min(0).max(colors.length-1),qty:z.int().positive().max(1000000)}).strict()).min(1).max(colors.length*sizes.length)
}).strict();
const holdings=z.object({accessToken:z.string().min(1).max(16384)}).strict();
function reply(body:unknown,status=200){
  return Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(req:Request,{params}:{params:Promise<{operation:string}>}){
  const {operation}=await params;
  if(!["check","link","holdings","webhook"].includes(operation))return reply({error:"unknown_route"},404);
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
      if(current!=="sandbox"||!secret.trim())return reply({error:"webhook_disabled"},503);
      const sig=req.headers.get("x-mesh-signature-256");
      if(!validSignature(raw,sig,secret))return reply({error:"signature_invalid"},401);
      const db=database(current);
      try{
        const outcome=receive(db,raw,sig,secret);
        return reply({outcome},outcome==="invalid"?400:outcome==="mismatch"?409:200);
      }finally{db.close()}
    }
    let body:unknown;
    try{body=JSON.parse(raw.toString("utf8"))}catch{return reply({error:"invalid_json"},400)}
    const api=client(env);
    let amount:number|undefined;
    if(demo&&(operation==="holdings"||body && typeof body==="object" && "purpose" in body && body.purpose==="payment")){
      const parsed=(operation==="holdings"?cart:cart.extend({purpose:z.literal("payment")})).safeParse(body);
      if(!parsed.success)return reply({error:"invalid_cart"},400);
      const positions=await api.holdings(parsed.data.accessToken);
      const available=positions.find(p=>p.symbol==="USDC")?.amount??0;
      amount=cost(parsed.data.items)/100;
      const decision={available,amount,eligible:available>=amount,shortfall:Math.max(0,amount-available)};
      if(operation==="holdings")return reply({mode:current,positions,decision});
      if(!decision.eligible)return reply({error:"insufficient_usdc"},409);
      body={purpose:"payment"};
    }
    if(operation==="holdings"){
      const input=holdings.safeParse(body);
      if(!input.success)return reply({error:"invalid_holdings_input"},400);
      return reply({mode:current,positions:await api.holdings(input.data.accessToken)});
    }
    const input=link.safeParse(body);
    if(!input.success)return reply({error:"invalid_link_input"},400);
    const existing=req.headers.get("cookie")?.match(/(?:^|;\s*)stride_user=([\w-]+)/)?.[1];
    const user=z.uuid().safeParse(existing).success?existing!:randomUUID();
    const id=input.data.purpose==="payment"?randomUUID():undefined;
    if(id && current==="sandbox" && !process.env.MESH_WEBHOOK_SECRET?.trim())
      return reply({error:"webhook_secret_missing"},503);
    const linkToken=await api.link(user,id,amount);
    if(demo)return reply({mode:current,linkToken,transactionId:id});
    if(id){
      const db=database(current);
      try{register(db,id,user,amount===undefined?checkout.priceCents:amount*100)}finally{db.close()}
    }
    const response=reply({mode:current,linkToken,transactionId:id});
    response.headers.set("Set-Cookie","stride_user="+user+"; Path=/api/mesh; HttpOnly; SameSite=Strict; Max-Age=86400");
    return response;
  }catch(err){
    const code=err instanceof Error?err.message:"";
    if(["invalid_mode","invalid_provider","credentials_missing"].includes(code))return reply({error:code},503);
    if(code==="invalid_demo_account")return reply({error:code},400);
    return reply({error:"integration_unavailable"},502);
  }
}
