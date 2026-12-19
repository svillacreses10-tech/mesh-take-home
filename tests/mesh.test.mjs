import {test} from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {checkout} from "../src/lib/checkout.ts";
import {client,mode,linkBody} from "../src/server/mesh.ts";
import {DatabaseSync} from "node:sqlite";
import {database,register,receive,ensureAmountColumn} from "../src/server/ledger.ts";
import {rehearse} from "../src/server/rehearse.ts";
const sandbox={MESH_MODE:"sandbox",MESH_CLIENT_ID:"test-id",MESH_SANDBOX_API_KEY:"test-key"};

test("mock by default, no live mode or silent fallback",async()=>{
  assert.equal(mode({}),"mock");
  assert.throws(()=>client({MESH_MODE:"production"}));
  assert.throws(()=>client({MESH_MODE:"sandbox"}));
  const checks=await rehearse();
  assert.equal(checks.length,6);
  assert.ok(checks.every(c=>c.pass));
});
test("server constructs the exact payment and no payment for connect",()=>{
  assert.ok(!linkBody("user").transferOptions);
  assert.deepEqual(linkBody("user","pay").transferOptions,{
    transactionId:"pay",transferType:"payment",isInclusiveFeeEnabled:false,
    toAddresses:[{networkId:"e3c7fdd8-b1fc-4e51-85ae-bb276e075611",symbol:"USDC",address:"0x0Ff0000f0A0f0000F0F000000000ffFf00f0F0f0",amount:50}]
  });
});
test("sandbox transport sends credentials only to Mesh and limits returned fields",async()=>{
  const requests=[];
  const api=client(sandbox,async(url,opts)=>{
    assert.equal(opts.headers["X-Client-Secret"],"test-key");
    assert.equal(opts.headers["X-Client-Id"],"test-id");
    assert.equal(opts.redirect,"error");
    requests.push([url,JSON.parse(opts.body)]);
    return Response.json({status:"ok",content:{linkToken:"example",status:"succeeded",
      type:"coinbase",cryptocurrencyPositions:[{symbol:"USDC",amount:55,accountId:"private"}]}});
  });
  assert.equal(await api.link("user"),"example");
  assert.deepEqual(await api.holdings("sample"),[{symbol:"USDC",amount:55}]);
  assert.equal(requests[0][0],"https://sandbox-integration-api.meshconnect.com/api/v1/linktoken");
  assert.deepEqual(requests[1],["https://sandbox-integration-api.meshconnect.com/api/v1/holdings/get",{authToken:"sample",type:"coinbase",includeMarketValue:true}]);
});
test("API errors cannot masquerade as tokens or portfolios",async()=>{
  await assert.rejects(client(sandbox,async()=>Response.json({status:"error",content:{linkToken:"fake"}})).link("user"));
  await assert.rejects(client(sandbox,async()=>new Response("private",{status:401})).holdings("test"),/mesh_http_error/);
});
const sample={EventId:"event",TransactionId:"attempt",TransferId:"transfer",UserId:"shopper",
  Timestamp:123,TransferStatus:"Succeeded",Token:"USDC",Chain:"Ethereum",
  DestinationAmount:50,DestinationAddress:checkout.destination,SourceAccountProvider:"Coinbase"};
function deliver(db,changes={},key="key"){
  const raw=Buffer.from(JSON.stringify({...sample,...changes}));
  return receive(db,raw,createHmac("sha256",key).update(raw).digest("base64"),"key");
}
test("signature and order fields must match before credit",t=>{
  const db=database("memory");t.after(()=>db.close());register(db,"attempt","shopper",5000);
  assert.equal(deliver(db,{},"wrong"),"unauthorized");
  for(const patch of [{Token:"ETH"},{Chain:"Base"},{UserId:"other"},{TransactionId:"unknown"},
    {DestinationAddress:"other"},{DestinationAmount:49},{SourceAccountProvider:"other"}])
    assert.equal(deliver(db,patch),"mismatch");
  assert.equal(deliver(db),"accepted");
  assert.equal(deliver(db),"duplicate");
  assert.equal(deliver(db,{EventId:"retry",Timestamp:125,TransferStatus:"Failed"}),"ignored");
  assert.equal(db.prepare("SELECT state FROM attempts").get().state,"Succeeded");
});
test("out-of-order updates and cross-order transfer reuse",t=>{
  const db=database("memory");t.after(()=>db.close());register(db,"attempt","shopper",5000);
  assert.equal(deliver(db,{EventId:"p",TransferStatus:"Pending",Timestamp:120}),"accepted");
  assert.equal(deliver(db,{EventId:"old",TransferStatus:"Failed",Timestamp:119}),"ignored");
  assert.equal(deliver(db,{EventId:"f",TransferStatus:"Failed",Timestamp:121}),"accepted");
  assert.equal(deliver(db,{EventId:"x",TransferId:"different"}),"mismatch");
  assert.equal(deliver(db),"accepted");
  register(db,"other","shopper",5000);
  assert.equal(deliver(db,{EventId:"reuse",TransactionId:"other"}),"mismatch");
});
test("holdings respect the sandbox provider and reject unrelated or incomplete positions",async()=>{
  const content={type:"sandboxCoinbase",status:"succeeded",cryptocurrencyPositions:[]};
  const api=client(sandbox,async(_,options)=>{
    assert.equal(JSON.parse(options.body).type,"sandboxCoinbase");
    return Response.json({status:"ok",content});
  });
  const read=()=>api.holdings("example","sandboxCoinbase");
  assert.deepEqual(await read(),[]);
  content.type="coinbasePrime";
  await assert.rejects(read);
  content.type="coinbase";
  content.cryptocurrencyPositions=[{symbol:"USDC"}];
  await assert.rejects(read);
});
test("ledger checks the amount stored for each order",t=>{
  const db=database("memory");
  t.after(()=>db.close());
  register(db,"attempt","shopper",15000);
  for(const amount of [50,149.99,150.01,undefined]){
    assert.equal(deliver(db,{DestinationAmount:amount}),"mismatch");
  }
  assert.equal(deliver(db,{DestinationAmount:150}),"accepted");
  assert.equal(deliver(db,{DestinationAmount:150}),"duplicate");
  assert.throws(()=>register(db,"invalid","shopper",0));
});
test("legacy single-pair ledger survives repeat upgrades",t=>{
  const db=new DatabaseSync(":memory:");
  t.after(()=>db.close());
  db.exec("CREATE TABLE attempts(id TEXT PRIMARY KEY); INSERT INTO attempts VALUES ('legacy')");
  ensureAmountColumn(db);
  ensureAmountColumn(db);
  assert.equal(db.prepare("SELECT expected_cents FROM attempts").get().expected_cents,5000);
});
