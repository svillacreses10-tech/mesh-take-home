import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {createServer} from "node:net";
import {once} from "node:events";
const socket=createServer().listen(0,"127.0.0.1");
await once(socket,"listening");
const {port}=socket.address();
socket.close();
await once(socket,"close");
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{stdio:"inherit",windowsHide:true});
try {
  const base="http://127.0.0.1:"+port;
  for(let i=0;i<100;i++){
    if(child.exitCode!==null)throw Error("Server exited");
    if(await fetch(base+"/api/health").then(r=>r.ok).catch(()=>false))break;
    await delay(300);
  }
  for(const [path,marker] of Object.entries({"/":"Aero Runner 01","/merchant":"Payment activity","/developer":"Developer console","/api/health":'"environment":"sandbox"'})){
    const r=await fetch(base+path);
    assert.equal(r.status,200);
    const body=await r.text();
    assert.ok(body.includes(marker),path);
    if(path==="/developer") assert.doesNotMatch(body,/Sandbox readiness|Webhook receiver settings|Backend validation · Local mock|127\.0\.0\.1:3101/);
    assert.doesNotMatch(body,/credentialsPresent|webhookSecretPresent|API credentials/);
    if(path==="/api/health") assert.deepEqual(JSON.parse(body),{environment:"sandbox",status:"ok"});
    console.log("PASS",path);
  }
  for(const [path,data] of [["link",{purpose:"connect"}],["link",{purpose:"payment"}],["holdings",{accessToken:"demo-low"}]]){
    if(data.purpose!=="connect")Object.assign(data,{items:[{size:7,color:1,qty:3}],accessToken:data.accessToken??"demo-funded"});
    const options={method:"POST",headers:{origin:base,"Content-Type":"application/json"},body:JSON.stringify(data)};
    const endpoint=base+"/api/mesh/"+path;
    assert.equal((await fetch(endpoint,options)).status,404);
    options.headers["X-Stride-Demo"]="1";
    const r=await fetch(endpoint,options);
    assert.equal(r.status,200);
    const body=await r.json();
    assert.equal(body.mode,"mock");
    if(data.purpose==="payment")assert.ok(body.transactionId);
    if(path==="holdings"){
      assert.equal(body.positions.length,1);
      assert.deepEqual(body.decision,{available:20,amount:150,eligible:false,shortfall:130});
    }
    options.headers.origin="https://example.org";
    assert.equal((await fetch(endpoint,options)).status,403);
  }
  console.log("PASS hosted mock checkout");
  for(const path of ["check","merchant","status","webhook","observe","console"]){
    const gated=await fetch(base+"/api/mesh/"+path,{method:"POST"});
    assert.equal(gated.status,404);
  }
  console.log("PASS development routes disabled in production");
} finally {child.kill()}
