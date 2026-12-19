import {readiness,meshOrigin} from "@/server/sandbox";
import BackendCheck from "./BackendCheck";
import Console from "./Console";
export const dynamic="force-dynamic";
export const metadata={title:"STRIDE. | Developer console"};
export default function Developer(){
  const status=process.env.NODE_ENV==="production"?null:readiness(process.env);
  return <section className="devPage">
    <Console/>
    {status&&<details><summary>Backend validation · Local mock</summary><BackendCheck/></details>}
    <details><summary>Sandbox readiness</summary>
      <code>{meshOrigin}</code>{status && <div className="row">Backend mode <b>{process.env.MESH_MODE==="sandbox"?"Sandbox":!process.env.MESH_MODE||process.env.MESH_MODE==="mock"?"Mock":"Invalid"}</b></div>}
      {status && <>
        <div className="row">API credentials <b>{status.credentialsPresent?"Present":"Missing"}</b></div>
        <div className="row">Webhook secret <b>{status.webhookSecretPresent?"Present":"Missing"}</b></div>
      </>}
      {["API authentication","Link token creation","Exchange connection","Holdings retrieval","Transfer submission","Webhook delivery"].map(label=><div className="row" key={label}>{label}<b>Not tested</b></div>)}
      <p>Sandbox connectivity requires a separate test with Mesh credentials. Storefront requests always use mock data.</p>
    </details>
  </section>
}
