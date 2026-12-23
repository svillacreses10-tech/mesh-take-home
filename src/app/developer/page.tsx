import {readiness,meshOrigin} from "@/server/sandbox";
import {database} from "@/server/ledger";
import BackendCheck from "./BackendCheck";
import Console from "./Console";
export const dynamic="force-dynamic";
export const metadata={title:"STRIDE. | Developer console"};
export default function Developer(){
  const status=process.env.NODE_ENV==="production"?null:readiness(process.env);
  let deliveries=0;
  if(status){
    const db=database("sandbox");
    try{ deliveries=Number(db.prepare("SELECT COUNT(*) AS n FROM deliveries").get()?.n); }
    finally{db.close()}
  }
  return <section className="devPage">
    <Console/>
    {status&&<details><summary>Backend validation · Local mock</summary><BackendCheck/></details>}
    {status && <details><summary>Sandbox webhooks</summary>
      <div className="row">Local receiver <code>127.0.0.1:3101/api/mesh/webhook</code></div>
      <div className="row">Signing secret <b>{status.webhookSecretPresent?"Configured":"Missing"}</b></div>
      <div className="row">Unique matched notifications <b>{deliveries}</b></div>
      <p>{deliveries?"Open a payment in Merchant to see its verification source.":"No matched sandbox notifications yet. Transfer history remains available for verification."}</p>
      <p>This local address requires a public HTTPS tunnel for delivery from Mesh.</p>
    </details>}
    <details><summary>Sandbox readiness</summary>
      <code>{meshOrigin}</code>{status && <div className="row">Backend mode <b>{process.env.MESH_MODE==="sandbox"?"Sandbox":!process.env.MESH_MODE||process.env.MESH_MODE==="mock"?"Mock":"Invalid"}</b></div>}
      {status && <>
        <div className="row">API credentials <b>{status.credentialsPresent?"Present":"Missing"}</b></div>
        <div className="row">Webhook secret <b>{status.webhookSecretPresent?"Present":"Missing"}</b></div>
      </>}
      {!status && <p>Sandbox checkout and webhook verification run in local development only.</p>}
      <p>Local checkout can open Mesh Link with sandbox credentials. This timeline tracks mock payments only.</p>
    </details>
  </section>
}
