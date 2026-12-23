import test from "node:test";
import assert from "node:assert/strict";
import {client} from "../src/server/mesh.ts";
import {assessCart} from "../src/server/cart.ts";

test("collection prices are computed on the server for mixed orders",async()=>{
  const items=["hopper","wile","devil"].map((product,color)=>({product,color,size:8,qty:1}));
  const api={holdings:async()=>[{symbol:"USDC",amount:250}]};
  const assess=items=>assessCart(api,"mock","payment",{purpose:"payment",accessToken:"demo-funded",items});
  assert.equal((await assess([items[0]])).cents,5000);
  assert.equal((await assess(items)).cents,22500);
  assert.equal(await assess([{...items[1],color:0}]),null);
  assert.equal(await assess([{...items[2],cents:1}]),null);
  items[0].qty=2;
  assert.deepEqual((await assess(items)).decision,{available:250,amount:275,eligible:false,shortfall:25});
});

const account={accessToken:"example-account-token",type:"sandboxCoinbase"};
const items=[{size:8,color:0,qty:2},{size:7,color:1,qty:1}];
const sandbox={MESH_MODE:"sandbox",MESH_CLIENT_ID:"test",MESH_SANDBOX_API_KEY:"fake"};
test("sandbox uses the account token only upstream and reprices before payment",async()=>{
  let available=150;
  const api=client(sandbox,async(url,opts)=>{
    assert.deepEqual(JSON.parse(opts.body),{authToken:account.accessToken,type:account.type,includeMarketValue:true});
    const position={symbol:"USDC",amount:available,accessToken:account.accessToken};
    return Response.json({status:"ok",content:{status:"succeeded",type:account.type,cryptocurrencyPositions:[position]}});
  });
  const result=await assessCart(api,"sandbox","holdings",{...account,items});
  assert.deepEqual(result.decision,{available:150,amount:150,eligible:true,shortfall:0});
  assert.equal(result.cents,15000);
  assert.ok(!JSON.stringify(result).includes(account.accessToken));
  available=100;
  const payment=await assessCart(api,"sandbox","payment",{...account,items,purpose:"payment"});
  assert.equal(payment.decision.eligible,false);
  assert.equal(payment.decision.shortfall,50);
});
test("invalid sandbox carts and mixed-mode credentials fail before any request",async()=>{
  const api=client(sandbox,()=>assert.fail("unexpected request"));
  for(const patch of [{accessToken:""},{accessToken:" "},{accessToken:"demo-funded"},
    {type:"kraken"},{amount:1},{items:[]},{items:undefined}]){
    assert.equal(await assessCart(api,"sandbox","holdings",{...account,items,...patch}),null);
  }
  assert.equal(await assessCart(api,"mock","holdings",{accessToken:account.accessToken,items}),null);
  assert.equal(await assessCart(api,"sandbox","payment",{purpose:"payment"}),null);
});
test("both modes reject over-limit, fractional and duplicate lines",async()=>{
  const pair={size:7,color:1,qty:10};
  for(const mode of ["mock","sandbox"]){
    const api=client(sandbox,()=>assert.fail("invalid cart reached provider"));
    const accessToken=mode==="mock"?"demo-funded":account.accessToken;
    for(const lines of [[pair,pair],[{...pair,qty:11}],[{...pair,qty:1.5}]]){
      assert.equal(await assessCart(api,mode,"holdings",{accessToken,items:lines}),null);
    }
  }
});
test("empty and BTC-only accounts cannot fund a USDC checkout", async () => {
  for (const positions of [[], [{symbol:"BTC", amount:1, marketValue:100000}]]) {
    const api = { holdings: async () => positions };
    const result = await assessCart(api,"sandbox","holdings",{...account,items});
    assert.deepEqual(result.decision,{available:0,amount:150,eligible:false,shortfall:150});
  }
});
