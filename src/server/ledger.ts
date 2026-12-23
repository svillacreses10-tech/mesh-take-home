import {createHmac,timingSafeEqual} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {mkdirSync} from "node:fs";
import {z} from "zod";
import type {Pair} from "../lib/bag.ts";
import {checkout} from "../lib/checkout.ts";

export function validSignature(raw:Uint8Array,header:string|null,secret:string){
  if(!secret.trim() || !header || !/^[A-Za-z0-9+/]{43}=$/.test(header))return false;
  const expected=createHmac("sha256",secret).update(raw).digest("base64");
  return timingSafeEqual(Buffer.from(expected),Buffer.from(header));
}
const event=z.object({
  EventId:z.string().min(1),TransactionId:z.string().min(1),TransferId:z.string().min(1),
  UserId:z.string().min(1),Timestamp:z.number().int().nonnegative(),
  TransferStatus:z.enum(["Pending","Succeeded","Failed"]),
  Chain:z.string(),Token:z.string(),DestinationAddress:z.string(),
  DestinationAmount:z.number().nullish(),SourceAccountProvider:z.string()
});
export function database(storage:"mock"|"sandbox"|"memory"){
  if(storage!=="memory")mkdirSync("data",{recursive:true});
  const db=new DatabaseSync(storage==="memory"?":memory:":"data/"+storage+".sqlite");
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS attempts(
      id TEXT PRIMARY KEY, shopper TEXT NOT NULL, transfer TEXT UNIQUE, expected_cents INTEGER NOT NULL,
      state TEXT NOT NULL DEFAULT 'Created', updated INTEGER NOT NULL DEFAULT -1);
    CREATE TABLE IF NOT EXISTS deliveries(id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS notifications(event TEXT PRIMARY KEY,reference TEXT,status TEXT,stamp INTEGER);
    CREATE TABLE IF NOT EXISTS observations(id TEXT PRIMARY KEY,data TEXT);`);
  ensureAmountColumn(db);
  const columns=db.prepare("PRAGMA table_info(attempts)").all().map(col=>col.name);
  if(!columns.includes("items")) db.exec("ALTER TABLE attempts ADD COLUMN items TEXT");
  if(!columns.includes("created")) db.exec("ALTER TABLE attempts ADD COLUMN created INTEGER");
  if(!columns.includes("verification")) db.exec("ALTER TABLE attempts ADD COLUMN verification TEXT");
  return db;
}
export function ensureAmountColumn(db:DatabaseSync){
  // Before v0.5.4 every registered payment was for one $50 pair.
  if(!db.prepare("PRAGMA table_info(attempts)").all().some(col=>col.name==="expected_cents")){
    db.exec("ALTER TABLE attempts ADD COLUMN expected_cents INTEGER NOT NULL DEFAULT 5000");
  }
}
export function register(db:DatabaseSync,id:string,user:string,expectedCents:number,items?:Pair[],blocked=false){
  if(!Number.isSafeInteger(expectedCents)||expectedCents<=0)throw new Error("invalid_amount");
  db.prepare("INSERT INTO attempts(id,shopper,expected_cents,items,created,state) VALUES (?,?,?,?,?,?)")
    .run(id,user,expectedCents,items ? JSON.stringify(items) : null,Date.now(),blocked?"Blocked":"Created");
}
export function receive(db:DatabaseSync,raw:Uint8Array,header:string|null,secret:string){
  if(!validSignature(raw,header,secret))return "unauthorized";
  let input:unknown;
  try{input=JSON.parse(Buffer.from(raw).toString("utf8"))}catch{return "invalid"}
  const parsed=event.safeParse(input);
  if(!parsed.success)return "invalid";
  const e=parsed.data;
  db.exec("BEGIN IMMEDIATE");
  try{
    const result=apply(db,e);
    db.exec("COMMIT");
    return result;
  }catch(error){db.exec("ROLLBACK");throw error}
}
function apply(db:DatabaseSync,e:z.infer<typeof event>){
  if(db.prepare("SELECT id FROM deliveries WHERE id=?").get(e.EventId))return "duplicate";
  const row=db.prepare("SELECT * FROM attempts WHERE id=?").get(e.TransactionId);
  if(!row || row.state==="Blocked" || row.shopper!==e.UserId || (row.transfer && row.transfer!==e.TransferId)
    || e.Token!==checkout.asset || e.Chain.toLowerCase()!==checkout.network.toLowerCase()
    || !["coinbase","sandboxcoinbase"].includes(e.SourceAccountProvider.toLowerCase())
    || e.DestinationAddress.toLowerCase()!==checkout.destination.toLowerCase()
    || (e.TransferStatus==="Succeeded" && e.DestinationAmount!==Number(row.expected_cents)/100)
    || db.prepare("SELECT id FROM attempts WHERE transfer=? AND id<>?").get(e.TransferId,e.TransactionId))
    return "mismatch";
  db.prepare("INSERT INTO deliveries VALUES (?)").run(e.EventId);
  db.prepare("INSERT OR IGNORE INTO notifications VALUES(?,?,?,?)").run(e.EventId,e.TransactionId,e.TransferStatus,e.Timestamp);
  if(row.state==="Succeeded" && e.TransferStatus==="Succeeded"){
    db.prepare("UPDATE attempts SET verification='both' WHERE id=? AND COALESCE(verification,'history')='history'").run(e.TransactionId);
    return "ignored";
  }
  if(row.state==="Succeeded" || e.Timestamp<Number(row.updated)
    || (e.TransferStatus==="Pending" && row.state==="Failed")
    || (e.Timestamp===row.updated && row.state!=="Pending"))return "ignored";
  db.prepare("UPDATE attempts SET transfer=?, state=?, updated=?, verification='webhook' WHERE id=?")
    .run(e.TransferId,e.TransferStatus,e.Timestamp,e.TransactionId);
  return "accepted";
}
