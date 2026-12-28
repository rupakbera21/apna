import {useLayoutEffect,useRef} from "react";
import {mayKnock,markKnock,suggest,knockDelay,type Choice} from "@/lib/pihu-companion";
import type {Perch} from "./PihuCompanion";
import {pihuLines} from "@/lib/pihu";
import {getUiCatalog} from "@/lib/i18n/messages";
import type {SupportedLocale} from "@/lib/contracts";

type Host = {postMessage:(s:string)=>void} & EventTarget;
type Context = {
  identity:string; scene:string; locale:SupportedLocale; senior:boolean;
  available:boolean; fresh:boolean; due:boolean; blocked:boolean;
  perch:Perch; ready:()=>boolean; run:(choice:Choice)=>void;
};

// Only the packaged virtual origin can participate. No note contents, names or IDs cross IPC.
export function useWindowsPihu(p:Context){
  const last=useRef(""), generation=useRef(""), key=useRef(""), since=useRef(0);
  useLayoutEffect(()=>{
    if(location.origin!=="https://pihu.example")return;
    const host=(window as Window & {chrome?:{webview?:Host}}).chrome?.webview;
    if(!host)return;
    const {locale,scene,available,perch,blocked,due,fresh}=p;
    const copy=pihuLines(locale,p.senior,""), ui=getUiCatalog(locale);
    const locked=blocked || !perch.ready;
    const actions:Partial<Record<Choice,string>>={guide:"APNA"};
    if(!locked){
      if(available)Object.assign(actions,{listen:ui.dadi.listenFamily,call:ui.home.planCall,busy:copy.busy});
      if(due)actions.plan=ui.home.planCall;
    }
    const choice=locked || perch.quiet ? "guide" : suggest(perch.pref,fresh,due,available);
    const signature=JSON.stringify([p.identity,scene,locale,locked,perch.quiet,fresh,due,actions,choice]);
    if(signature!==key.current){
      generation.current=crypto.randomUUID();
      key.current=signature;
      since.current=Date.now();
    }
    const token=generation.current;
    const payload=JSON.stringify({token,scene:scene.split("-").pop(),locale,hello:copy.hello,catchMe:copy.catchMe,
      actions,choice,quiet:perch.quiet,mail:!locked && fresh && !perch.quiet});
    if(payload!==last.current){host.postMessage(payload);last.current=payload}
    const receive=(event:Event)=>{
      const m=(event as MessageEvent).data;
      if(m?.token!==token || locked || !p.ready())return;
      if(m.action==="tick"){
        const now=Date.now();
        if(!perch.quiet && (fresh || due || (perch.pref.learn && available)) && mayKnock(perch.pref,now)
          && now-since.current>=knockDelay(perch.pref,due) && !document.querySelector("input:focus,textarea:focus")){
          since.current=now;
          perch.update(x=>markKnock(x,now));
          host.postMessage(JSON.stringify({token,knock:true}));
        }
      }else if(Object.prototype.hasOwnProperty.call(actions,m.action)){
        perch.choose(m.action);
        p.run(m.action);
      }
    };
    host.addEventListener("message",receive);
    return ()=>host.removeEventListener("message",receive);
  });
}
