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
  for(const [path,marker] of Object.entries({"/":"Aero Runner 01","/merchant":"Payment activity","/developer":"Sandbox readiness","/api/health":'"environment":"sandbox"'})){
    const r=await fetch(base+path);
    assert.equal(r.status,200);
    const body=await r.text();
    assert.ok(body.includes(marker),path);
    assert.doesNotMatch(body,/credentialsPresent|webhookSecretPresent|API credentials/);
    if(path==="/api/health") assert.deepEqual(JSON.parse(body),{environment:"sandbox",status:"ok"});
    console.log("PASS",path);
  }
} finally {child.kill()}
