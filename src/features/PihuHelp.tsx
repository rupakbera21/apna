import {useEffect,useLayoutEffect,useRef,useState} from "react";
import type {SupportedLocale} from "@/lib/contracts";
import {Pihu} from "@/components/Pihu";
import {getUiCatalog} from "@/lib/i18n/messages";

export const guidance:Record<SupportedLocale,[string,string,string,string,string,string,string,string,string]>={
"en-IN":["First-time tour","Show me around","Want a hand?","Next","Listen to news from home in your language.","See who you’ll call before you dial.","Busy? Leave a voice note and review it first.","Open a memory to find a question for your next call.","Switch profiles to see what they received."],
"hi-IN":["पहली बार की गाइड","मुझे ऐप दिखाओ","कुछ मदद करूँ?","आगे","अपनी भाषा में घर की खबर सुनिए।","फ़ोन लगाने से पहले देखिए किसे कॉल करेंगे।","समय नहीं है? आवाज़ में जवाब रिकॉर्ड करके पहले जाँच लें।","यादें खोलिए, अगली कॉल के लिए सवाल मिलेगा।","प्रोफ़ाइल बदलकर देखिए किसे क्या मिला।"],
"bn-IN":["প্রথমবারের গাইড","অ্যাপটা দেখাও","সাহায্য করব?","পরের ধাপ","নিজের ভাষায় বাড়ির খবর শুনুন।","ফোন করার আগে দেখে নিন কাকে করবেন।","ব্যস্ত? উত্তর রেকর্ড করে আগে শুনে নিন।","স্মৃতি খুলে পরের ফোনের জন্য প্রশ্ন খুঁজুন।","প্রোফাইল বদলে দেখুন কে কী পেয়েছে।"],
"ta-IN":["முதல் அறிமுகம்","சுற்றிக் காட்டு","உதவவா?","அடுத்து","உங்கள் மொழியில் வீட்டுச் செய்தியைக் கேளுங்கள்.","அழைக்கும் முன் யாரை அழைக்கிறீர்கள் என்று பாருங்கள்.","நேரமில்லையா? பதிலைப் பதிவு செய்து சரிபாருங்கள்.","நினைவுகளைத் திறந்து அடுத்த அழைப்புக்கான கேள்வியைக் கண்டறியுங்கள்.","சுயவிவரத்தை மாற்றி யாருக்கு என்ன வந்தது என்று பாருங்கள்."],
"te-IN":["తొలి పరిచయం","చూపించు","సాయం కావాలా?","తర్వాత","మీ భాషలో ఇంటి వార్త వినండి.","కాల్ చేసే ముందు ఎవరికి చేస్తున్నారో చూడండి.","తీరిక లేదా? జవాబు రికార్డు చేసి సరిచూసుకోండి.","జ్ఞాపకాల్లో తదుపరి కాల్ కోసం ప్రశ్న చూడండి.","ప్రొఫైల్ మార్చి ఎవరికి ఏమి వచ్చిందో చూడండి."],
"kn-IN":["ಮೊದಲ ಪರಿಚಯ","ತೋರಿಸು","ಸಹಾಯ ಬೇಕೇ?","ಮುಂದೆ","ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮನೆಯ ಸುದ್ದಿ ಕೇಳಿ.","ಕರೆ ಮಾಡುವ ಮೊದಲು ಯಾರಿಗೆ ಎಂದು ನೋಡಿ.","ಸಮಯವಿಲ್ಲವೇ? ಉತ್ತರ ದಾಖಲಿಸಿ ಪರಿಶೀಲಿಸಿ.","ನೆನಪುಗಳಲ್ಲಿ ಮುಂದಿನ ಕರೆಗೆ ಪ್ರಶ್ನೆ ಹುಡುಕಿ.","ಪ್ರೊಫೈಲ್ ಬದಲಿಸಿ ಯಾರಿಗೆ ಏನು ಬಂದಿದೆ ನೋಡಿ."],
"ml-IN":["ആദ്യ പരിചയം","കാണിക്കൂ","സഹായിക്കട്ടെ?","അടുത്തത്","സ്വന്തം ഭാഷയിൽ വീട്ടുവാർത്ത കേൾക്കൂ.","വിളിക്കും മുമ്പ് ആരെയെന്ന് നോക്കൂ.","തിരക്കാണോ? മറുപടി റെക്കോർഡ് ചെയ്ത് പരിശോധിക്കൂ.","ഓർമകളിൽ അടുത്ത വിളിക്കുള്ള ചോദ്യം കണ്ടെത്തൂ.","പ്രൊഫൈൽ മാറ്റി ആർക്കെന്ത് കിട്ടിയെന്ന് നോക്കൂ."],
"mr-IN":["पहिली ओळख","मला दाखवा","मदत करू?","पुढे","आपल्या भाषेत घरची बातमी ऐका.","फोन करण्यापूर्वी कोणाला करणार ते पाहा.","वेळ नाही? उत्तर रेकॉर्ड करून तपासा.","आठवणींमध्ये पुढच्या फोनसाठी प्रश्न शोधा.","प्रोफाइल बदलून कोणाला काय मिळाले ते पाहा."],
"gu-IN":["પહેલી ઓળખ","મને બતાવો","મદદ કરું?","આગળ","તમારી ભાષામાં ઘરના સમાચાર સાંભળો.","ફોન કરતાં પહેલાં કોને કરશો તે જુઓ.","સમય નથી? જવાબ રેકોર્ડ કરીને તપાસો.","યાદોમાં આગામી ફોન માટે પ્રશ્ન શોધો.","પ્રોફાઇલ બદલીને કોને શું મળ્યું તે જુઓ."],
"pa-IN":["ਪਹਿਲੀ ਜਾਣ-ਪਛਾਣ","ਮੈਨੂੰ ਦਿਖਾਓ","ਮਦਦ ਕਰਾਂ?","ਅੱਗੇ","ਆਪਣੀ ਭਾਸ਼ਾ ਵਿੱਚ ਘਰ ਦੀ ਖ਼ਬਰ ਸੁਣੋ।","ਫ਼ੋਨ ਤੋਂ ਪਹਿਲਾਂ ਵੇਖੋ ਕਿਸ ਨੂੰ ਕਰਨਾ ਹੈ।","ਸਮਾਂ ਨਹੀਂ? ਜਵਾਬ ਰਿਕਾਰਡ ਕਰਕੇ ਜਾਂਚੋ।","ਯਾਦਾਂ ਵਿੱਚ ਅਗਲੀ ਕਾਲ ਲਈ ਸਵਾਲ ਲੱਭੋ।","ਪ੍ਰੋਫਾਈਲ ਬਦਲ ਕੇ ਵੇਖੋ ਕਿਸ ਨੂੰ ਕੀ ਮਿਲਿਆ।"],
"or-IN":["ପ୍ରଥମ ପରିଚୟ","ମୋତେ ଦେଖାନ୍ତୁ","ସାହାଯ୍ୟ କରିବି?","ଆଗକୁ","ନିଜ ଭାଷାରେ ଘର ଖବର ଶୁଣନ୍ତୁ।","ଫୋନ ପୂର୍ବରୁ କାହାକୁ କରିବେ ଦେଖନ୍ତୁ।","ସମୟ ନାହିଁ? ଉତ୍ତର ରେକର୍ଡ କରି ଯାଞ୍ଚ କରନ୍ତୁ।","ସ୍ମୃତିରେ ପରବର୍ତ୍ତୀ କଲ୍ ପାଇଁ ପ୍ରଶ୍ନ ଖୋଜନ୍ତୁ।","ପ୍ରୋଫାଇଲ୍ ବଦଳାଇ କାହାକୁ କଣ ମିଳିଛି ଦେଖନ୍ତୁ।"]
};

