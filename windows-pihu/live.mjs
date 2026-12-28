// Run from the bundled project root. Secrets stay out of WebView, child desktop and output.
import {createRequire} from "node:module";
import {parseEnv} from "node:util";
import {spawn,spawnSync} from "node:child_process";
import {createServer} from "node:http";
import fs from "node:fs";
import path from "node:path";
const require=createRequire(path.resolve("package.json"));
const mode=process.argv[2];
if(!["family","voice"].includes(mode))throw Error("Choose family or voice");
const family=mode==="family", port=family?43171:43170, hostname="127.0.0.1";
const envPath=[".env.local",...Array.from({length:5},(_,i)=>path.resolve("../".repeat(i),"apna",".env.local"))].find(x=>fs.existsSync(x));
if(!envPath){console.error("Missing apna/.env.local. See START HERE.txt");process.exit(1)}
const data=parseEnv(fs.readFileSync(envPath,"utf8"));
const keys=["SARVAM_API_KEY",...(family?["NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","SUPABASE_SECRET_KEY"]:
  ["SARVAM_VOICE_AGENT_API_KEY","SARVAM_VOICE_ORG_ID","SARVAM_VOICE_WORKSPACE_ID","SARVAM_VOICE_APP_ID"])];
for(const k of [...keys,"SARVAM_VOICE_AGENT_VERSION"]){
  if(data[k]?.trim())process.env[k]=data[k].trim();
  if(keys.includes(k)&&!process.env[k]){console.error("Missing "+k);process.exit(1)}
}
Object.assign(process.env,{NODE_ENV:"production",NEXT_TELEMETRY_DISABLED:"1",
 NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED:String(family),APNA_DEMO_FAMILIES_ENABLED:String(!family),
 APNA_PRIVATE_YAADEIN_ENABLED:"false",APNA_VOICE_AGENT_ENABLED:String(!family),PORT:String(port)});
const server=createServer();
server.on("error",()=>{console.error("Local APNA port unavailable. Exit the previous desktop session.");process.exit(1)});
server.listen(port,hostname,async()=>{
  console.log("Preparing local APNA",mode,"– keep this window open.");
  const build=spawnSync(process.execPath,[require.resolve("next/dist/bin/next"),"build"],{stdio:"inherit"});
  if(build.status!==0)process.exit(1);
  const app=require("next")({dev:false,hostname,port});
  await app.prepare();
  const handle=app.getRequestHandler();
  server.on("request",(req,res)=>{
    const host=hostname+":"+port;
    if(req.headers.host!==host || req.headers["sec-fetch-site"]==="cross-site" ||
       (req.headers.origin && req.headers.origin!=="http://"+host)){
      res.writeHead(403);res.end();return;
    }
    delete req.headers["x-forwarded-host"];
    delete req.headers["x-forwarded-proto"];
    return handle(req,res);
  });
  const env={PIHU_APNA_MODE:mode};
  for(const k of ["SystemRoot","WINDIR","LOCALAPPDATA","APPDATA","TEMP","TMP","ProgramFiles","ProgramFiles(x86)","USERPROFILE","PATH","ProgramData","SystemDrive","COMSPEC"])
    if(process.env[k])env[k]=process.env[k];
  const desktop=spawn(path.resolve("../runtime/Living Pihu.exe"),[],{env});
  desktop.on("error",()=>{console.error("Desktop launch failed");process.exit(1)});
  desktop.on("exit",()=>process.exit(0));
});
