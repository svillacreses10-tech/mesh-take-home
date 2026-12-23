import {createServer} from "node:http";
import {database,receive} from "../src/server/ledger.ts";

const limit=65536;

export function receiver(db,secret){
  return createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
    function reply(status){
      res.writeHead(status,{"Cache-Control":"no-store","Content-Type":"text/plain"});
      res.end(status===200?"OK":"Rejected");
    }
    if(req.url!=="/api/mesh/webhook" || req.method!=="POST")return reply(404);
    if(!secret?.trim())return reply(503);
    if(req.headers["content-type"]?.split(";")[0].trim()!=="application/json")return reply(415);
    if(Number(req.headers["content-length"])>limit)return reply(413);
    let size=0;
    const chunks=[];
    try{
      for await(const chunk of req){
        size+=chunk.length;
        if(size>limit)return reply(413);
        chunks.push(chunk);
      }
      const outcome=receive(db,Buffer.concat(chunks),req.headers["x-mesh-signature-256"],secret);
      return reply({unauthorized:401,invalid:400,mismatch:409,accepted:200,duplicate:200,ignored:200}[outcome]);
    }catch{
      if(!res.headersSent)reply(500);
    }
  });
}

if(import.meta.main){
  const db=database("sandbox");
  const secret=process.env.MESH_WEBHOOK_SECRET;
  const server=receiver(db,secret);
  server.on("close",()=>db.close());
  server.listen(3101,"127.0.0.1",()=>{
    console.log("That’s All Kicks! sandbox webhook · http://127.0.0.1:3101/api/mesh/webhook");
    if(!secret?.trim())console.log("Disabled until MESH_WEBHOOK_SECRET is set. Restart after setup.");
  });
}
