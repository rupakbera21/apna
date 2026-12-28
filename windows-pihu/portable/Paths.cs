using System;
using System.IO;
using System.Collections.Generic;
public static class Paths {
    public static IEnumerable<string> Candidates(string appFolder,string desktop) {
        var current=new DirectoryInfo(appFolder);
        var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for(int i=0;i<5 && current!=null;i++,current=current.Parent) {
            string name=Path.Combine(current.FullName,"apna",".env.local");
            if(seen.Add(name))yield return name;
        }
        if(!String.IsNullOrWhiteSpace(desktop)){
            var name=Path.Combine(desktop,"Sarvam-Hackathon","apna",".env.local");
            if(seen.Add(name))yield return name;
        }
    }
}
