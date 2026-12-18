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
  assert.equal(events[5].input.reason,"DEMO_WITHDRAWAL_LIMIT");
  assert.equal(events[5].result,"200 OK");
  assert.equal(events[6].output.confirmedVolumeAdded,0);
});
