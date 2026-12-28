import { tunePihuClip } from "@/lib/pihu-tone";
import {useLayoutEffect,useRef,useState} from "react";
import {BottomSheet} from "@/components/BottomSheet";
import {Pihu} from "@/components/Pihu";
import {privateCommand} from "@/lib/desktop-pihu";

// Short, opt-in commands. The assistant never receives an inbox, a name or a contact.
export function PrivatePihu({hi,senior,close,go}:{hi:boolean; senior:boolean;close:()=>void;go:(where:"home"|"family")=>void}){
  const [phase,set]=useState<"idle"|"starting"|"recording"|"waiting"|"error"|"unknown"|"updates"|"home"|"family">("idle");
  const job=useRef<AbortController|null>(null);
  function cancel(){job.current?.abort();job.current=null}
  useLayoutEffect(()=>{
    const hide=()=>{cancel();close()};
    window.addEventListener("pagehide",hide);
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("pihu-suspend",hide);
    return ()=>{cancel();window.removeEventListener("pagehide",hide);document.removeEventListener("visibilitychange",hide);window.removeEventListener("pihu-suspend",hide)};
  },[close]);
  const recorder=useRef<MediaRecorder|null>(null);
  const locale=hi?"hi-IN":"en-IN";
  async function start(){
    cancel();
    const controller=job.current=new AbortController(),signal=controller.signal;
    set("starting");
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      const end=()=>stream.getTracks().forEach(t=>t.stop());
      if(signal.aborted){end();return}
      signal.addEventListener("abort",end,{once:true});
      const rec=recorder.current=new MediaRecorder(stream);
      const chunks:Blob[]=[];
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      const timer=setTimeout(()=>{if(rec.state==="recording")rec.stop()},6000);
      signal.addEventListener("abort",()=>{clearTimeout(timer);rec.onstop=null;if(rec.state==="recording")rec.stop()},{once:true});
      rec.onerror=()=>{if(!signal.aborted){controller.abort();set("error")}};
      rec.onstop=async()=>{
        clearTimeout(timer);end();
        if(signal.aborted)return;
        set("waiting");
        const form=new FormData();
        form.set("file",new Blob(chunks,{type:rec.mimeType}),"command.webm");
        form.set("language_code",locale);
        try{
          const res=await fetch("/api/notes/transcribe",{method:"POST",body:form,signal});
          if(!res.ok)throw Error();
          const result=privateCommand((await res.json()).transcript);
          if(signal.aborted)return;
          set(result);
          const text=hi?({home:"घर चलें?",updates:"संदेश देखें?",family:"परिवार खोलें?",unknown:"कृपया फिर से बोलिए।"})[result]:
            ({home:"Go home?",updates:"Show updates?",family:"Open family?",unknown:"Please try again."})[result];
          const reply=await fetch("/api/narrate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,actorId:"pihu",languageCode:locale}),signal});
          if(!reply.ok)return;
          const audio=new Audio("data:audio/wav;base64,"+(await reply.json()).audioBase64);
          tunePihuClip(audio);
          if(signal.aborted)return;
          signal.addEventListener("abort",()=>audio.pause(),{once:true});
          await audio.play();
        }catch{if(!signal.aborted)set(prev=>prev==="waiting"?"error":prev)}
      };
      rec.start();set("recording");
    }catch{if(!signal.aborted){controller.abort();set("error")}}
  }
  const busy=phase==="starting"||phase==="waiting";
  return <BottomSheet open title="Pihu · APNA" onClose={close}>
    <div style={{textAlign:"center",padding:"8px 16px 24px"}}>
      <Pihu mood={phase==="recording"?"listening":busy?"thinking":"idle"}/>
      <h3>{hi?(senior?"नमस्ते। कृपया बताइए।":"हाय! क्या करें?"):(senior?"Hello. How can I help you?":"Hi! What shall we do?")}</h3>
      <p>{hi?"‘घर’, ‘परिवार’ या ‘अपडेट दिखाओ’ बोलें। माइक दबाने पर आपकी 6 सेकंड तक की आवाज़ Sarvam को भेजी जाएगी।":"Say “Home”, “Family” or “Show updates”. Starting sends up to 6 seconds of your voice to Sarvam."}</p>
      <p role="status">{busy?"…":phase==="unknown"||phase==="error"?(hi?"फिर से कोशिश करें":"Please try again"):""}</p>
      {(phase==="home"||phase==="family"||phase==="updates")&&<button className="apna-btn-primary" onClick={()=>go(phase==="family"?"family":"home")}>{hi?({home:"घर",family:"परिवार",updates:"संदेश देखें"})[phase]:({home:"Home",family:"Family",updates:"Show updates"})[phase]}</button>}
      <button className="apna-btn-secondary" disabled={busy} onClick={()=>{if(phase==="recording"){if(recorder.current?.state==="recording")recorder.current.stop()}else void start()}}>{phase==="recording"?(hi?"रोकें और भेजें":"Finish command"):(hi?"माइक शुरू करें":"Start microphone")}</button>
    </div>
  </BottomSheet>
}
