import {checkout} from "./checkout.ts";
export const colors=["Cloud White / Volt","Cloud White / Cobalt","Cloud White / Coral"];
export const maxPerLine=10;
export const sizes=[6,6.5,7,7.5,8,8.5,9,9.5,10,11];
export type Pair={size:number;color:number;qty:number};
export type Decision={available:number;amount:number;eligible:boolean;shortfall:number};
export const count=(items:Pair[])=>items.reduce((n,p)=>n+p.qty,0);
export const cost=(items:Pair[])=>count(items)*checkout.priceCents;
export function addPair(items:Pair[],pair:Pair){
  const match=items.find(p=>p.size===pair.size&&p.color===pair.color);
  if(!Number.isSafeInteger(pair.qty)||pair.qty<1||pair.qty+(match?.qty??0)>maxPerLine)return items;
  return match?items.map(p=>p===match?{...p,qty:p.qty+pair.qty}:p):[...items,pair];
}
