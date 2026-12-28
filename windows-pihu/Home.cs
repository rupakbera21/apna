using System;
using System.Collections.Generic;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

public class Snapshot {
    public string scene,token,locale,hello,catchMe,choice,learningInfo;
    public bool mail,quiet,knock,senior;
    public string status;
    public Dictionary<string,string> actions;
}
class Home:Window {
    readonly string page,mode;
    readonly bool live;
    void Suspend(){
        if(view.CoreWebView2==null)return;
        view.CoreWebView2.IsMuted=true;
        if(live && LoadedApp)_=view.ExecuteScriptAsync("window.dispatchEvent(new Event('pihu-suspend'))");
    }
    readonly WebView2 view=new WebView2();
    readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=4096};
    public bool LoadedApp,Quitting;
    public Action<Snapshot> Update;
    public Home(){
        mode=Environment.GetEnvironmentVariable("PIHU_APNA_MODE");
        live=mode=="voice"||mode=="family"||mode=="guest"||mode=="sync";
        page=live?"http://127.0.0.1:"+(mode=="voice"?43170:mode=="family"?43171:mode=="guest"?43172:43173)+"/":"https://pihu.example/index.html";
        Title="APNA   ·   Living Pihu   /   "+(live?(mode=="guest"?"Guest":mode=="voice"?"Sarvam Voice":"Private Family"):"Offline demo");
        StateChanged+=(s,e)=>{if(WindowState==WindowState.Minimized)Suspend();};
        Activated+=(s,e)=>{if(view.CoreWebView2!=null)view.CoreWebView2.IsMuted=false;};
        WindowStartupLocation=WindowStartupLocation.Manual;
        WindowStyle=WindowStyle.None;ResizeMode=ResizeMode.NoResize;
        Background=new SolidColorBrush(Color.FromRgb(22,64,55));
        FitPhone();
        var shell=new DockPanel{Margin=new Thickness(5,0,5,5)};
        var bar=new DockPanel{Height=38,Background=Brushes.Transparent};
        DockPanel.SetDock(bar,Dock.Top);
        foreach(string symbol in new[]{"×","−"}){
            var key=new Button{Content=symbol,FontSize=20,Width=42,Foreground=Brushes.White,
                Background=Background,BorderThickness=new Thickness(0),ToolTip=symbol=="×"?"Hide APNA":"Minimize"};
            System.Windows.Automation.AutomationProperties.SetName(key,key.ToolTip.ToString());
            if(symbol=="×")key.Click+=(s,e)=>Close();
            else key.Click+=(s,e)=>WindowState=WindowState.Minimized;
            DockPanel.SetDock(key,Dock.Right);bar.Children.Add(key);
        }
        var grip=new Border{Background=Brushes.Transparent,Child=new TextBlock{Text=Title,FontSize=13,
            FontWeight=FontWeights.SemiBold,Foreground=Brushes.White,VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(12,0,0,0)}};
        grip.MouseLeftButtonDown+=(s,e)=>DragMove();
        bar.Children.Add(grip);shell.Children.Add(bar);shell.Children.Add(view);
        Content=shell;Closing+=(s,e)=>{if(!Quitting){e.Cancel=true;Suspend();Hide();}};
    }
    bool positioned;
    void FitPhone(){
        var a=SystemParameters.WorkArea;
        Width=Math.Min(400,a.Width-16);
        Height=Math.Min(828,Math.Min(a.Height-12,Math.Max(390,a.Height-150)));
        Left=a.Left+(a.Width-Width)/2;
        Top=a.Top+Math.Min(a.Height-Height-6,Math.Max(136,(a.Height-Height)/2));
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
            await core.AddScriptToExecuteOnDocumentCreatedAsync(@"
                document.addEventListener('DOMContentLoaded',()=>{
                    document.documentElement.setAttribute('data-pihu-desktop','');
                    const style=document.createElement('style');
                    style.textContent='*{scrollbar-width:none!important}::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}';
                    document.head.appendChild(style);
                },{once:true});");
            if(!live)core.SetVirtualHostNameToFolderMapping("pihu.example",Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"demo"),CoreWebView2HostResourceAccessKind.DenyCors);
            if(live)await core.AddScriptToExecuteOnDocumentCreatedAsync(@"
              if (window === window.top && navigator.mediaDevices) {
                const active = new Set();
                let generation = 0;
                const acquire = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
                navigator.mediaDevices.getUserMedia = async options => {
                  if(document.hidden) throw new DOMException('Show APNA first','NotAllowedError');
                  const token = generation;
                  const stream = await acquire(options);
                  if(token !== generation || document.hidden){
                    stream.getTracks().forEach(t=>t.stop());
                    throw new DOMException('Cancelled','AbortError');
                  }
                  for(const t of stream.getTracks()) {
                    active.add(t);
                    t.addEventListener('ended',()=>active.delete(t),{once:true});
                  }
                  return stream;
                };
                const release = () => {generation++;for(const t of active)t.stop();active.clear()};
                addEventListener('pihu-suspend',release);
                addEventListener('pagehide',release);
                document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
              }");
            core.IsMuted=true;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.NavigationStarting+=(s,e)=>{e.Cancel=e.Uri!=page;if(!e.Cancel){LoadedApp=false;Update(null);}};
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.PermissionRequested+=(s,e)=>{
                e.SavesInProfile=false;
                e.State=CoreWebView2PermissionState.Deny;
                if(!live || !LoadedApp || !IsActive || !IsVisible || e.PermissionKind!=CoreWebView2PermissionKind.Microphone ||
                    !Uri.TryCreate(e.Uri,UriKind.Absolute,out var origin) || origin.GetLeftPart(UriPartial.Authority)!=page.TrimEnd('/'))return;
                // Ask the user for each new capture permission, outside the WebView callback.
                var hold=e.GetDeferral();
                Dispatcher.BeginInvoke(new Action(()=>{
                    try{
                        if(!Quitting && IsVisible && IsActive &&
                            MessageBox.Show(this,"Allow APNA to use your microphone for this voice request? Audio goes to Sarvam.","Pihu · Microphone",MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No)==MessageBoxResult.Yes
                            && IsVisible && LoadedApp && core.Source==page)e.State=CoreWebView2PermissionState.Allow;
                    }finally{hold.Complete();}
                }));
            };
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(s,e)=>{
                if(live){
                    var token=Environment.GetEnvironmentVariable("PIHU_TICKET");
                    if(!string.IsNullOrEmpty(token) && e.Request.Uri.StartsWith(page+"api/",StringComparison.Ordinal))
                        e.Request.Headers.SetHeader("X-Apna-Desktop",token);
                    return;
                }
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
            core.NavigationCompleted+=async(s,e)=>{
                if(!e.IsSuccess || Quitting || core.Source!=page)return;
                if(IsVisible && WindowState==WindowState.Normal){OfferTour();return;}
                if(mode!="guest" && live)return;
                try{
                    var first=await core.ExecuteScriptAsync("localStorage.getItem('apna.pihu.desktop-tour.v1')===null");
                    if(first=="true" && !Quitting && !ShowInTaskbar)Send(null,"open");
                }catch(InvalidOperationException){ /* closed during startup */ }
            };
            core.Navigate(page);
        }catch(Exception){MessageBox.Show("APNA requires Microsoft Edge WebView2 Runtime and the complete extracted folder. Pihu can still perch.","Living Pihu");}
    }
    void OfferTour(){
        if(view.CoreWebView2!=null)
            _=view.ExecuteScriptAsync("document.documentElement.setAttribute('data-pihu-open','');window.dispatchEvent(new Event('pihu-open'))");
    }
    public void Send(string token,string action){
        if(action!="tick" && action!="learning" && action!="quiet" && action!="forget"){if(view.CoreWebView2!=null)view.CoreWebView2.IsMuted=false;ShowInTaskbar=true;ShowActivated=true;Show();WindowState=WindowState.Normal;if(!positioned){FitPhone();positioned=true;}Activate();}
        if(action=="open" || action=="guide")OfferTour();
        if(LoadedApp && token!=null)view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{token,action}));
    }
    public void Quit(){Quitting=true;view.Dispose();Close();}
}
