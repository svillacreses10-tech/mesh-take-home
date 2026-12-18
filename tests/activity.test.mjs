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
