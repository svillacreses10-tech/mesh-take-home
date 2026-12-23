import assert from "node:assert/strict";
const origin="http://127.0.0.1:3000";
async function post(path,data,expected,source=origin){
  const response=await fetch(origin+"/api/mesh/"+path,{method:"POST",headers:{origin:source,"Content-Type":"application/json"},body:JSON.stringify(data)});
  console.log(path,response.status);
  assert.equal(response.status,expected);assert.equal(response.headers.get("cache-control"),"no-store");
  return response.json();
}
const checks=await post("check",{},200);
assert.ok(checks.checks.every(c=>c.pass));
await post("link",{purpose:"connect"},403,"https://example.org");
await post("link",{purpose:"payment",amount:1},400);
const result=await post("link",{purpose:"connect"},200);
assert.equal(result.mode,"mock");
assert.match(result.linkToken,/^demo-/);
for(const [account,amount] of [["demo-low",20],["demo-funded",250]]){
  const data=await post("holdings",{accessToken:account,items:[{size:7,color:1,qty:1}]},200);
  assert.equal(data.positions[0].amount,amount);
}
await post("webhook",{},(await (await fetch(origin+"/api/health")).json()).webhookSecretPresent?401:503);
console.log("All local mock route checks passed");
const demo=(path,data)=>fetch(origin+"/api/mesh/"+path,{method:"POST",headers:{origin,"Content-Type":"application/json","X-Stride-Demo":"1"},body:JSON.stringify(data)});
for(const [qty,eligible] of [[5,true],[6,false]]){
  const cart={items:[{size:6,color:0,qty:qty-1},{size:8,color:2,qty:1}],accessToken:"demo-funded"};
  const {decision}=await (await demo("holdings",cart)).json();
  assert.deepEqual(decision,{eligible,amount:qty*50,available:250,shortfall:eligible?0:50});
  assert.equal((await demo("link",{purpose:"payment",...cart})).status,eligible?200:409);
  assert.equal((await demo("holdings",{...cart,amount:1})).status,400);
}
console.log("PASS mixed cart, exact balance, shortfall and invalid price");
const pair={size:8,color:0,qty:10};
for(const [items,expected] of [[[pair],200],[[pair,{...pair,color:2}],200],[[{...pair,qty:11}],400],[[pair,pair],400]]){
  const cart={accessToken:"demo-funded",items};
  assert.equal((await demo("holdings",cart)).status,expected);
  assert.equal((await demo("link",{purpose:"payment",...cart})).status,expected===200?409:400);
}
console.log("PASS quantity cap and duplicate-line protection");
