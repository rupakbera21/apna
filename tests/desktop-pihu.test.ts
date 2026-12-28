import {test,expect} from "vitest";
import {desktopNudge,privateCommand} from "@/lib/desktop-pihu";
import {emptyPref,markKnock,learnChoice,suggest} from "@/lib/pihu-companion";

test("calm senior schedule waits two minutes, caps at one and protects nights",()=>{
  const p=emptyPref(),now=new Date(2026,11,28,12).getTime();
  expect(desktopNudge(p,true,true,now-119999,now)).toBe(false);
  expect(desktopNudge(p,true,true,now-120000,now)).toBe(true);
  expect(desktopNudge(markKnock(p,now),true,true,now,now+3600001)).toBe(false);
  expect(desktopNudge(p,true,true,now,now+8*3600000)).toBe(false);
});
test("per-profile learning is voluntary and persists across days by time period",()=>{
  const p=emptyPref(),now=new Date(2026,11,28,12).getTime();
  expect(learnChoice(p,"busy",now)).toEqual(p);
  const pref=learnChoice(learnChoice({...p,learn:true},"busy",now),"busy",now+1000);
  expect(suggest(pref,true,false,true,now+86400000)).toBe("busy");
  expect(suggest(p,true,false,true,now+86400000)).toBe("listen");
});
test("private commands never call, send, or act on negated requests",()=>{
  expect(privateCommand("अपडेट दिखाओ।")).toBe("updates");
  expect(privateCommand("Home!")).toBe("home");
  for(const t of ["send message","call Dadi","don't go home","परिवार मत खोलो"])expect(privateCommand(t)).toBe("unknown");
});
