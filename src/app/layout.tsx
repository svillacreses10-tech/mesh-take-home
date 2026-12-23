import {EnvironmentProvider} from "./Environment";
import {readiness} from "@/server/sandbox";
import Link from "next/link";
import "./globals.css";
import "./kicks.css";
export const metadata = {title:"That’s All Kicks! | The Looney Collection",description:"Shop the Looney Collection and try a USDC checkout with Mesh."};
export default function Layout({children}:{children:React.ReactNode}){
  const available=process.env.NODE_ENV==="development"&&readiness(process.env).credentialsPresent;
  return <html lang="en"><body>
    <header><Link href="/" className="logo" aria-label="That’s All Kicks! home" />
      <nav><Link href="/">Store</Link><Link href="/merchant">Merchant</Link><Link href="/developer">Developer</Link></nav>
      <span className="tag">● {available?"Mesh sandbox":"Mock demo"}</span>
      <div className="tools"><div id="console-environment" /><div id="bag-slot" /></div></header>
    <main><EnvironmentProvider available={available}>{children}</EnvironmentProvider></main>
    <footer><span>That’s All Kicks! / V0.12</span><span>Simulated payments · No real funds</span></footer>
  </body></html>
}
