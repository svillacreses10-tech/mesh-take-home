import {readiness} from "@/server/sandbox";
import Console from "./Console";

export const dynamic="force-dynamic";
export const metadata={title:"That’s All Kicks! | Developer console"};

export default function Developer(){
  const status=process.env.NODE_ENV==="development"?readiness(process.env):null;
  const local=status?{
    available:status.credentialsPresent,
    signingConfigured:status.webhookSecretPresent,
  }:null;
  return <section className="devPage"><Console local={local}/></section>;
}
