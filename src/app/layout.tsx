import Link from "next/link";
import "./globals.css";
export const metadata = {title:"STRIDE. | Aero Runner 01",description:"A simulated crypto checkout for STRIDE."};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body>
    <header><Link href="/" className="logo">STRIDE<em>.</em></Link>
      <nav><Link href="/">Store</Link><Link href="/merchant">Merchant</Link><Link href="/developer">Developer</Link></nav>
      <span className="tag"><span className="demoTag">● Demo mode</span><span className="sandboxTag">● Mesh sandbox</span></span></header>
    <main>{children}</main>
    <footer><span>STRIDE. / V0.6.1</span><span>Simulated payments · No real funds</span></footer>
  </body></html>
}
