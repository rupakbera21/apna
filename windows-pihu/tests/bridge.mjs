import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const assert=require('node:assert/strict'),path=require('node:path');
const root=process.argv[2];
(async()=>{
 const b=await require(process.env.PW_CORE_PATH||"playwright").chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 const p=await b.newPage({viewport:{width:448,height:817}});
 p.setDefaultTimeout(8500);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route("**/*",r=>{
 const u=new URL(r.request().url());
 if(u.hostname!=="pihu.example")return r.abort();
 if(u.pathname.startsWith("/api/"))return r.fulfill({status:503,json:{enabled:false,sarvamConfigured:false}});
 return r.fulfill({path:path.join(root,decodeURIComponent(u.pathname))});
 });
 await p.addInitScript(()=>{
  window.chrome.webview=Object.assign(new EventTarget(),{postMessage:msg=>{window.current=JSON.parse(msg)}});
  window.send=(action,token=window.current.token)=>window.chrome.webview.dispatchEvent(new MessageEvent("message",{data:{token,action}}));
 });
 await p.goto("https://pihu.example/index.html");
 const wait=f=>p.waitForFunction(name=>window.current?.scene===name && window.current.actions?.call,f);
 await wait("sharma");
 const first=await p.evaluate(()=>window.current);
 console.log(first);
 for(const scene of ['chatterjee','iyer']){
 await p.getByTestId('ghar-family-switch').click();
 await p.locator('[data-family-option="'+scene+'-sandbox"]').click();
 await wait(scene);
 await p.evaluate(t=>window.send('call',t),first.token);
 await p.waitForTimeout(180);
 assert.equal(await p.getByRole('dialog').count(),0);
 console.log(scene,'stale command rejected');
 }
 await p.evaluate(()=>window.send('call'));
 const dialog=await p.getByRole('dialog').innerText();
 console.log(dialog.slice(0,120));assert.match(dialog,/Paati|பாட்டி/);
 await p.reload();await wait("iyer");
 await p.evaluate(()=>window.send("busy"));await p.waitForTimeout(500);
 console.log((await p.locator("body").innerText()).slice(0,230));
 assert.ok(await p.locator('textarea').count());
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();
