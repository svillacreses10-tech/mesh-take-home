import {readiness,meshOrigin} from "@/server/sandbox";
import Console from "./Console";
export const dynamic="force-dynamic";
export const metadata={title:"STRIDE. | Developer console"};
export default function Developer(){
  const status=process.env.NODE_ENV==="production"?null:readiness(process.env);
  return <section className="devPage">
    <Console/>
    <details><summary>Sandbox readiness</summary>
      <code>{meshOrigin}</code>
      {status && <>
        <div className="row">API credentials <b>{status.credentialsPresent?"Present":"Missing"}</b></div>
        <div className="row">Webhook secret <b>{status.webhookSecretPresent?"Present":"Missing"}</b></div>
      </>}
      <p>Configuration only. The demo does not connect to Mesh.</p>
    </details>
  </section>
}
