import {pihuDay} from "./pihu";
import {mayKnock,knockDelay,type Preference} from "./pihu-companion";

export function desktopNudge(pref:Preference,senior:boolean,due:boolean,start:number,now:number) {
  const hour=new Date(now).getHours();
  if(!mayKnock(pref,now) || hour<(senior?9:8) || hour>=(senior?19:21))return false;
  if(senior && pref.day===pihuDay(new Date(now)) && pref.count>0)return false;
  return now-start>=Math.max(senior?120000:0,knockDelay(pref,due,now));
}

export function privateCommand(text:string){
  const t=text.trim().toLowerCase().replace(/[.!।?]+$/u,"").trim();
  if(/^(?:home|go home|घर|घर चलो|घर जाओ|होम)$/u.test(t))return "home";
  if(/^(?:family|my family|open family|परिवार|परिवार खोलो)$/u.test(t))return "family";
  if(/^(?:updates?|show updates|open inbox|inbox|अपडेट|अपडेट दिखाओ|संदेश दिखाओ|इनबॉक्स)$/u.test(t))return "updates";
  return "unknown";
}
