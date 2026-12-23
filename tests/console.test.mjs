import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {database,register} from "../src/server/ledger.ts";
import {recordObservation,notificationRows} from "../src/server/observations.ts";
import {notificationSummary,sandboxTrace} from "../src/lib/sandboxTrace.ts";
import {client} from "../src/server/mesh.ts";

const id=randomUUID();
test("a failed transfer without a pending webhook adds no volume",()=>{
  const failure={...row,result:"Failed"};
  const notices=[{reference:id,status:"Failed",id:randomUUID(),at:1000}];
  const {events}=sandboxTrace(failure,metrics,notices);
  assert.deepEqual(events.filter(e=>e.kind==="Webhook").map(e=>e.label),["Transfer failed"]);
  assert.equal(events.at(-1).output.confirmedVolumeAdded,0);
  assert.match(notificationSummary({...row,result:"Blocked"},[]),/No webhooks expected/);
  assert.match(notificationSummary({...row,result:"Pending"},[]),/Waiting/);
  assert.match(notificationSummary({...row,verification:"Transfer history"},[]),/polling/);
});
const metrics={id,connect:31,holdings:21,available:250,assets:2,payment:40,result:"submitted",sdk:["integrationConnected","transferCompleted"]};
const row={sandbox:true,id,cents:10000,result:"Confirmed",verification:"Signed webhook"};
test("sandbox diagnostics are scoped, redacted and cannot confirm an order",t=>{
  const db=database("memory");
  t.after(()=>db.close());
  register(db,id,"buyer",10000);
  for(const bad of [{accessToken:"secret"},{sdk:["secret"]},{result:"confirmed"},{holdings:-1}])
    assert.equal(recordObservation(db,{...metrics,...bad},"buyer"),false);
  assert.equal(recordObservation(db,metrics,"other"),false);
  assert.equal(recordObservation(db,metrics,"buyer"),true);
  assert.equal(db.prepare("SELECT state FROM attempts").get().state,"Created");
  assert.equal(db.prepare("SELECT count(*) n FROM observations").get().n,1);
});
test("saved webhook events are chronological and reference specific",t=>{
  const db=database("memory");
  t.after(()=>db.close());
  const add=db.prepare("INSERT INTO notifications VALUES(?,?,?,?)");
  add.run("p",id,"Pending",1);
  add.run("s",id,"Succeeded",1);
  add.run("x","other","Failed",2);
  const notices=notificationRows(db);
  const {events}=sandboxTrace(row,metrics,notices);
  assert.equal(events.length,9);
  assert.deepEqual(events.filter(e=>e.kind==="Webhook").map(e=>e.result),["Pending","Succeeded"]);
  assert.equal(events[0].local.ms,31);
  assert.equal(events.at(-1).output.confirmedVolumeAdded,100);
  assert.deepEqual(sandboxTrace(row,undefined,notices).events.map(e=>e.kind),["Webhook","Webhook","App"]);
});
test("blocked and older history-only orders never invent SDK submissions",()=>{
  const blocked=sandboxTrace({...row,result:"Blocked",verification:undefined},{connect:10,holdings:3,available:0,assets:0},[]);
  assert.equal(blocked.events.at(-1).result,"Blocked");
  assert.equal(blocked.events.some(e=>e.action==="onTransferFinished"),false);
  assert.deepEqual(sandboxTrace({...row,verification:"Transfer history"},undefined,[]).events.map(e=>e.label),["Transfer history","Order confirmed"]);
});
test("payment Link preselects Coinbase without changing initial provider selection",async()=>{
  const requests=[];
  const api=client({MESH_MODE:"sandbox",MESH_CLIENT_ID:"test",MESH_SANDBOX_API_KEY:"fixture"},async(_,opts)=>{
    requests.push(JSON.parse(opts.body));
    return Response.json({status:"ok",content:{linkToken:"fixture"}});
  });
  await api.link("buyer");
  await api.link("buyer",id,100);
  assert.equal(requests[0].integrationId,undefined);
  assert.equal(requests[1].integrationId,"721a5035-029f-4e05-bf3c-009da2fe381b");
  assert.equal(requests[1].transferOptions.toAddresses[0].amount,100);
});
