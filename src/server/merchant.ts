import type {DatabaseSync} from "node:sqlite";
import type {SandboxEntry} from "../lib/activity.ts";
import type {Env} from "./mesh.ts";
import {verifySettlement} from "./settlement.ts";

const statuses = {Succeeded:"Confirmed", Failed:"Failed", Pending:"Pending", Blocked:"Blocked"} as const;

export function merchantRows(db:DatabaseSync): SandboxEntry[] {
  // A Link session alone is not evidence that the shopper submitted a transfer.
  const rows = db.prepare(`SELECT id,expected_cents,state,created,items,verification FROM attempts
    WHERE state IN ('Succeeded','Failed','Pending','Blocked') ORDER BY rowid DESC`).all();
  return rows.map(row => ({
    sandbox:true,
    id:String(row.id),
    verification:row.state==="Blocked" ? undefined : row.verification==="webhook" ? "Signed webhook" :
      row.verification==="both" ? "Transfer history + signed webhook" : "Transfer history",
    cents:Number(row.expected_cents),
    result:statuses[row.state as keyof typeof statuses],
    created:Number(row.created),
    items:typeof row.items==="string" ? JSON.parse(row.items) : undefined,
  }));
}

export async function refreshTransfers(db:DatabaseSync, env:Env, send:typeof fetch=fetch) {
  const orders=db.prepare(`SELECT id,shopper FROM attempts WHERE state IN ('Pending','Created')
    ORDER BY state DESC,rowid DESC LIMIT 12`).all();
  let issues=0;
  for(let i=0;i<orders.length;i+=3){
    await Promise.all(orders.slice(i,i+3).map(async order=>{
      try{
        const status=await verifySettlement(db,String(order.id),String(order.shopper),env,send);
        if(status==="unverified")issues++;
      }catch{issues++}
    }));
  }
  return issues;
}
