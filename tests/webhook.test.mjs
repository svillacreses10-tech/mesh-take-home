import test from "node:test";
import assert from "node:assert/strict";
import {createHmac,randomUUID} from "node:crypto";
import {once} from "node:events";
import {receiver} from "../scripts/webhook.mjs";
import {database,register} from "../src/server/ledger.ts";
import {verifySettlement} from "../src/server/settlement.ts";
import {merchantRows} from "../src/server/merchant.ts";
import {totals} from "../src/lib/activity.ts";
import {checkout} from "../src/lib/checkout.ts";

async function fixture(t,secret=randomUUID()){
  const db=database("memory");
  register(db,"order","buyer",10000);
  const server=receiver(db,secret);
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>{server.close();db.close()});
  const base="http://127.0.0.1:"+server.address().port;
  async function deliver(patch={},tamper=false){
    const body=JSON.stringify({EventId:"one",TransferId:"transfer",TransactionId:"order",
      UserId:"buyer",Timestamp:123,TransferStatus:"Succeeded",DestinationAmount:100,
      DestinationAddress:checkout.destination,SourceAccountProvider:"sandboxCoinbase",
      Chain:"Ethereum",Token:"USDC",...patch},null,2);
    const signature=createHmac("sha256",secret).update(body).digest("base64");
    const response=await fetch(base+"/api/mesh/webhook",{method:"POST",body:body+(tamper?" ":""),
      headers:{"Content-Type":"application/json","X-Mesh-Signature-256":signature}});
    return response.status;
  }
  return {db,base,deliver};
}
test("receiver rejects unsigned changes and exposes no other route",async t=>{
  const {base,db,deliver}=await fixture(t);
  assert.equal((await fetch(base+"/merchant")).status,404);
  assert.equal((await fetch(base+"/api/mesh/link",{method:"POST"})).status,404);
  assert.equal(await deliver({},true),401);
  assert.equal(await deliver({DestinationAmount:50}),409);
  assert.equal(merchantRows(db).length,0);
});
test("signed HTTP delivery settles once and checkout reads the ledger without polling",async t=>{
  const {db,deliver}=await fixture(t);
  assert.equal(await deliver({EventId:"pending",Timestamp:122,TransferStatus:"Pending",DestinationAmount:null}),200);
  assert.equal(merchantRows(db)[0].result,"Pending");
  assert.equal(await deliver(),200);
  assert.equal(await deliver(),200);
  assert.equal(await verifySettlement(db,"order","buyer",{},()=>assert.fail()),"confirmed");
  assert.equal(merchantRows(db)[0].verification,"Signed webhook");
  assert.equal(totals(merchantRows(db),Date.now()).cents,10000);
});
test("history first and webhook later still credit one sale",async t=>{
  const {db,deliver}=await fixture(t);
  db.exec("UPDATE attempts SET transfer='transfer',state='Succeeded',verification='history'");
  assert.equal(await deliver(),200);
  assert.equal(merchantRows(db)[0].verification,"Transfer history + signed webhook");
  assert.equal(totals(merchantRows(db),Date.now()).cents,10000);
});
test("a signed failure does not credit the merchant",async t=>{
  const {db,deliver}=await fixture(t);
  assert.equal(await deliver({TransferStatus:"Failed",DestinationAmount:null}),200);
  assert.equal(await verifySettlement(db,"order","buyer",{},()=>assert.fail()),"failed");
  assert.equal(totals(merchantRows(db),Date.now()).cents,0);
});
test("no configured secret keeps the endpoint disabled",async t=>{
  const {deliver}=await fixture(t,"");
  assert.equal(await deliver(),503);
});
