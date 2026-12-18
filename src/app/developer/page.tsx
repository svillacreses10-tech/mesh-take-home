import {readiness,meshOrigin} from "@/server/sandbox";
import {checkout} from "@/lib/checkout";
export const dynamic="force-dynamic";
export default function Developer(){
  if (process.env.NODE_ENV === "production") {
    return <section className="panel dark"><small>Developer / Configuration</small><h2>Sandbox readiness</h2>
      <p>{checkout.source} · {checkout.asset} on {checkout.network}</p>
      <code>{meshOrigin}</code>
      <p>This preview does not connect to Mesh. Check credentials in local development.</p>
    </section>;
  }
  const status=readiness(process.env);
  return <section className="panel dark"><small>Developer / Configuration</small><h2>Sandbox readiness</h2>
    <p>{checkout.source} · {checkout.asset} on {checkout.network}</p>
    <code>{meshOrigin}</code>
    <div className="row">API credentials <b>{status.credentialsPresent?"Present":"Missing"}</b></div>
    <div className="row">Webhook secret <b>{status.webhookSecretPresent?"Present":"Missing"}</b></div>
    <p>Local configuration only. Mesh connectivity has not been tested.</p></section>;
}
