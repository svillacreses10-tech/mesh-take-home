import Link from "next/link";
import "./globals.css";

export const metadata = {title:"STRIDE. | Mesh sandbox", description:"Sneaker checkout sandbox"};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>
    <header><Link className="logo" href="/">STRIDE.</Link>
      <nav className="flex gap-6"><Link href="/">Store</Link><Link href="/merchant">Merchant</Link><Link href="/developer">Developer</Link></nav>
      <span className="tag">Sandbox</span>
    </header>
    <main>{children}</main>
    <footer><span>STRIDE. / 01</span><span>Mesh integration preview</span></footer>
  </body></html>;
}
