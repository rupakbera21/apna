using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.IO.Compression;
class Test {
 static void Main(string[] args) {
  string desktop=Path.GetFullPath("OneDrive/Desktop");
  var root=Path.Combine(desktop,"Sarvam-Hackathon");
  var expected=Path.Combine(root,"apna",".env.local");
  var dir=Path.Combine(root,"Pihu-Live-Windows-x64","Living-Pihu","app");
  if(!Paths.Candidates(dir,null).Contains(expected)||!Paths.Candidates(Path.GetFullPath("Downloads"),desktop).Contains(expected))throw new Exception("Lookup");
  var exe=Assembly.LoadFile(Path.GetFullPath(args[0]));
  using(var zip=new ZipArchive(exe.GetManifestResourceStream("payload.zip"),ZipArchiveMode.Read)){
   foreach(string key in new[]{"voice/index.html","family/index.html","demo/index.html","node.exe","server.mjs","api.cjs","Living Pihu.exe","WebView2Loader.dll","edge.exe"})
     if(zip.GetEntry(key)==null)throw new Exception(key);
   foreach(var e in zip.Entries){
     if(e.FullName.Contains(".env")||e.FullName.Contains("..")||e.FullName.Contains("testing.mjs"))throw new Exception(e.FullName);
     using(var stream=e.Open())stream.CopyTo(Stream.Null);
   }
   Console.WriteLine("Nested + redirected desktop lookup and "+zip.Entries.Count+" payload entries OK");
  }
 }
}
