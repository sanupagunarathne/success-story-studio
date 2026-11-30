import { visualCatalog, objectKinds, objectEffects, objectEffectsByKind } from "./visual-schema.js";
import { createServer } from "node:http";
import { errorResult, generate } from "./generate.js";

import { structures } from "./adaptive.js";
import { componentTypes, environments, propTypes } from "./registry.js";
import { motions } from "./motion.js";

let busy=false;
const respond=(response,status,body)=>response.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"}).end(JSON.stringify(body));
const failure=(response,status,code,message)=>respond(response,status,{ok:false,error:{code,message}});
const server=createServer(async (request,response)=>{
  if (request.method==="GET" && request.url==="/health") return respond(response,200,{ok:true,busy});
  if (request.method==="GET" && request.url==="/catalog") {
    return respond(response,200,{ok:true,storyboardVersion:2,structures,
      environments:["theater","concrete","summit","abstract",...environments],components:componentTypes,props:propTypes,visualCatalog,objectKinds,objectEffects,objectEffectsByKind,
      motions:Object.keys(motions),transitions:["dip","flash","dissolve","match"]});
  }
  if (request.method!=="POST" || request.url!=="/generate") return failure(response,404,"NOT_FOUND","Use POST /generate");
  if (!/^application\/json(?:;|$)/i.test(request.headers["content-type"]??"")) return failure(response,415,"INVALID_REQUEST","Expected application/json");
  if (busy) return failure(response,429,"BUSY","A local render is already running");
  busy=true;
  try {
    const chunks=[];
    let bytes=0;
    for await (const chunk of request) {
      bytes+=chunk.length;
      if(bytes>1024*1024) {
        // Drain the body while preserving the connection long enough to send the error.
        request.resume();
        return failure(response,413,"INVALID_REQUEST","JSON exceeds 1 MiB");
      }
      chunks.push(chunk);
    }
    let body;
    try { body=JSON.parse(Buffer.concat(chunks)); }
    catch { return failure(response,400,"INVALID_JSON","Malformed JSON"); }
    const result=await generate(body,{outputRoot:process.env.STUDIO_OUTPUT_ROOT,mediaRoot:process.env.STUDIO_MEDIA_ROOT});
    respond(response,200,result);
  } catch (error) {
    const result=errorResult(error);
    respond(response,/^(INVALID_|AUDIO_|NARRATION_TOO_LONG)/.test(result.error.code)?422:500,result);
  } finally {
    busy=false;
  }
});
server.requestTimeout=30000;
server.listen(Number(process.env.STUDIO_PORT??8787),"127.0.0.1",()=>console.error("Success Story Studio is listening on loopback"));
