using System;
using System.Collections.Generic;
using System.IO;
using System.Windows;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

public class Snapshot {
    public string scene,token,locale,hello,catchMe,choice;
    public bool mail,quiet,knock;
    public Dictionary<string,string> actions;
}
class Home:Window {
    const string page="https://pihu.example/index.html";
    readonly WebView2 view=new WebView2();
    readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=4096};
    public bool LoadedApp,Quitting;
    public Action<Snapshot> Update;
    public Home(){
        Title="APNA   ·   Living Pihu   /   Offline demo";
        Width=460;Height=Math.Min(850,SystemParameters.WorkArea.Height);
        WindowStartupLocation=WindowStartupLocation.CenterScreen;
        Content=view;Closing+=(s,e)=>{if(!Quitting){e.Cancel=true;if(view.CoreWebView2!=null)view.CoreWebView2.IsMuted=true;Hide();}};
    }
    public async void Start(){
        // Attach the WebView HWND before explicit initialization, without taking focus.
        ShowActivated=false;ShowInTaskbar=false;WindowState=WindowState.Minimized;
        Show();
        try{
            var profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"APNA","LivingPihu");
            var env=await CoreWebView2Environment.CreateAsync(null,profile);
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("pihu.example",Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"demo"),CoreWebView2HostResourceAccessKind.DenyCors);
            core.IsMuted=true;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.NavigationStarting+=(s,e)=>{e.Cancel=e.Uri!=page;if(!e.Cancel){LoadedApp=false;Update(null);}};
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(s,e)=>{
                var u=new Uri(e.Request.Uri);
                if(u.Scheme=="blob"||u.Scheme=="data")return;
                if(u.Scheme!="https"||u.Host!="pihu.example"||u.AbsolutePath.StartsWith("/api/"))
                    e.Response=env.CreateWebResourceResponse(new MemoryStream(System.Text.Encoding.UTF8.GetBytes("{\"enabled\":false,\"sarvamConfigured\":false}")),503,"Offline","Content-Type: application/json");
            };
            core.WebMessageReceived+=(s,e)=>{
                if(e.Source!=page)return;
                try{
                    var a=json.Deserialize<Snapshot>(e.TryGetWebMessageAsString());
                    if(a==null || !Guid.TryParse(a.token,out _))return;
                    if(!a.knock && a.actions!=null){LoadedApp=true;if(!ShowInTaskbar && IsVisible)Hide();}
                    Update(a);
                }catch(ArgumentException){}catch(InvalidOperationException){}
            };
            core.Navigate(page);
        }catch(Exception){MessageBox.Show("APNA requires Microsoft Edge WebView2 Runtime and the complete extracted folder. Pihu can still perch.","Living Pihu");}
    }
    public void Send(string token,string action){
        if(action!="tick"){if(view.CoreWebView2!=null)view.CoreWebView2.IsMuted=false;ShowInTaskbar=true;ShowActivated=true;Show();WindowState=WindowState.Normal;Activate();}
        if(LoadedApp && token!=null)view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{token,action}));
    }
    public void Quit(){Quitting=true;view.Dispose();Close();}
}
