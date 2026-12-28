import {createRequire} from "node:module";
import assert from "node:assert/strict";
const require=createRequire(import.meta.url);
const b=await require(process.env.PW_CORE_PATH||"playwright").chromium.launch({executablePath:process.env.CHROME_PATH,args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
try{
const fid="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",uid="22222222-2222-4222-8222-222222222222",sender="11111111-1111-4111-8111-111111111111";
const notes=[{id:"44444444-4444-4444-8444-444444444444",family_id:fid,sender_id:sender,recipient_id:uid,transcript:"confidential sample",source_locale:"en-IN",created_at:new Date().toISOString(),source_type:"typed",read_at:null}];
const members=[uid,sender].map((user_id,i)=>({user_id,family_id:fid,display_name:i?"Private Sender":"Private Elder",simple_view:!i,avatar_key:i?"rohan":"dadi",preferred_locale:"en-IN",relationship:"Member",id:user_id}));
const hosted=process.env.APNA_TEST_PORTABLE==="1";
for(const family of [false,true]){
 const p=await b.newPage({viewport:{width:450,height:820}});
 p.setDefaultTimeout(8000);
 const errors=[],posts=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(({family,uid})=>{
  if(family)localStorage.setItem("apna-private-session-v1",JSON.stringify({accessToken:"fixture-only",userId:uid}));
  window.chrome.webview=Object.assign(new EventTarget(),{postMessage:m=>{window.snap=JSON.parse(m)}});
  window.send=action=>window.chrome.webview.dispatchEvent(new MessageEvent("message",{data:{action,token:window.snap.token}}));
 },{family,uid});
 await p.route("**/api/**",r=>{
  const path=new URL(r.request().url()).pathname;
  if(r.request().method()==="POST")posts.push(path);
  const json=path==="/api/family"?{family:{id:fid,name:"Test"},members}:path==="/api/family/notes"?{notes}:path.endsWith("transcribe")?{transcript:family?"Show updates":"listen"}:path.endsWith("narrate")?{audioBase64:"UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA=="}:{enabled:false,sarvamConfigured:hosted};
  return r.fulfill({json});
 });
 await p.goto("http://127.0.0.1:"+(hosted?(family?43173:43172):(family?43171:43170)));
 await p.waitForFunction(()=>window.snap?.actions?.voice);
 const snap=await p.evaluate(()=>window.snap);
 assert.equal(snap.senior,family);
 assert.equal(snap.mail,true);
 if(family){
   for(const word of ["Private Elder","Private Sender",uid,fid,"confidential"])assert(!JSON.stringify(snap).includes(word));
   assert(!snap.actions.call && !snap.actions.busy);
   notes.length=0;
   await p.evaluate(()=>window.dispatchEvent(new Event("online")));
   await p.waitForFunction(()=>!window.snap.mail);
   console.log("private elder, anonymous unread, withdrawal sync passed");
 }else{
   assert.match(snap.hello,/Rohan/);
   if(hosted){
     await p.evaluate(()=>window.send("voice"));
     const mic=p.getByTestId("turn-mic");
     await mic.click();
     await p.waitForTimeout(750);
     await mic.click();
     await p.getByTestId("turn-next").waitFor();
     await p.waitForTimeout(300);
     assert(posts.includes("/api/notes/transcribe") && posts.includes("/api/narrate"));
     await p.evaluate(()=>window.dispatchEvent(new Event("pihu-suspend")));
     await p.getByRole("dialog").waitFor({state:"hidden"});
     console.log("Guest Pihu mic, mocked transcript, spoken suggestion and suspend passed");
   }
   await p.evaluate(()=>window.send("learning"));
   await p.waitForFunction(()=>window.snap.actions.forget);
   await p.getByTestId("ghar-family-switch").click();
   await p.locator('[data-family-option="chatterjee-sandbox"]').click();
   await p.waitForFunction(()=>window.snap.scene==="chatterjee" && window.snap.actions.voice);
   const other=await p.evaluate(()=>window.snap);
   assert.match(other.hello,/Mili/);assert(!other.actions.forget);
   console.log("Rohan → Mili, learning isolation passed");
 }
 await p.evaluate(()=>window.send("voice"));
 await p.getByRole("dialog").waitFor();
 if(family){
   await p.getByText("Start microphone",{exact:true}).click();
   await p.getByText("Finish command",{exact:true}).waitFor();
   await p.waitForTimeout(420);
   await p.getByText("Finish command",{exact:true}).click();
   await p.getByText("Show updates",{exact:true}).waitFor();
   await p.waitForTimeout(300);
   assert.deepEqual(posts,["/api/notes/transcribe","/api/narrate"]);
   await p.evaluate(()=>window.dispatchEvent(new Event("pihu-suspend")));
   await p.getByRole("dialog").waitFor({state:"hidden"});
   console.log("mock Saaras → reviewed selection + Bulbul, hide cleanup passed");
 }
 assert.deepEqual(errors,[]);await p.close();
}
}finally{await b.close()}
