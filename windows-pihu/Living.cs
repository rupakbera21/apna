using System;
using System.Diagnostics;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Threading;
using F=System.Windows.Forms;
using P=System.Drawing.Point;
using static System.Math;

class Living:Window {
    readonly Motion bird=new Motion();
    readonly Bird art=new Bird();
    readonly Home home=new Home();
    readonly F.NotifyIcon tray=new F.NotifyIcon();
    readonly Popup comic=new Popup{AllowsTransparency=true,StaysOpen=false,Placement=PlacementMode.Custom};
    readonly Stopwatch clock=Stopwatch.StartNew();
    readonly DispatcherTimer timer=new DispatcherTimer();
    readonly F.ContextMenuStrip menu=new F.ContextMenuStrip();
    Snapshot snap;
    IntPtr hwnd;
    P down;
    bool talk,catchPending,clicked,drag,fields,follow=true,hidden,pause,full,reduced,dropped,shortBubble;
    long surface;
    double tx,ty,last,inspect,tick,idle,dx,dy,showProp,bubbleSince,anchor=.76,grabTime;
    int dockReserve,floor,top,px=int.MinValue,py;
    System.Speech.Synthesis.SpeechSynthesizer speaker;
    double lastSpoken=-60;
    void CatchPhrase(){
        if(snap?.senior==true || !talk || pause || snap==null || snap.quiet || bird.Time-lastSpoken<60)return;
        try{
            if(speaker==null)speaker=new System.Speech.Synthesis.SpeechSynthesizer();
            foreach(var v in speaker.GetInstalledVoices()){
                if(!v.Enabled || v.VoiceInfo.Culture.TwoLetterISOLanguageName!=snap.locale.Split('-')[0])continue;
                speaker.SelectVoice(v.VoiceInfo.Name);
                speaker.SpeakAsync(snap.catchMe);lastSpoken=bird.Time;break;
            }
        }catch(Exception){/* Windows voice is optional. */}
    }
    void Toggle(string label,bool initial,Action<bool> apply){
        var item=new F.ToolStripMenuItem(label){CheckOnClick=true,Checked=initial};
        item.CheckedChanged+=(s,e)=>apply(item.Checked);
        menu.Items.Add(item);
    }
    public Living(){
        WindowStyle=WindowStyle.None;AllowsTransparency=true;Topmost=true;
        ShowActivated=false;ShowInTaskbar=false;ResizeMode=ResizeMode.NoResize;
        Background=Brushes.Transparent;Width=Height=168;Content=art;
        var screen=F.Screen.FromPoint(Desktop.Cursor);
        bird.Scale=Desktop.Scale(Desktop.Cursor);
        tx=screen.WorkingArea.Left+screen.WorkingArea.Width*anchor;
        floor=Desktop.Floor(screen,tx,bird.Scale,0,out var support);
        bird.Hover=!support;ty=floor;
        bird.Pin(tx,ty);
        SourceInitialized+=(s,e)=>{hwnd=new WindowInteropHelper(this).Handle;Desktop.Tool(hwnd);Place();};
        tray.Icon=System.Drawing.Icon.ExtractAssociatedIcon(System.Reflection.Assembly.GetExecutingAssembly().Location);
        tray.Text="APNA · Living Pihu";
        tray.ContextMenuStrip=menu;
        menu.Items.Add("Open APNA",null,(s,e)=>Open());
        menu.Items.Add("Come here",null,(s,e)=>{
            var p=Desktop.Cursor;var area=F.Screen.FromPoint(p).WorkingArea;
            anchor=Motion.Limit((p.X-area.Left)/(double)area.Width,.12,.88);
            bird.Pin(p.X,p.Y);dropped=true;inspect=0;bird.Fly();});
        var dock=new F.ToolStripMenuItem("Dock height");
        foreach(int height in new[]{0,48,56,64,80,96,120}){
            var item=new F.ToolStripMenuItem(height==0?"Auto · detect taskbar":height+" px (scaled)"){Checked=height==0};
            item.Click+=(s,e)=>{
                foreach(F.ToolStripMenuItem option in dock.DropDownItems)option.Checked=option==item;
                dockReserve=height;inspect=0;
            };
            dock.DropDownItems.Add(item);
        }
        menu.Items.Add(dock);
        Toggle("Follow window edges",true,b=>follow=b);
        Toggle("Perch on focused text fields (position only)",false,b=>fields=b);
        Toggle("Speak when caught · installed voices",false,b=>talk=b);
        Toggle("Quiet · pause nudges",false,b=>{pause=b;showProp=0;});
        Toggle("Reduced motion",false,b=>reduced=b);
        Toggle("Hide Pihu",false,b=>hidden=b);
        menu.Items.Add("Exit Pihu",null,(s,e)=>Close());
        tray.DoubleClick+=(s,e)=>Open();
        tray.Visible=true;
        art.MouseRightButtonUp+=(s,e)=>menu.Show(F.Cursor.Position);
        art.MouseLeftButtonDown+=(s,e)=>{
            down=Desktop.Cursor;dx=bird.X-down.X;dy=bird.Y-down.Y;grabTime=bird.Time;
            clicked=art.CaptureMouse();e.Handled=true;
        };
        art.MouseMove+=(s,e)=>{
            if(!clicked)return;
            var p=Desktop.Cursor;
            if(Abs(down.X-p.X)+Abs(down.Y-p.Y)>6)drag=true;
        };
        art.MouseLeftButtonUp+=(s,e)=>{
            if(!clicked)return;
            bool moved=drag;clicked=drag=false;art.ReleaseMouseCapture();
            if(moved){
                var area=F.Screen.FromPoint(Desktop.Cursor).WorkingArea;
                anchor=Motion.Limit((bird.X-area.Left)/area.Width,.1,.9);
                if(snap?.senior!=true && bird.Time-grabTime>.34 && snap!=null && !snap.quiet && !pause){
                    catchPending=true;CatchPhrase();
                }
                dropped=true;bird.Fly();inspect=0;
            }else {if(snap?.senior!=true)bird.Happy();Bubble();}
        };
        art.LostMouseCapture+=(s,e)=>{clicked=drag=false;inspect=0;};
        comic.PlacementTarget=art;
        comic.CustomPopupPlacementCallback=(size,target,offset)=>new[]{
            new CustomPopupPlacement(new Point(35-size.Width,88-size.Height),PopupPrimaryAxis.Vertical),
            new CustomPopupPlacement(new Point(132,88-size.Height),PopupPrimaryAxis.Vertical)};
        home.Activated+=(s,e)=>{comic.IsOpen=false;inspect=0;};
        home.Update=a=>{
            if(a?.knock==true){
                if(a.token==snap?.token && !pause && !hidden && !full && !clicked && !comic.IsOpen){showProp=bird.Time+8;bird.Knock();}
                return;
            }
            if(snap?.token!=a?.token){catchPending=false;comic.IsOpen=false;showProp=0;}
            snap=a;
            if(a!=null)art.Dress(a.scene);
        };
        Loaded+=(s,e)=>{if(timer.IsEnabled)return;home.Start();timer.Interval=TimeSpan.FromMilliseconds(17);timer.Tick+=Frame;timer.Start();};
        Closed+=(s,e)=>{timer.Stop();comic.IsOpen=false;speaker?.Dispose();tray.Dispose();menu.Dispose();home.Quit();Application.Current.Shutdown();};
    }
    void Open(){comic.IsOpen=false;home.Send(null,"open");}
    void Bubble(bool caught=false){
        if(comic.IsOpen){comic.IsOpen=false;return;}
        var a=snap;
        var panel=new StackPanel{Width=216};
        var ink=new SolidColorBrush(Color.FromRgb(51,40,35));
        panel.Children.Add(new TextBlock{TextWrapping=TextWrapping.Wrap,Text=caught?a?.catchMe:(a?.hello??"Hello")+"!   ·   Pihu",FontSize=18,FontWeight=FontWeights.Bold,Foreground=ink,Margin=new Thickness(6,3,0,8)});
        if(a==null){Open();return;}
        if(a.status=="offline" || a.status=="reconnecting")
            panel.Children.Add(new TextBlock{Text="Sync pending…",Margin=new Thickness(6),Foreground=ink});
        foreach(var action in new[]{caught && a.actions.ContainsKey("call")?"call":a.choice,"voice","listen","plan","call","busy","guide","quiet","learning","forget"}){
            if(action==null||!a.actions.TryGetValue(action,out var label))continue;
            bool exists=false;
            foreach(var c in panel.Children)if(c is Button prev && (string)prev.Tag==action)exists=true;
            if(exists || (action=="call" && a.actions.ContainsKey("plan")))continue;
            bool first=panel.Children.Count==1;
            var button=new Button{Tag=action,Content=new TextBlock{Text=label,TextWrapping=TextWrapping.Wrap,MaxWidth=191},FontSize=15,
                Padding=new Thickness(8),MinHeight=41,Margin=new Thickness(0,2,0,2),BorderThickness=new Thickness(0),
                Background=new SolidColorBrush(first?Color.FromRgb(22,96,83):Color.FromRgb(251,236,207)),Foreground=first?Brushes.White:ink};
            button.Click+=(s,e)=>{comic.IsOpen=false;if(snap?.token==a.token){bird.Happy();home.Send(a.token,action);}};
            panel.Children.Add(button);
            if(caught)break;
            if(action=="learning" && !String.IsNullOrWhiteSpace(a.learningInfo)){
                button.ToolTip=a.learningInfo;
                panel.Children.Add(new TextBlock{Text=a.learningInfo,TextWrapping=TextWrapping.Wrap,Foreground=ink,FontSize=13,Margin=new Thickness(5,4,5,8)});
            }
        }
        var box=new Border{CornerRadius=new CornerRadius(22,22,5,22),Background=new SolidColorBrush(Color.FromRgb(255,250,237)),BorderBrush=ink,BorderThickness=new Thickness(2),Padding=new Thickness(13),Child=panel};
        shortBubble=caught;bubbleSince=clock.Elapsed.TotalSeconds;
        comic.Child=new ScrollViewer{MaxHeight=Max(160,(floor-top)/bird.Scale-35),VerticalScrollBarVisibility=ScrollBarVisibility.Hidden,Content=box};comic.IsOpen=true;
    }
    void Place(){
        int x=(int)Round(bird.X-84*bird.Scale),y=(int)Round(bird.Y-132*bird.Scale);
        if(px==x&&py==y)return;
        Desktop.Move(hwnd,x,y);px=x;py=y;
    }
    void Sense(P p,double now){
        var center=drag?p:new P((int)bird.X,(int)bird.Y-8);
        var screen=F.Screen.FromPoint(center);
        var area=screen.WorkingArea;
        var s=bird.Scale=Desktop.Scale(center);
        top=area.Top+(int)(125*s);
        double landing=Motion.Limit(area.Left+anchor*area.Width,area.Left+72*s,area.Right-72*s);
        int next=Desktop.Floor(screen,drag?p.X:landing,s,dockReserve,out bool supported);
        idle=Desktop.Idle;
        var app=home.IsVisible && home.ShowInTaskbar && home.WindowState==WindowState.Normal?new WindowInteropHelper(home).Handle:IntPtr.Zero;
        full=Desktop.Inspect(screen,now,fields,app,out var r,out long owner);
        if(hidden||full){
            catchPending=false;comic.IsOpen=false;art.ReleaseMouseCapture();if(IsVisible)Hide();
            floor=next;return;
        }
        if(!IsVisible && !home.Quitting)Show();
        if(clicked || menu.Visible){floor=next;return;}
        if(comic.IsOpen){
            if(shortBubble && (owner!=surface || (owner!=0 && r.Top>=top && Abs(r.Top-ty)>4*s)))comic.IsOpen=false;
            else return;
        }
        double pad=72*s;
        bool onEdge=(follow || (fields && owner<0)) && owner!=0 && r.Top<next &&
            Min(r.Right,area.Right)-Max(r.Left,area.Left)>2*pad;

        bird.Hover=onEdge?r.Top<top:!supported;
        long dest=onEdge?owner:0;
        bool fell=(surface!=0&&dest==0)||(surface==0&&next>floor+8);
        if(onEdge){
            double left=Max(r.Left,area.Left),right=Min(r.Right,area.Right);
            if(dropped)anchor=Motion.Limit((bird.X-left)/(right-left),.1,.9);
            Motion.Perch(left,right,r.Top,area.Left,area.Right,top,next,s,anchor,out tx,out ty);
        }else{
            tx=Motion.Limit(area.Left+anchor*area.Width,area.Left+pad,area.Right-pad);ty=next;
        }
        if(fell||dest!=surface || next<floor-8)bird.Fly(fell);
        dropped=false;surface=dest;floor=next;
        if(now>tick && !bird.Reduced && !pause && idle>(snap?.senior==true?15:4) && idle<80 && snap!=null && !snap.quiet && !home.IsActive){
            tick=now+4;home.Send(snap.token,"tick");
        }
    }
    void Frame(object sender,EventArgs e){
        double now=clock.Elapsed.TotalSeconds,dt=now-last;last=now;
        if(comic.IsOpen){
            var child=comic.Child;
            if(child.IsMouseOver || (!shortBubble && child.IsKeyboardFocusWithin))bubbleSince=now;
            child.Opacity=bird.Reduced?(now-bubbleSince>(shortBubble?3.3:13)?0:1):Motion.BubbleOpacity(now-bubbleSince,shortBubble);
            if(child.Opacity<=0)comic.IsOpen=false;
        }
        var p=Desktop.Cursor;
        if(now>=inspect){Sense(p,now);inspect=now+((hidden||full) ? .35 : .075);}
        bird.Reduced=reduced||!SystemParameters.ClientAreaAnimation;
        bool slow=hidden||full||(comic.IsOpen&&!bird.Hover);
        timer.Interval=TimeSpan.FromMilliseconds(slow?140:bird.State=="rest"&&!clicked&&!bird.Hover?32:16);
        if(slow)return;
        bird.Calm=snap?.senior==true;
        bird.Held=drag;
        if(drag){
            var a=F.Screen.FromPoint(p).WorkingArea;
            tx=Motion.Limit(p.X+dx,a.Left+65*bird.Scale,a.Right-65*bird.Scale);
            ty=Motion.Limit(p.Y+dy,top,floor);
        }
        bird.Step(dt,tx,ty,top,floor,p.X,p.Y,idle);
        Place();
        var prop=!bird.Hover && bird.Time<showProp?(snap?.mail==true?"letter":snap?.choice=="listen"?"radio":"phone"):"hand";
        if(!bird.Reduced && !drag && bird.State=="rest" && snap?.status=="listening"){
            bird.Head=9;if(!bird.Hover)bird.Wing=35+3*Sin(bird.Time*4);
        }
        art.Draw(bird,prop);
        if(catchPending && !clicked && bird.State=="rest"){
            catchPending=false;
            if(!pause && !comic.IsOpen && snap!=null)Bubble(true);
        }
    }
    [STAThread] public static void Main(){
        using(var mutex=new System.Threading.Mutex(true,@"Local\ApnaLivingPihu",out bool first)){
            if(!first)return;
            RenderOptions.ProcessRenderMode=RenderMode.SoftwareOnly;
            new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown}.Run(new Living());
        }
    }
}
