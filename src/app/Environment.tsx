"use client";
import {createContext,useContext,useEffect,useState,useCallback} from "react";
import {createPortal} from "react-dom";

const key="stride-environment";
const Environment=createContext({available:false,sandbox:false,setSandbox:(_value:boolean)=>{}});
export const useEnvironment=()=>useContext(Environment);

export function EnvironmentProvider({available,children}:{available:boolean;children:React.ReactNode}){
  const [sandbox,setMode]=useState(available);
  const setSandbox=useCallback((value:boolean)=>{
    if(!available)return;
    setMode(value);
    try{sessionStorage.setItem(key,value?"sandbox":"mock")}catch{/* Keep the in-memory choice. */}
  },[available]);
  useEffect(()=>{
    if(!available)return;
    try{
      const saved=sessionStorage.getItem(key);
      if(saved)setMode(saved==="sandbox");
    }catch{/* Browser storage unavailable. */}
  },[available]);
  return <Environment.Provider value={{available,sandbox,setSandbox}}>{children}</Environment.Provider>;
}

export function EnvironmentPicker({onSwitch,disabled=false}:{onSwitch?:()=>void;disabled?:boolean}){
  const {available,sandbox,setSandbox}=useEnvironment();
  const [host,setHost]=useState<HTMLElement|null>(null);
  useEffect(()=>setHost(document.getElementById("console-environment")),[]);
  if(!available||!host)return null;
  return createPortal(
    <label className="tag environmentPicker" title={disabled?"Finish or leave checkout to switch environments":undefined}>
      <span aria-hidden="true">●</span>
      <select aria-label="Checkout environment" disabled={disabled} value={sandbox?"sandbox":"mock"}
        onChange={e=>{setSandbox(e.target.value==="sandbox");onSwitch?.()}}>
        <option value="sandbox">Mesh sandbox</option>
        <option value="mock">Mock demo</option>
      </select>
    </label>,host);
}
