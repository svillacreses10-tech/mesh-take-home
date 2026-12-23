"use client";
import {useState} from "react";
export default function CopyReference({id}:{id:string}){
  const [label,setLabel]=useState("Copy ID");
  return <button className="copyRef" aria-label="Copy reference ID" onClick={async()=>{
    try{await navigator.clipboard.writeText(id);setLabel("Copied ✓")}
    catch{setLabel("Select ID to copy")}
    setTimeout(()=>setLabel("Copy ID"),1800);
  }}>{label}</button>
}
