import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)(process.env.PW_CORE_PATH||"playwright-core");
const base=process.env.APNA_BASE_URL;
assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(base));
const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
const wav=Buffer.alloc(480044);
wav.write("RIFF");wav.writeUInt32LE(wav.length-8,4);wav.write("WAVEfmt ",8);
for(const [pos,val] of [[16,16],[24,8000],[28,16000],[40,wav.length-44]]) wav.writeUInt32LE(val,pos);
for(const [pos,val] of [[20,1],[22,1],[32,2],[34,16]])wav.writeUInt16LE(val,pos);
wav.write("data",36);
const errors=[];
async function check(name,fn){
 const p=await b.newPage({reducedMotion:"reduce",viewport:{width:360,height:740}});
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));
 const id=x=>p.getByTestId(x), btn=name=>p.getByRole('button',{name,exact:true});
 const sent=[];
 await p.route('**/api/**',r=>{
 const path=new URL(r.request().url()).pathname;
 if(path.endsWith('/narrate')||path.endsWith('/translate')){
 sent.push(r.request().postDataJSON());
 return r.fulfill({json:path.endsWith('/translate')?{translatedText:"Translated recipe."}:{audioBase64:wav.toString('base64'),mimeType:'audio/wav'}})}
 return r.fulfill({status:503,json:{enabled:false}})});
 try {await p.goto(base,{timeout:45000,waitUntil:"domcontentloaded"});await btn("Skip intro").click();await fn(p,id,btn,sent);console.log("PASS",name)}
 catch(e){errors.push(name+': '+e.message.slice(0,350));console.log(errors.at(-1),(await p.locator('body').innerText()).slice(-330))}
 finally{await p.close()}
}
await check("Calls source",async(p,id,btn,sent)=>{
 await id('ghar-ask-dadi').click();await id('listen-question').click();await p.locator('.apna-mini-expand').click();
 await p.getByRole("dialog").getByText(sent[0].text,{exact:true}).waitFor();
 await btn('Close sheet').click();await btn('Dismiss mini player').click();
});
await check("Virasat consent",async(p,id,btn,sent)=>{
 await id("ghar-see-recipe").click();await id('read-lines').click();
 await p.locator('[data-saathi-control="memory-play"]').click();await p.waitForTimeout(350);assert.equal(sent.length,0);
 const preview=await id('ai-passage').innerText();await p.keyboard.press("Escape");assert.equal(sent.length,0);
 await p.locator('[data-saathi-control="memory-play"]').click();await id('approve-passage').click();await p.locator('audio').first().waitFor({state:"attached"});assert.equal(sent[0].text,preview)
});
await check("Review draft",async(p,id,btn)=>{
 await id('ghar-reply').click();await p.getByRole('button',{name:/Or type/i}).click();await p.locator('textarea').fill('Keep this message');await p.getByRole('button',{name:/review/i}).click();
 await btn('Back to recorder').click();await p.keyboard.press('Escape');await btn('Back to recorder').waitFor();assert.equal(await p.locator('textarea').inputValue(),'Keep this message');
 await btn('Back to recorder').click();await btn('Discard note').click();await btn('Back to Ghar').waitFor();
});
for(const [family,viewer,name,open] of [
 ["sharma","Dadi",/रोहन|Rohan/,"अधूरी बात देखें"],
 ["chatterjee","Ma",/মিলি|Mili/,"কথা বাকি দেখুন"],
 ["iyer","Paati",/கவின்|Kavin/,"அழைப்புகளைத் திற"]
])await check(viewer+" playback and contact",async(p,id,btn,sent)=>{
 if(family!=="sharma"){
  await id("ghar-family-switch").click();
  await p.locator('[data-family-option="'+family+'-sandbox"]').click();
 }
 await p.locator(".apna-bottom-nav:visible button").last().click();
 await p.locator(".family-album button").filter({hasText:family==="chatterjee" ? "মা" : family==="iyer" ? "பாட்டி" : viewer}).first().click();
 await id("elder-letter").waitFor();
 await p.locator('[data-tour="listen"]').click();
 await p.locator("button.apna-play-circle").click();
 const paused=value=>p.waitForFunction(v=>document.querySelector("audio")?.paused===v,value);
 await paused(false);
 assert.equal(sent[0].voiceFamily,family);
 await p.locator(".apna-subpage-header button").first().click();
 await id("elder-playback").waitFor();
 assert.match(await id("elder-playback").innerText(),name);
 await p.locator(".elder-player").click();await paused(true);
 await p.locator(".elder-player").click();await paused(false);
 await id("stop-source").click();await id("elder-playback").waitFor({state:"hidden"});
 assert(await p.evaluate(()=>Array.from(document.querySelectorAll("audio")).every(a=>a.paused)));assert.equal(sent.length,1);
 await p.locator('[data-tour="call"]').click();assert.match(await p.getByRole("dialog").innerText(),name);
 await p.keyboard.press("Escape");await btn(open).click();
 await id("listen-question").click();await p.waitForTimeout(750);assert.equal(sent.length,2);assert.match(sent.at(-1).text,name);
});
await check("Live unavailable → Ask Pihu",async(p,id,btn)=>{
 await id("ghar-ask-dadi").click();await btn("Voice guide").click();
 await btn("Ask Pihu one question").click();await p.locator(".pi-question").waitFor();
});
await check("Whole memory disclosure",async(p,id,btn,sent)=>{
 await id("ghar-see-recipe").click();
 await p.locator('[data-saathi-control="memory-play"]').click();
 const full=await id("ai-passage").innerText();assert(full.includes("कच्चे आम"));assert(full.includes("नमक"));
 await btn("Cancel").click();assert.equal(sent.length,0);
});
await check("Radio Escape closes only language picker",async(p)=>{
 await p.locator('[data-tour="listen"]').click();
 await p.getByRole("button",{name:/Change radio language/}).click();
 await p.getByRole("dialog").waitFor();
 await p.keyboard.press("Escape");
 await p.getByRole("dialog").waitFor({state:"hidden"});
 await p.locator("button.apna-play-circle").waitFor();
});

// Check all eight viewer → portrait → voice routes with synthetic audio.
for(const [family,viewer,portrait,actor] of [
 ['sharma','rohan','dadi','dadi'],['chatterjee','mili','ma','dadi'],['iyer','kavin','paati','dadi'],
 ['sharma','anjali','papa','papa'],['sharma','papa','anjali','anjali'],
 ['sharma','dadi','rohan','rohan'],['chatterjee','ma','mili','rohan'],['iyer','paati','kavin','rohan']
])await check(viewer+" receives "+portrait,async(p,id,btn,sent)=>{
 if(family!=="sharma"){
  await id("ghar-family-switch").click();
  await p.locator('[data-family-option="'+family+'-sandbox"]').click();
 }
 if(!["rohan","mili","kavin"].includes(viewer)){
  await p.locator(".apna-bottom-nav:visible button").last().click();
  await p.locator('.family-album [data-portrait="'+viewer+'"]').click()
 }
 const area=id(["ma","paati","dadi"].includes(viewer)?"elder-letter":"ghar-letter");
 await area.locator('[data-portrait="'+portrait+'"]').first().waitFor();
 await p.locator('[data-tour="listen"]').click();
 await p.locator("button.apna-play-circle").click();
 await p.waitForFunction(()=>document.querySelector('audio')?.paused===false);
 assert.equal(sent[0].voiceFamily,family);
 assert.equal(sent[0].actorId,actor);
});
await b.close(); assert.deepEqual(errors,[]);
