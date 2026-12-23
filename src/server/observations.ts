import {sdkNames} from "../lib/observations.ts";
import {z} from "zod";
import type {DatabaseSync} from "node:sqlite";

const metric=z.number().int().nonnegative().max(3600000);
export const observation=z.object({
  id:z.string().regex(/^(CHK-)?[a-f0-9-]{36}$/),
  sdk:z.array(z.enum(sdkNames)).max(32).optional(),
  connect:metric, holdings:metric, available:z.number().nonnegative(),
  assets:z.number().int().nonnegative(), payment:metric.optional(),
  result:z.enum(["submitted","closed","unknown"]).optional()
}).strict();

export function recordObservation(db:DatabaseSync,body:unknown,user:string){
  const parsed=observation.safeParse(body);
  if(!parsed.success||!user)return false;
  const value=parsed.data;
  const row=db.prepare("SELECT state FROM attempts WHERE id=? AND shopper=?").get(value.id,user);
  if(!row)return false;
  db.prepare("INSERT INTO observations(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data")
    .run(value.id,JSON.stringify(value));
  return true;
}

export function notificationRows(db:DatabaseSync){
  return db.prepare("SELECT event,reference,status,stamp FROM notifications ORDER BY stamp DESC,rowid DESC").all().map(n=>({
    id:String(n.event),reference:String(n.reference),status:String(n.status),at:Number(n.stamp)*1000
  }));
}
