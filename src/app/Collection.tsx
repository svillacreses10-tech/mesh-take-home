"use client";
import {useState,useEffect} from "react";
import {createPortal} from "react-dom";
import {products} from "@/lib/bag";

export function Shoe({color}:{color:number}){
  const shoe=products[color];
  return <img className="kicks" src={"/"+shoe.id+".png"} alt={shoe.name+" in "+shoe.color}/>;
}

export function BagButton({count,show}:{count:number;show:()=>void}){
  const [slot,setSlot]=useState<HTMLElement|null>(null);
  useEffect(()=>setSlot(document.getElementById("bag-slot")),[]);
  return slot&&createPortal(<button onClick={show} className="bagBtn">
    <svg aria-hidden="true" width="21" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h16l1 15H3zM8 9V5a4 4 0 0 1 8 0v4"/></svg>
    Bag ({count})
  </button>,slot);
}

export function Collection({select}:{select:(index:number)=>void}){
  return <section className="collection">
    <div className="drop"><small>Limited release</small>
      <h1>The Looney Collection</h1><p>Three legends. Three silhouettes.</p>
    </div>
    <div className="models">{products.map((product,index)=>
      <button className="model" key={product.id} onClick={()=>select(index)} aria-label={"Select size for "+product.name}>
        <Shoe color={index}/>
        <span className="modelTitle"><strong>{product.name}</strong><b>${product.cents/100}</b></span>
        <span className="shade">{product.color}</span>
        <span className="pick">Select size <span aria-hidden="true">→</span></span>
      </button>
    )}</div>
    <div className="benefits"><svg aria-hidden="true" width="24" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 20"><path d="M4 15H1V3h14v12H8m7-9h4l4 5v4h-2m-6 0h2"/><circle cx="6" cy="15" r="2"/><circle cx="19" cy="15" r="2"/></svg>Free shipping <span>Pay with USDC via <b>Mesh</b></span></div>
  </section>;
}