export const tourSeen="apna.pihu.intro.v1";
const hintSeen="apna.pihu.idle.v1";
let prompted=false;
export function PihuIdleHelp({scene,locale,help,label}:{scene:React.ComponentProps<typeof Pihu>["scene"];locale:SupportedLocale;help:()=>void;label:string}){
 const [visible,show]=useState(false);
 useEffect(()=>{
   if(prompted)return;
   try{if(sessionStorage.getItem(hintSeen))return}catch{}
   let timer=0,hide=0;
   const events=["scroll","wheel","pointerdown","pointermove","touchstart","keydown","input","click","focusin","visibilitychange","focus","blur"];
   function reset(e?:Event){
     if(e?.target instanceof Element && e.target.closest(".pi-help"))return;
     if(prompted && e?.type==="pointermove")return;
     clearTimeout(timer);
     show(false);
     if(prompted || document.hidden || !document.hasFocus())return;
     timer=window.setTimeout(()=>{
       if(document.hidden || !document.hasFocus() || prompted)return;
       if(document.querySelector('[role="dialog"],dialog[open],input:focus,textarea:focus,[contenteditable]:focus,select:focus')){
         reset();return;
       }
       prompted=true;
       try{sessionStorage.setItem(hintSeen,"1")}catch{}
       show(true);
       hide=window.setTimeout(()=>show(false),18000);
     },45000);
   }
   reset();
   for(const event of events)window.addEventListener(event,reset,{capture:true,passive:true});
   return ()=>{clearTimeout(timer);clearTimeout(hide);for(const event of events)window.removeEventListener(event,reset,true)};
 },[]);
 if(!visible)return null;
 return <div className="pi-tip pi-help" data-testid="pi-idle-help"><Pihu scene={scene} size={56} mood="knock" prop="phone"/><button onClick={help}>{guidance[locale][2]}<br/>{label} →</button><button aria-label={getUiCatalog(locale).language.close} onClick={()=>show(false)}>×</button></div>
}

