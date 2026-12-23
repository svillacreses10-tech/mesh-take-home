import {checkout} from "./checkout.ts";
export const products=[
  {id:"hopper",name:"The Hopper",color:"Cloud White / Varsity Red",cents:5000,style:"Retro basketball",description:"Soft grey leather, a varsity red collar and a geometric tongue with a rabbit emblem. A court classic with a spring in its step."},
  {id:"wile",name:"Wile E.",color:"Desert Sand / Cocoa",cents:7500,style:"Suede low-top",description:"Sand suede wraps cocoa mesh over a gum sole. Look for the coyote emblem on the tongue and ACME at the heel."},
  {id:"devil",name:"The Devil",color:"Black / Gold",cents:10000,style:"Power high-top",description:"A padded high collar, broad strap and sculpted midsole bring the muscle. A gold tornado and a red Taz silhouette finish the look."},
] as const;
export type ProductId=typeof products[number]["id"];
export const colors=["Cloud White / Volt","Cloud White / Cobalt","Cloud White / Coral"];
export const maxPerLine=10;
export const sizes=[6,6.5,7,7.5,8,8.5,9,9.5,10,11];
export type Pair={product?:ProductId;size:number;color:number;qty:number};
export type Decision={available:number;amount:number;eligible:boolean;shortfall:number};
export const count=(items:Pair[])=>items.reduce((n,p)=>n+p.qty,0);
export function productOf(pair:Pair){
  if(!pair.product)return {name:"Aero Runner 01",color:colors[pair.color],cents:checkout.priceCents};
  const product=products.find(p=>p.id===pair.product);
  if(!product)throw new Error("Unknown product");
  return product;
}
export const cost=(items:Pair[])=>items.reduce((sum,p)=>sum+p.qty*productOf(p).cents,0);
export function addPair(items:Pair[],pair:Pair){
  const match=items.find(p=>p.product===pair.product&&p.size===pair.size&&p.color===pair.color);
  if(!Number.isSafeInteger(pair.qty)||pair.qty<1||pair.qty+(match?.qty??0)>maxPerLine)return items;
  return match?items.map(p=>p===match?{...p,qty:p.qty+pair.qty}:p):[...items,pair];
}
