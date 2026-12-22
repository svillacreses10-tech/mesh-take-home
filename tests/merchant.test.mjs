import test from "node:test";
import assert from "node:assert/strict";
import {database,register} from "../src/server/ledger.ts";
import {merchantRows,refreshTransfers} from "../src/server/merchant.ts";
import {totals} from "../src/lib/activity.ts";
import {ethereumId} from "../src/lib/link.ts";
import {checkout} from "../src/lib/checkout.ts";

const items=[{size:7,color:1,qty:1},{size:8,color:0,qty:2}];

test("merchant counts only verified revenue and excludes abandoned sessions and credentials",t=>{
  const db=database("memory");
  t.after(()=>db.close());
  for(const state of ["Created","Pending","Succeeded","Failed","Blocked"]){
    register(db,state,"private-shopper",15000,items,state==="Blocked");
    db.prepare("UPDATE attempts SET state=? WHERE id=?").run(state,state);
  }
  const rows=merchantRows(db);
  assert.equal(rows.length,4);
  assert.deepEqual(rows[0].items,items);
  assert.ok(!JSON.stringify(rows).includes("private-shopper"));
  const stats={Confirmed:1,Pending:1,Failed:1,Blocked:1,cents:15000};
  assert.deepEqual(totals(rows,0),stats);
  assert.deepEqual(totals(rows,Date.now()+60000),stats);
});

test("refresh reconciles a previous submission exactly once and never invents order metadata",async t=>{
  const db=database("memory");
  t.after(()=>db.close());
  register(db,"test","buyer",5000);
  db.exec("UPDATE attempts SET created=NULL");
  const env={MESH_CLIENT_ID:"fixture",MESH_SANDBOX_API_KEY:"fixture"};
  const send=async()=>Response.json({status:"ok",content:{items:[{
    id:"transfer",clientTransactionId:"test",userId:"buyer",status:"succeeded",
    transferType:"payment",from:{type:"coinbase"},networkId:ethereumId,symbol:"USDC",
    destinationAmount:50,destinationAddress:checkout.destination
  }]}});
  assert.equal(await refreshTransfers(db,env,send),0);
  assert.equal(await refreshTransfers(db,env,()=>assert.fail()),0);
  const rows=merchantRows(db);
  assert.equal(rows.length,1);
  assert.equal(rows[0].items,undefined);
  assert.equal(rows[0].created,0);
  assert.equal(totals(rows,0).cents,5000);
});
