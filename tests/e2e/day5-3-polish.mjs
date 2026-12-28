import {createRequire} from "node:module";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)(process.env.PW_CORE_PATH || "playwright-core");
const base=process.env.APNA_BASE_URL;
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const browser=await chromium.launch({executablePath: process.env.CHROME_PATH});
const errors=[];
try {
 for (const [family,elder] of [["sharma","dadi"],["chatterjee","ma"],["iyer","paati"]]) {
  const p=await browser.newPage({viewport:{width:360,height:740},reducedMotion:"reduce"});
  p.on("pageerror",e=>errors.push(e.message));
  p.setDefaultTimeout(12000);
  const id=k=>p.getByTestId(k);
  await p.route("**/api/**",r=>r.fulfill({status:503,json:{enabled:false}}));
  await p.goto(base,{waitUntil:"domcontentloaded",timeout:45000});
  await p.getByRole("button",{name:"Skip intro",exact:true}).click();
  if(family!=="sharma"){
   await id("ghar-family-switch").click();
   await p.locator('[data-family-option="'+family+'-sandbox"]').click();
  }
  for(const mode of ["home","senior"]){
   if(mode==="senior"){
    await p.locator(".apna-bottom-nav:visible button").last().click();
    await p.locator('.family-album [data-portrait="'+elder+'"]').click();
    await p.locator(".apna-size-btn").last().click();
   }
   await id("ghar-saathi").waitFor();
   await id("weekly-brief").waitFor();
   await p.evaluate(()=>document.fonts.ready);
   for(const width of [320,360,390,412,1024,1440]){
    await p.setViewportSize({width,height:width<500?740:900});
    await p.waitForTimeout(200);
    const issues=await p.evaluate(()=>{
     const problems=[];
     if(document.documentElement.scrollWidth>innerWidth+1) problems.push("page overflow");
     for(const el of document.querySelectorAll("main button, main .apna-content, main .pi-guide")){
      const r=el.getBoundingClientRect();
      if(r.width && (r.left < -1 || r.right>innerWidth+1 || el.scrollWidth>el.clientWidth+2))
        problems.push(el.className+" "+Math.round(r.right)+" "+(el.scrollWidth-el.clientWidth));
     }
     if(document.querySelectorAll("main .pihu").length!==1) problems.push("mascot count");
     return problems;
    });
    if(issues.length) errors.push({family,mode,width,issues});
    if(process.env.APNA_E2E_OUT && [320,1440].includes(width))
      await p.screenshot({path:process.env.APNA_E2E_OUT+"/"+family+mode+width+".png"});
   }
   await p.setViewportSize({width:360,height:740});
   await id("weekly-brief").click();
   await id("weekly-body").waitFor();
   await p.keyboard.press("Escape");
   await id("weekly-body").waitFor({state:"hidden"});
   console.log(family,mode,"checked");
  }
  await p.close();
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close()}
