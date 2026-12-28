import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
// Rasterize separate joints from the same APNA illustration at 3x.
const {buildSync}=require("esbuild");
const bundle=buildSync({stdin:{contents:`
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {Pihu} from "./src/components/Pihu";
module.exports=(scene,prop)=>renderToStaticMarkup(<Pihu scene={scene} prop={prop} size={160}/>);`,resolveDir:process.cwd(),loader:"tsx"},bundle:true,platform:"node",jsx:"automatic",write:false});
const out={};
new Function("module","require",bundle.outputFiles[0].text)(out,require);
(async()=>{
 const b=await require(process.env.PW_CORE_PATH||"playwright").chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 const p=await b.newPage({viewport:{width:160,height:160},deviceScaleFactor:3});
 for(const [scene,color] of Object.entries({sharma:"#ba3925",chatterjee:"#aa2535",iyer:"#602856"})){
 for(const [part,sel] of Object.entries({body:".pi-hop",wing:".pi-wing",head:".pi-head",eyes:".pi-eye",blink:".pi-smile",hand:".pi-wave",phone:".pi-wave",radio:".pi-wave",letter:".pi-wave"})){
 await p.setContent('<style>body{margin:0;--primary:'+color+'}</style>'+out.exports(scene,part));
 await p.evaluate(({part,sel})=>{
 const svg=document.querySelector("svg");
 svg.querySelectorAll(":scope > ellipse").forEach(n=>n.remove());
 if(part==="body")svg.querySelectorAll(".pi-head,.pi-wing,.pi-wave").forEach(n=>n.remove());
 if(part==="head")svg.querySelectorAll(".pi-eye,.pi-smile").forEach(n=>n.remove());
 if(part==="letter")svg.querySelector(sel).insertAdjacentHTML("afterbegin",'<g transform="rotate(-16 120 102)"><rect x="97" y="87" width="48" height="33" rx="5" fill="#fff4d2" stroke="#7b3d29" stroke-width="3"/><path d="M98 90l23 16 23-16" stroke="#af613e" stroke-width="3" fill="none"/><circle cx="121" cy="104" r="5" fill="#db4235"/></g>');
 const nodes=[...svg.querySelectorAll(sel)];
 for(const n of svg.querySelectorAll(".pi-hop,.pi-hop *"))if(!nodes.some(x=>n.contains(x)||x.contains(n)))n.remove();
 },{part,sel});
 await p.screenshot({omitBackground:true,path:process.argv[2]+"/"+scene+"-"+part+".png"});
 }
 }
 }finally{await b.close()}
})();
