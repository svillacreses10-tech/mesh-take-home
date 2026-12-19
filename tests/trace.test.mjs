import {test} from "node:test";
import assert from "node:assert/strict";
import {delay, trace} from "../src/lib/activity.ts";
const row={id:"STR-123",created:0,cents:5000,result:"Confirmed",accessToken:"secret-value"};
test("a block ends before submission",()=>{
  const {events}=trace({...row,result:"Blocked"},0);
  assert.equal(events.at(-1).output.shortfall,30);
  assert.equal(events.some(e=>e.kind==="Webhook" || e.label==="Payment submitted"),false);
});
test("pending attempts do not reveal the eventual outcome",()=>{
  assert.deepEqual(trace(row,delay-1),trace({...row,result:"Failed"},delay-1));
  assert.equal(trace(row,0).events.at(-1).result,"Submitted");
});
test("webhook delivery is distinct from transfer success",()=>{
  for(const result of ["Failed","Confirmed"]){
    const {events}=trace({...row,result},delay);
    assert.equal(events.at(-2).result,"200 OK");
    assert.equal(events.at(-1).output.fulfill,result==="Confirmed");
    assert.equal(JSON.stringify(events).includes("secret-value"),false);
  }
});
test("a demo withdrawal limit is distinct from a balance shortfall",()=>{
  const {events}=trace({...row,result:"Failed"},delay);
  assert.equal(events[3].result,"Passed");
  assert.equal(events[5].input.TransferStatus,"Failed");
  assert.equal(events[5].result,"200 OK");
  assert.equal(events[6].output.confirmedVolumeAdded,0);
});
test("measured checkout separates the two sessions and redacts examples",()=>{
  const metric={ms:17,status:200,secret:"secret-value"};
  const evidence={connect:metric,holdings:metric,payment:metric,transactionId:"tx",positions:[{symbol:"USDC",amount:250,marketValue:250}]};
  const {events}=trace({...row,evidence},delay);
  assert.equal(events.length,8);
  assert.deepEqual(events.filter(e=>e.local).map(e=>e.local.path),["POST /api/mesh/link","POST /api/mesh/holdings","POST /api/mesh/link"]);
  assert.equal(events[0].input.transferOptions,undefined);
  assert.equal(events[4].input.transferOptions.transactionId,events[6].input.TransactionId);
  assert.equal(events[2].local.ms,17);
  assert.doesNotMatch(JSON.stringify(events),/secret-value|\/demo\//);
  assert.ok(trace(row,delay).events.every(e=>!e.local));
});
