import test from "node:test";
import assert from "node:assert/strict";
import {delay, totals, statusOf} from "../src/lib/activity.ts";
const rows = ["Blocked","Failed","Confirmed"].map(result=>({result, created:100,cents:5000}));
test("preflight blocks never enter the payment pipeline",()=>{
  assert.equal(statusOf(rows[0],101),"Blocked");
  assert.deepEqual(totals(rows,100+delay-1),{Blocked:1,Pending:2,Failed:0,Confirmed:0,cents:0});
});
test("only confirmed payments add to merchant volume",()=>{
  assert.deepEqual(totals(rows,100+delay),{Blocked:1,Pending:0,Failed:1,Confirmed:1,cents:5000});
  assert.equal(totals([],100).cents,0);
});
import {addPair,cost} from "../src/lib/bag.ts";
import {trace} from "../src/lib/activity.ts";
test("mixed bag merges matching pairs and credits one payment after ten seconds",()=>{
  const pair={color:0,size:7,qty:1};
  const items=addPair([pair,{...pair,color:1}],pair);
  assert.deepEqual(items.map(p=>p.qty),[2,1]);
  const row={id:"STR-TEST",created:0,result:"Confirmed",items,cents:cost(items),evidence:{positions:[{symbol:"USDC",amount:250}],decision:{eligible:true,shortfall:0},payment:{ms:10,status:200},transactionId:"tx"}};
  assert.equal(totals([row],9999).cents,0);
  assert.deepEqual(totals([row],10000),{Confirmed:1,Pending:0,Failed:0,Blocked:0,cents:15000});
  const {events}=trace(row,10000);
  assert.equal(events[3].kind,"Backend");
  assert.equal(events[4].input.transferOptions.toAddresses[0].amount,150);
  assert.equal(events.at(-1).output.confirmedVolumeAdded,150);
});
test("same size and color cannot exceed ten across repeated additions",()=>{
  const pair={size:7,color:1,qty:1};
  const full=addPair([{...pair,qty:9}],pair);
  assert.equal(full[0].qty,10);
  assert.deepEqual(addPair(full,pair),full);
  assert.equal(addPair(full,{...pair,color:2}).length,2);
  assert.equal(addPair([],{...pair,qty:11}).length,0);
});
