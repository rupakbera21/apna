import {useLayoutEffect,useRef} from "react";
import {learningHint,markKnock,suggest,perchText,emptyPref,type Choice} from "@/lib/pihu-companion";
import type {Perch} from "./PihuCompanion";
import {pihuLines} from "@/lib/pihu";
import {getUiCatalog} from "@/lib/i18n/messages";
import type {SupportedLocale} from "@/lib/contracts";

import {desktopNudge} from "@/lib/desktop-pihu";
type Host = {postMessage:(s:string)=>void} & EventTarget;
type Context = {
  signedOut:boolean; privateMode:boolean; viewer:string; voice:()=>void; status?:string; identity:string; scene:string; locale:SupportedLocale; senior:boolean;
  available:boolean; fresh:boolean; due:boolean; blocked:boolean;
  perch:Perch; ready:()=>boolean; run:(choice:Choice)=>void;
};

// Only the packaged demo or dedicated local app can participate. No private names, IDs or note contents cross IPC.
export function useWindowsPihu(p:Context){
  const last=useRef(""), generation=useRef(""), key=useRef(""), since=useRef(0);
  useLayoutEffect(()=>{
    const live=["http://127.0.0.1:43170","http://127.0.0.1:43171","http://127.0.0.1:43172","http://127.0.0.1:43173"].includes(location.origin);
    if(!live && location.origin!=="https://pihu.example")return;
    const host=(window as Window & {chrome?:{webview?:Host}}).chrome?.webview;
    if(!host)return;
    const {locale,scene,available,perch,blocked,due,fresh}=p;
    const copy=pihuLines(locale,p.senior,""), ui=getUiCatalog(locale);
    const locked=blocked || !perch.ready;
    const actions:Partial<Record<Choice|"voice"|"learning"|"quiet"|"forget",string>>={guide:"APNA"};
    if(!locked){
      if(live){
        const [,wake,,learn,forget]=perchText(locale);
        actions.voice=location.port==="43172"?"Pihu · "+locale:"Pihu · हिन्दी / English";
        actions.quiet=perch.quiet?wake:copy.quiet;
        actions.learning=(perch.pref.learn?"✓ ":"")+learn;
        if(perch.pref.learn)actions.forget=forget;
      }
      if(p.privateMode && available)actions.listen=ui.home.latestFromHome;
      if(!p.privateMode && available)Object.assign(actions,{listen:ui.dadi.listenFamily,call:ui.home.planCall,busy:copy.busy});
      if(due)actions.plan=ui.home.planCall;
    }
    const choice=locked || perch.quiet ? "guide" : p.privateMode ? (available?"listen":"guide") : suggest(perch.pref,fresh,due,available);
    const signature=JSON.stringify([p.identity,scene,locale,locked,perch.quiet,fresh,due,actions,choice]);
    if(signature!==key.current){
      generation.current=crypto.randomUUID();
      key.current=signature;
      since.current=Date.now();
    }
    const token=generation.current;
    const payload=JSON.stringify({token,learningInfo:learningHint(locale),scene:scene.split("-").pop(),locale,senior:p.senior,status:p.status,hello:copy.hello+(p.privateMode || p.signedOut?"":" · "+p.viewer),catchMe:copy.catchMe,
      actions,choice,quiet:perch.quiet,mail:!locked && fresh && !perch.quiet});
    if(payload!==last.current){host.postMessage(payload);last.current=payload}
    const receive=(event:Event)=>{
      const m=(event as MessageEvent).data;
      if(m?.token!==token || locked || !p.ready())return;
      if(m.action==="tick"){
        const now=Date.now();
        if(!perch.quiet && (fresh || due || (!p.privateMode && perch.pref.learn && available)) && desktopNudge(perch.pref,p.senior,due,since.current,now) && !document.querySelector("input:focus,textarea:focus")){
          since.current=now;
          perch.update(x=>markKnock(x,now));
          host.postMessage(JSON.stringify({token,knock:true}));
        }
      }else if(Object.prototype.hasOwnProperty.call(actions,m.action)){
        if(m.action==="quiet")return perch.mute();
        if(m.action==="forget")return perch.update(x=>({...x,learn:false,scores:emptyPref().scores,periods:[],ignored:false}));
        if(m.action==="learning")return perch.update(x=>x.learn?{...x,learn:false,scores:[0,0,0],periods:[],ignored:false}:{...x,learn:true});
        if(m.action==="voice")return p.voice();
        perch.choose(m.action);
        p.run(m.action);
      }
    };
    host.addEventListener("message",receive);
    return ()=>host.removeEventListener("message",receive);
  });
}
