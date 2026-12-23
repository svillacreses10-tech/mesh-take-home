import {EnvironmentProvider} from "./Environment";
import {readiness} from "@/server/sandbox";
import Link from "next/link";
import "./globals.css";
export const metadata = {title:"STRIDE. | Aero Runner 01",description:"A simulated crypto checkout for STRIDE."};
export default function Layout({children}:{children:React.ReactNode}){
  const available=process.env.NODE_ENV==="development"&&readiness(process.env).credentialsPresent;
  return <html lang="en"><body>
    <header><Link href="/" className="logo">STRIDE<em>.</em></Link>
      <nav><Link href="/">Store</Link><Link href="/merchant">Merchant</Link><Link href="/developer">Developer</Link></nav>
      <span className="tag">● {available?"Mesh sandbox":"Mock demo"}</span>
      <div id="console-environment" /></header>
    <main><EnvironmentProvider available={available}>{children}</EnvironmentProvider></main>
    <footer><span>STRIDE. / V0.11</span><span>Simulated payments · No real funds</span></footer>
  </body></html>
}
