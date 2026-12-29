import { createRequire } from "node:module";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)(process.env.PW_CORE_PATH || "playwright-core");
const url=process.env.APNA_BASE_URL||"http://127.0.0.1:44170";
assert(["localhost","127.0.0.1"].includes(new URL(url).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const page=await browser.newPage({viewport:{width:360,height:650}});
const id=s=>page.getByTestId(s);
page.setDefaultTimeout(15000);
const errors=[];
page.on("pageerror",e=>errors.push(e.message));
await page.route("**/api/**",r=>r.fulfill({json:{sarvamConfigured:false,enabled:false}}));
async function browse(){
  for(const pos of [10,160,20,175,15,185]){
    await page.evaluate(y=>window.scrollTo({top:y,behavior:"instant"}),pos);
    await page.waitForTimeout(80);
  }
}
try{
  await page.clock.install();
  await page.goto(url);
  for (const name of ["60-second demo with Pihu →", "See the memory", "Find a question", "Show me the controls"]) {
    await page.getByRole("button",{name,exact:true}).click();
  }
  assert.equal(await id("pi-tour-toggle").getAttribute("aria-checked"),"true");
  await page.waitForTimeout(450);
  if(process.env.APNA_E2E_OUT)await page.screenshot({path:process.env.APNA_E2E_OUT+"/tour.png"});
  for(let i=0;i<5;i++){
    await page.waitForTimeout(160);
    const key=["listen","call","reply","memory","family"][i];
    const target=await page.locator('[data-tour="'+key+'"]').filter({visible:true}).boundingBox();
    const rect=await page.locator(".pi-ring").boundingBox();
    const card=await page.locator(".pi-tour").boundingBox();
    console.log(key,target,rect,card);
    assert.ok(target && rect && Math.abs(target.x-rect.x-4)<2 && Math.abs(target.y-rect.y-4)<2 && rect.y>=0 && rect.y+rect.height<=650);
    assert.ok(card.y>=0 && card.y+card.height<=650 && (card.y>=rect.y+rect.height || card.y+card.height<=rect.y));
    if(process.env.APNA_E2E_OUT)await page.screenshot({path:process.env.APNA_E2E_OUT+"/"+key+".png"});
    await id("pi-next").click();
  }
  await page.reload();
  await id("pihu").waitFor();
  await page.waitForTimeout(500);
  assert.equal(await id("pi-welcome").count(),0);
  await id("pihu").click();
  for(const state of ["false","true","false"]){
    assert.equal(await id("pi-tour-toggle").getAttribute("aria-checked"),state);
    await id("pi-tour-toggle").click();
  }
  await page.reload();
  await id("pihu").waitFor();
  await browse();
  assert.equal(await id("pi-idle-help").count(),0);
  await page.clock.fastForward(26000);
  await browse();
  await page.clock.fastForward(24000);
  assert.equal(await id("pi-idle-help").count(),0);
  await page.clock.fastForward(22000);
  await id("pi-idle-help").waitFor();
  await id("pi-idle-help").locator("button").last().click();
  await page.clock.fastForward(47000);
  assert.equal(await id("pi-idle-help").count(),0);
  await page.evaluate(()=>sessionStorage.removeItem("apna.pihu.idle.v1"));
  await page.reload();
  await id("pihu").waitFor();
  await page.clock.fastForward(47000);
  await id("pi-idle-help").locator("button").first().click();
  await id("pi-tour-action").waitFor();
  assert.equal(await id("pi-tour-toggle").getAttribute("aria-checked"),"true");
  await page.addInitScript(()=>document.addEventListener("DOMContentLoaded",()=>{
    document.documentElement.setAttribute("data-pihu-desktop","");
    document.documentElement.setAttribute("data-pihu-open","");
  }));
  await page.reload();
  await id("pi-tour-action").waitFor();
  assert.equal(await id("pi-tour-toggle").getAttribute("aria-checked"),"true");
  await id("pi-tour-toggle").click();
  assert.equal(await id("pi-tour-toggle").getAttribute("aria-checked"),"false");
  await page.reload();
  await id("pihu").waitFor();
  await page.waitForTimeout(600);
  assert.equal(await id("pi-tour-action").count(),0);
  assert.deepEqual(errors,[]);
  console.log("PASS welcome, five steps, return, switch, dwell, dismissal and cooldown");
}catch(e){
 console.log(await page.evaluate(()=>[window.scrollY,document.body.scrollHeight,document.body.innerText.slice(0,150)]),errors);
 throw e;
}finally{await browser.close()}
