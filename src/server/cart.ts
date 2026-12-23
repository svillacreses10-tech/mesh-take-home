import {z} from "zod";
import {products,colors,cost,sizes,maxPerLine} from "../lib/bag.ts";
import {coinbaseType,type client} from "./mesh.ts";

const demoToken=z.enum(["demo-funded","demo-low"]);
const account=z.object({accessToken:demoToken}).strict();
const sandboxAccount=z.object({
  accessToken:z.string().min(1).max(16384).refine(value=>
    value.trim()===value && !demoToken.safeParse(value).success),
  type:coinbaseType.default("coinbase")
}).strict();

const items=z.array(z.object({
  product:z.enum(products.map(p=>p.id)).optional(),
  size:z.number().refine(n=>sizes.includes(n)),
  color:z.int().min(0).max(colors.length-1),
  qty:z.int().positive().max(maxPerLine)
}).strict().refine(p=>!p.product||products[p.color]?.id===p.product)).min(1).max(colors.length*sizes.length)
  .refine(lines=>new Set(lines.map(p=>[p.product,p.color].join("-")+"-"+p.size)).size===lines.length);

// The only outputs are allowlisted positions and the server's pricing decision.
export async function assessCart(api:ReturnType<typeof client>,mode:"mock"|"sandbox",
  operation:"holdings"|"payment",body:unknown){
  const credentials=mode==="sandbox"?sandboxAccount:account;
  const cart=credentials.extend({items});
  const schema=operation==="payment"?cart.extend({purpose:z.literal("payment")}):cart;
  const input=schema.safeParse(body);
  if(!input.success)return null;
  const data=input.data;
  const type="type" in data?coinbaseType.parse(data.type):"coinbase";
  const positions=await api.holdings(data.accessToken,type);
  const available=positions.find(position=>position.symbol==="USDC")?.amount??0;
  const cents=cost(data.items);
  const amount=cents/100;
  const decision={available,amount,eligible:available>=amount,shortfall:Math.max(0,amount-available)};
  return {positions,decision,cents,items:data.items};
}
