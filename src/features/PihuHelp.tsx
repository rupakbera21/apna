import {useEffect,useState} from "react";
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
const hintSeen="apna.pihu.scroll.v1";
let prompted=false;
export function PihuScrollHelp({scene,locale,help,label}:{scene:React.ComponentProps<typeof Pihu>["scene"];locale:SupportedLocale;help:()=>void;label:string}){
 const [visible,show]=useState(false);
 useEffect(()=>{
   if(prompted)return;
   try{if(sessionStorage.getItem(hintSeen))return}catch{}
   let began=performance.now(),last=0,y=0,dir=0,turns=0,area:Element|null=null;
   let timeout=0;
   function reset(){began=performance.now();area=null;turns=dir=0;show(false)}
   function scroll(e:Event){
     if(prompted||document.hidden||document.querySelector('[role="dialog"],input:focus,textarea:focus,[contenteditable]:focus'))return;
     const el=e.target===document?document.scrollingElement:e.target;
     if(!(el instanceof Element)|| (el!==document.scrollingElement&&!el.closest("main.apna-shell")))return;
     const now=performance.now(),pos=Math.max(0,el.scrollTop);
     if(area!==el||now-last>45000){area=el;y=pos;last=now;dir=turns=0;return}
     if(Math.abs(pos-y)<40)return;
     const sign=Math.sign(pos-y);
     if(dir&&dir!==sign)turns++;
     dir=sign;y=pos;last=now;
     if(turns<3||now-began<25000)return;
     prompted=true;
     try{sessionStorage.setItem(hintSeen,"1")}catch{}
     show(true);
     timeout=window.setTimeout(()=>show(false),15000);
   }
   document.addEventListener("scroll",scroll,true);
   document.addEventListener("visibilitychange",reset);
   document.addEventListener("click",reset);
   return ()=>{clearTimeout(timeout);document.removeEventListener("scroll",scroll,true);document.removeEventListener("visibilitychange",reset);document.removeEventListener("click",reset)};
 },[]);
 if(!visible)return null;
 return <div className="pi-tip pi-help" data-testid="pi-scroll-help"><Pihu scene={scene} size={56} mood="knock" prop="phone"/><button onClick={help}>{guidance[locale][2]}<br/>{label} →</button><button aria-label={getUiCatalog(locale).language.close} onClick={()=>show(false)}>×</button></div>
}
