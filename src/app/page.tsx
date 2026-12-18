import {checkout} from "@/lib/checkout";
export default function Store(){
  return <>
    <section className="hero">
      <div><small>Running collection / 01</small>
      <h1>Move<br/>differently.</h1></div>
      <svg viewBox="0 0 540 340" role="img" aria-label="Aero Runner concept sketch">
        <ellipse cx="277" cy="300" rx="190" ry="8" fill="#000" opacity=".11"/>
        <g transform="rotate(-14 270 180)" stroke="#111" strokeWidth="3" strokeLinejoin="round">
          <path fill="#fafaf5" d="M47 211 Q35 150 67 83 Q81 74 104 106 Q145 148 202 65 L227 58 258 121 375 191 Q491 198 490 238 L431 264 50 233Z"/>
          <path fill="#c5ff35" d="M50 205 L68 128 173 194 320 141 201 224Z"/>
          <path fill="#151515" d="M100 199 L217 152 177 192 278 174 170 221Z"/>
          <path fill="#fafaf5" d="M39 199 Q88 183 222 224 Q380 256 494 222 L498 245 Q429 290 234 262 L47 246Z"/>
          <path fill="none" d="M45 227 Q148 221 225 246 T485 247 M199 85L254 182 M207 118L247 105 M220 137L265 124 M234 155L284 138 M352 229L397 196 M57 158L119 163"/>
          <path strokeWidth="9" d="M50 247L149 255 M180 257L238 264 M289 270Q424 281 497 246" fill="none"/>
        </g>
      </svg>
    </section>
    <section className="row"><div><h2>Aero Runner 01</h2><p>Cloud White / Volt</p></div>
    <strong>${(checkout.priceCents/100).toFixed(2)}</strong></section>
    <p>Collection preview · Checkout coming next</p>
  </>;
}
