import test from "node:test";
import assert from "node:assert/strict";
import {database,register} from "../src/server/ledger.ts";
import {verifySettlement} from "../src/server/settlement.ts";
import {checkout} from "../src/lib/checkout.ts";
import {ethereumId} from "../src/lib/link.ts";

const env={MESH_CLIENT_ID:"fixture",MESH_SANDBOX_API_KEY:"fixture"};
const transfer={id:"transfer",clientTransactionId:"order",userId:"buyer",status:"succeeded",
  transferType:"payment",from:{type:"sandboxCoinbase"},networkId:ethereumId,symbol:"USDC",
  destinationAmount:100,destinationAddress:checkout.destination};
function setup(t){
  const db=database("memory");
  t.after(()=>db.close());
  register(db,"order","buyer",10000);
  return db;
}
const check=(db,items)=>verifySettlement(db,"order","buyer",env,async url=>{
  assert.equal(url.searchParams.get("ClientTransactionId"),"order");
  return Response.json({status:"ok",content:{items}});
});

test("history can be empty or pending before settlement and confirmation is idempotent",async t=>{
  const db=setup(t);
  assert.equal(await check(db,[]),"pending");
  assert.equal(await check(db,[{...transfer,status:"pending"}]),"pending");
  assert.equal(await check(db,[{...transfer,id:"other"}]),"unverified");
  assert.equal(await check(db,[transfer]),"confirmed");
  assert.equal(await verifySettlement(db,"order","buyer",env,()=>assert.fail()),"confirmed");
  assert.equal(await verifySettlement(db,"order","other",env,()=>assert.fail()),null);
});
test("wrong amounts, addresses, networks, providers and ambiguous results never confirm",async t=>{
  const db=setup(t);
  for(const patch of [{destinationAmount:50},{destinationAddress:"wrong"},{symbol:"ETH"},
    {userId:"wrong"},{clientTransactionId:"other"},{networkId:"other"},{from:{type:"other"}}]){
    assert.equal(await check(db,[{...transfer,...patch}]),"unverified");
  }
  assert.equal(await check(db,[transfer,transfer]),"unverified");
  assert.equal(db.prepare("SELECT state FROM attempts").get().state,"Created");
});
test("failed transfer and failed lookup are distinct",async t=>{
  const db=setup(t);
  await assert.rejects(verifySettlement(db,"order","buyer",env,async()=>new Response(null,{status:503})));
  assert.equal(await check(db,[{...transfer,status:"failed"}]),"failed");
});
