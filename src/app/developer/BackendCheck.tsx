"use client";
import {useState} from "react";
type Check={label:string;pass:boolean};
export default function BackendCheck(){
  const [results,setResults]=useState<Check[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  async function run(){
    setBusy(true);setError(false);setResults([]);
    try{
      const response=await fetch("/api/mesh/check",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
      if(!response.ok)throw Error();
      setResults((await response.json()).checks);
    }catch{setError(true)}finally{setBusy(false)}
  }
  return <div>
    <p>Test a simulated payment on the local server. No Mesh requests or changes to merchant totals.</p>
    <button className="cta" disabled={busy} onClick={run}>{busy?"Checking…":"Run mock backend check"} <span>→</span></button>
    <div role="status">
      {error&&<p>Check unavailable. Open the local development server and retry.</p>}
      {results.length>0&&<p>{results.filter(r=>r.pass).length} of {results.length} checks passed · Mock data only</p>}
      {results.map(r=><div className="row" key={r.label}>{r.label}<b className={r.pass?"good":"bad"}>{r.pass?"Passed":"Failed"}</b></div>)}
    </div>
  </div>
}