type TourProps={
 scene:React.ComponentProps<typeof Pihu>["scene"];locale:SupportedLocale;
 step:number;count:number;item:{label:string;line:string;key:string};
 close:()=>void;change:(i:number)=>void;run:()=>void;toggle:React.ReactNode;
};
export function Spotlight({scene,locale,step,count,item,close,change,run,toggle}:TourProps){
 const modal=useRef<HTMLDialogElement>(null),panel=useRef<HTMLDivElement>(null);
 const ui=getUiCatalog(locale);
 useLayoutEffect(()=>{
   const dialog=modal.current!;
   const before=window.scrollY;
   dialog.showModal();
   return ()=>{dialog.close();window.scrollTo({top:before,behavior:"instant"})};
 },[]);
 useLayoutEffect(()=>{
   const card=panel.current!,dialog=modal.current!;
   const findTarget=()=>Array.from(document.querySelectorAll<HTMLElement>('[data-tour="'+item.key+'"]')).find(el=>el.getClientRects().length);
   let target=findTarget();
   const ring=dialog.querySelector<HTMLElement>(".pi-ring")!;
   const position=()=>{
     const r=target?.getBoundingClientRect();
     const h=window.innerHeight;
     if(!r||!r.width||!r.height){ring.hidden=true;card.style.top="12px";return}
     ring.hidden=false;
     Object.assign(ring.style,{top:r.top-4+"px",left:r.left-4+"px",width:r.width+8+"px",height:r.height+8+"px",
       borderRadius:Math.min(36,parseFloat(getComputedStyle(target!).borderRadius)||14)+4+"px"});
     const below=h-r.bottom-23,above=r.top-23;
     const down=below>=above;
     card.style.maxHeight=Math.max(90,down?below:above)+"px";
     card.style.top=(down?r.bottom+14:Math.max(8,r.top-card.offsetHeight-14))+"px";
     card.dataset.side=down?"below":"above";
   };
   const reveal=()=>{
     if(!target || getComputedStyle(target).position==="fixed")return;
     const r=target.getBoundingClientRect();
     if(r.top<12||r.bottom>innerHeight-104||Math.max(innerHeight-r.bottom,r.top)<310)
       target.scrollIntoView({block:"start",behavior:"instant"});
   };
   // Transforms move the anchor without resizing it. Track finite entrance
   // animations only, so the spotlight does no frame polling while idle.
   let frame=0;
   const track=()=>{
     cancelAnimationFrame(frame);
     position();
     for(let el:HTMLElement|null|undefined=target;el;el=el.parentElement){
       if(el.getAnimations().some(a=>a.playState==="running" &&
         a.effect?.getComputedTiming().endTime!==Infinity)){
         frame=requestAnimationFrame(track);
         break;
       }
     }
   };
   const observer=new ResizeObserver(track);
   const bind=()=>{
     // Desktop and mobile have separate navigation buttons.
     target=findTarget();
     observer.disconnect();
     observer.observe(card);
     if(target){
       observer.observe(target);
       const content=target.closest(".apna-content");
       if(content)observer.observe(content);
     }
     reveal();
     track();
   };
   card.scrollTop=0;
   bind();
   window.addEventListener("resize",bind);
   window.addEventListener("scroll",position,true);
   return ()=>{
     cancelAnimationFrame(frame);
     observer.disconnect();
     window.removeEventListener("resize",bind);
     window.removeEventListener("scroll",position,true);
   };
 },[item.key]);
 return <dialog className="pi-spot" ref={modal} aria-label={guidance[locale][0]} onCancel={e=>{e.preventDefault();close()}}>
   <button type="button" aria-label={item.label} onClick={run} className="pi-ring" data-anchor={item.key}/>
   <div className="pi-panel pi-tour" ref={panel}>
     <div className="pi-paging">{toggle}<button className="pi-exit" onClick={close} aria-label={ui.language.close}>×</button></div>
     <progress value={step+1} max={count} aria-label={guidance[locale][0]}/>
     <div className="pi-intro" aria-live="polite">
       <Pihu scene={scene} size={68} mood={step===count-1?"happy":"knock"} prop={item.key==="listen"?"radio":"phone"}/>
       <div className="pc-comic"><strong>Pihu · {step+1} / {count}</strong><p>{item.line}</p></div>
     </div>
     <button className="pi-ask" data-testid="pi-tour-action" onClick={run}>{item.label} →</button>
     <div className="pi-paging">
       <button disabled={!step} onClick={()=>change(step-1)}>← {ui.common.back}</button>
       <button data-testid="pi-next" onClick={()=>step===count-1?close():change(step+1)}>{step===count-1?ui.common.done:guidance[locale][3]+" →"}</button>
     </div>
   </div>
 </dialog>
}
