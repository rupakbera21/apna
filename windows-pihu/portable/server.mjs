import fs from "node:fs";
import path from "node:path";
import {parseEnv} from "node:util";
import {createServer} from "node:http";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";

const require=createRequire(import.meta.url);
const root=path.dirname(fileURLToPath(import.meta.url));
const mode=process.argv[2], family=mode==="family"||mode==="sync";
const cloud=mode==="guest"||mode==="sync";
const backend="https://apna-home-radio.vercel.app";
const ticket=process.env.PIHU_TICKET;
function stop(message){console.log(message);process.exit(1)}
if(!["voice","family","guest","sync"].includes(mode)||!ticket)stop("Please start Pihu from the launcher.");
if(mode==="sync"){
 try{
   const probe=await fetch(backend+"/api/family",{redirect:"error",signal:AbortSignal.timeout(8000)});
   if(probe.status!==401)stop("Family sign-in is unavailable right now. Try the demo families instead.");
 }catch{stop("Cannot reach family sign-in. Check your connection and retry.")}
}
let url,publicKey;
if(!cloud){
let data;
try{data=parseEnv(fs.readFileSync(process.argv[3],"utf8").replace(/^\uFEFF/,""))}
catch{stop("Could not open .env.local. Choose the file again.")}
const allowed=["SARVAM_API_KEY",...(family?["NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","SUPABASE_SECRET_KEY"]:
["SARVAM_VOICE_AGENT_API_KEY","SARVAM_VOICE_ORG_ID","SARVAM_VOICE_WORKSPACE_ID","SARVAM_VOICE_APP_ID"])];
for(const k of allowed){
 const value=data[k]?.trim();
 if(!value)stop("Missing "+k+" in the selected .env.local.");
 process.env[k]=value;
}
if(!family && data.SARVAM_VOICE_AGENT_VERSION)process.env.SARVAM_VOICE_AGENT_VERSION=data.SARVAM_VOICE_AGENT_VERSION.trim();
url=data.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/,"");
publicKey=data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
if(family && (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publicKey)))stop("Check the Supabase project URL and sb_publishable_ key.");
Object.assign(process.env,{NODE_ENV:"production",NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED:String(family),APNA_DEMO_FAMILIES_ENABLED:String(!family),APNA_PRIVATE_YAADEIN_ENABLED:"false",APNA_VOICE_AGENT_ENABLED:String(!family)});
}
const routes=require("./api.cjs");
const port=({guest:43172,sync:43173,voice:43170,family:43171})[mode],host="127.0.0.1:"+port,origin="http://"+host;
const files=new Map();
for(const dir of ["common",family?"family":"voice"]){
 for(const f of fs.readdirSync(path.join(root,dir),{recursive:true,withFileTypes:true})){
   if(!f.isFile())continue;
   const file=path.join(f.parentPath,f.name);
   files.set("/"+path.relative(path.join(root,dir),file).split(path.sep).join("/"),file);
 }
}
const mime={".js":"application/javascript",".html":"text/html; charset=utf-8",".css":"text/css",".json":"application/json",".webmanifest":"application/manifest+json",".woff2":"font/woff2",".png":"image/png",".svg":"image/svg+xml",".jpg":"image/jpeg",".mp3":"audio/mpeg",".webp":"image/webp"};
const server=createServer(async(req,res)=>{
 const fail=n=>{res.writeHead(n);res.end()};
 try{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Frame-Options","DENY");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(req.headers.host!==host || req.headers["sec-fetch-site"]==="cross-site" || (req.headers.origin && req.headers.origin!==origin) || !/^\/(?!\/)/.test(req.url))return fail(403);
  const u=new URL(req.url,origin);
  if(u.origin!==origin)return fail(403);
  if(!u.pathname.startsWith("/api/")){
   if(req.method!=="GET"&&req.method!=="HEAD")return fail(405);
   const file=files.get(u.pathname==="/"?"/index.html":decodeURIComponent(u.pathname));
   if(!file)return fail(404);
   const ext=path.extname(file);
   res.setHeader("Content-Type",mime[ext]||"application/octet-stream");
   if(!cloud && family && ext===".js")return res.end(fs.readFileSync(file,"utf8").replaceAll("https://desktop-config.invalid",url).replaceAll("sb_publishable_APNA_DESKTOP_REPLACE",publicKey));
   return res.end(fs.readFileSync(file));
  }
  if(req.headers["x-apna-desktop"]!==ticket)return fail(403);
  const match=u.pathname.match(/^\/api\/family\/notes\/([\da-f-]{36})\/(audio|read)$/i);
  const key=match?"/api/family/notes/[id]/"+match[2]:u.pathname;
  const route=routes[key];
  if(!route||!["POST","GET","PATCH","DELETE","PUT"].includes(req.method)||typeof route[req.method]!=="function")return fail(404);
  const headers=new Headers();
  for(const name of ["content-type","content-length","authorization","cookie","origin","sec-fetch-site","x-api-key","x-apna-voice-request","user-agent","accept"]){
   if(req.headers[name])headers.set(name,req.headers[name]);
  }
  headers.set("host",host);
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>14*1024*1024)return fail(413);chunks.push(chunk)}
  if(cloud){
    if(!family && key.startsWith("/api/family"))return fail(404);
    if(family && key.startsWith("/api/assistant/voice-"))return fail(404);
    const upstream=new Headers();
    for(const k of ["content-type","accept","x-apna-voice-request"])if(headers.has(k))upstream.set(k,headers.get(k));
    if(family && key.startsWith("/api/family") && headers.has("authorization"))upstream.set("authorization",headers.get("authorization"));
    if(key.startsWith("/api/yaadein/") && headers.has("cookie"))upstream.set("cookie",headers.get("cookie"));
    upstream.set("origin",backend);
    const cancel=new AbortController();
    res.on("close",()=>cancel.abort());
    try{
      const result=await fetch(backend+u.pathname+u.search,{redirect:"error",method:req.method,headers:upstream,body:size?Buffer.concat(chunks):undefined,signal:AbortSignal.any([cancel.signal,AbortSignal.timeout(55000)])});
      for(const k of ["content-type","retry-after","content-disposition"])if(result.headers.has(k))res.setHeader(k,result.headers.get(k));
      const cookies=result.headers.getSetCookie();
      if(cookies.length)res.setHeader("set-cookie",cookies);
      res.statusCode=result.status;
      return res.end(Buffer.from(await result.arrayBuffer()));
    }catch{return fail(502)}
  }
  const request=new Request(u,{method:req.method,headers,body:size?Buffer.concat(chunks):undefined});
  const out=await route[req.method](request,{params:Promise.resolve({id:match?.[1]})});
  out.headers.forEach((v,k)=>res.setHeader(k,v));
  res.statusCode=out.status;
  res.end(Buffer.from(await out.arrayBuffer()));
 }catch{if(!res.headersSent)fail(500);else res.destroy()}
});
server.on("error",()=>stop("APNA could not start. Exit any running Pihu from the tray and retry."));
server.listen(port,"127.0.0.1",()=>console.log("READY"));
process.stdin.resume();
process.stdin.on("end",()=>process.exit(0));
