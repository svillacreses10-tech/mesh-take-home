import {randomUUID,randomBytes,createHmac} from "node:crypto";
import {checkout} from "../lib/checkout.ts";
import {client,linkBody,ethereumId} from "./mesh.ts";
import {database,register,receive} from "./ledger.ts";

// Isolated rehearsal: no environment credentials, network, disk or browser history.
export async function rehearse(){
  const api=client({MESH_MODE:"mock"},async()=>{throw new Error("unexpected_network")});
  const db=database("memory");
  try{
    const user=randomUUID(),id=randomUUID(),key=randomBytes(32).toString("hex");
    const token=await api.link(user);
    const holdings=await api.holdings("demo-funded");
    const low=await api.holdings("demo-low");
    const payment=await api.link(user,id);
    const to=linkBody(user,id).transferOptions!.toAddresses[0];
    register(db,id,user,checkout.priceCents);
    const raw=Buffer.from(JSON.stringify({
      EventId:randomUUID(),TransferId:randomUUID(),TransactionId:id,UserId:user,
      TransferStatus:"Succeeded",Timestamp:Math.floor(Date.now()/1000),
      Chain:"Ethereum",Token:to.symbol,DestinationAddress:to.address,
      DestinationAmount:to.amount,SourceAccountProvider:"Coinbase"
    }));
    const sig=createHmac("sha256",key).update(raw).digest("base64");
    const invalid=receive(db,Buffer.concat([raw,Buffer.from(" ")]),sig,key);
    const first=receive(db,raw,sig,key),repeat=receive(db,raw,sig,key);
    const count=db.prepare("SELECT COUNT(*) AS n FROM attempts WHERE state='Succeeded'").get()?.n;
    return [
      {label:"Separate connection and payment tokens",pass:Boolean(token&&payment&&token!==payment)},
      {label:"Funded and low balances · 250 and 20 USDC",pass:holdings.find(h=>h.symbol==="USDC")?.amount===250&&low.find(h=>h.symbol==="USDC")?.amount===20},
      {label:"50 USDC · Ethereum · test wallet",pass:to.networkId===ethereumId&&to.symbol==="USDC"&&to.amount===50&&to.address===checkout.destination},
      {label:"Modified notification rejected",pass:invalid==="unauthorized"},
      {label:"Signed payment matched to order",pass:first==="accepted"},
      {label:"Duplicate ignored · one confirmed payment",pass:repeat==="duplicate"&&count===1}
    ];
  }finally{db.close()}
}
