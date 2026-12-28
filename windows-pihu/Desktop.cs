using System;
using System.Runtime.InteropServices;
using System.Windows.Automation;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Drawing;
using static System.Math;

static class Desktop {
    [StructLayout(LayoutKind.Sequential)] struct Box {public int L,T,R,B;}
    [StructLayout(LayoutKind.Sequential)] struct Input {public uint size,tick;}
    [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,System.Text.StringBuilder text,int size);
    [DllImport("user32")] static extern bool GetLastInputInfo(ref Input i);
    [DllImport("user32")] static extern bool GetWindowRect(IntPtr h,out Box r);
    [DllImport("user32")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32")] static extern IntPtr GetShellWindow();
    [DllImport("user32")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint id);
    [DllImport("user32",CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent,IntPtr after,string cls,string name);
    [DllImport("user32")] static extern bool GetCursorPos(out Point point);
    [DllImport("user32")] static extern int GetWindowLong(IntPtr h,int index);
    [DllImport("user32")] static extern int SetWindowLong(IntPtr h,int index,int style);
    [DllImport("user32")] static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
    [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr h,int id,out Box b,int size);
    [DllImport("shcore")] static extern int GetDpiForMonitor(IntPtr h,int kind,out uint x,out uint y);
    [DllImport("user32")] static extern IntPtr MonitorFromPoint(Point p,uint flags);
    [DllImport("shell32")] static extern int SHQueryUserNotificationState(out int state);
    public static void Tool(IntPtr h)=>SetWindowLong(h,-20,GetWindowLong(h,-20)|0x08000080);
    public static void Move(IntPtr h,int x,int y)=>SetWindowPos(h,IntPtr.Zero,x,y,0,0,0x15);
    public static Point Cursor { get{GetCursorPos(out var p);return p;} }
    public static double Idle { get{var i=new Input{size=8};return GetLastInputInfo(ref i)?unchecked((uint)Environment.TickCount-i.tick)/1000.0:0;} }
    public static double Scale(Point p)=>GetDpiForMonitor(MonitorFromPoint(p,2),0,out var dpi,out _)==0?dpi/96d:1;
    delegate bool Visit(IntPtr h,IntPtr data);
    [DllImport("user32")] static extern bool EnumWindows(Visit callback,IntPtr data);
    [DllImport("dwmapi",EntryPoint="DwmGetWindowAttribute")]
    static extern int Cloaked(IntPtr h,int id,out int value,int size);
    // Geometry only. Never inspect text, process names or desktop pixels.
    public static int Floor(Screen screen,double x,double scale,int reserve,out bool supported){
        var b=screen.Bounds;
        int y=screen.WorkingArea.Bottom;
        bool found=y<b.Bottom;
        EnumWindows((h,unused)=>{
            if(!IsWindowVisible(h)||IsIconic(h))return true;
            GetWindowThreadProcessId(h,out uint pid);
            if(pid==self || !GetWindowRect(h,out var raw) || raw.T<b.Bottom-215*scale || raw.T>=b.Bottom)return true;
            if(Cloaked(h,14,out int hidden,4)==0 && hidden!=0)return true;
            var cls=new System.Text.StringBuilder(64);
            GetClassName(h,cls,cls.Capacity);
            bool task=cls.ToString()=="Shell_TrayWnd" || cls.ToString()=="Shell_SecondaryTrayWnd";
            if(!task && (GetWindowLong(h,-20)&(8|128|0x80000))==0)return true;
            if(DwmGetWindowAttribute(h,9,out var r,16)!=0)r=raw;
            if(r.R<=b.Left||r.L>=b.Right || x<r.L-56*scale || x>r.R+56*scale)return true;
            if(!Motion.Dock(r.R-r.L,r.B-r.T,b.Bottom-r.B,b.Width,scale))return true;
            if(r.T<y){y=r.T;found=x>=r.L+14*scale && x<=r.R-14*scale;}
            return true;
        },IntPtr.Zero);
        if(reserve>0){
            int manual=b.Bottom-(int)Round(reserve*scale);
            if(manual<y){y=manual;found=true;}
        }
        // Full-screen transparent dock hosts may not expose a usable window rectangle.
        // Hover clear of them instead of landing on an imaginary desktop edge.
        supported=found;
        return found?y:Min(y,b.Bottom-(int)Round(76*scale));
    }
    static readonly uint self=(uint)System.Diagnostics.Process.GetCurrentProcess().Id;
    static bool pending;
    static Rectangle edit;
    static IntPtr editor;
    static double sampled=-10;
    // Off the UI thread. No names, automation values, text patterns or screenshots.
    static async void Probe(IntPtr h,uint pid,double now){
        pending=true;sampled=now;
        var box=await Task.Run(()=>{
            try{
                var el=AutomationElement.FocusedElement;
                if(el!=null && el.Current.ProcessId==pid && el.Current.ControlType==ControlType.Edit &&
                   !el.Current.IsPassword && !el.Current.IsOffscreen && el.Current.HasKeyboardFocus){
                    var r=el.Current.BoundingRectangle;
                    if(!r.IsEmpty)return new Rectangle((int)r.X,(int)r.Y,(int)r.Width,(int)r.Height);
                }
            }catch(Exception){ /* Protected and disappearing controls are normal. */ }
            return Rectangle.Empty;
        });
        editor=h;edit=box;pending=false;
    }
    public static bool Inspect(Screen screen,double now,bool fields,IntPtr app,out Rectangle edge,out long owner){
        edge=Rectangle.Empty;owner=0;
        if(SHQueryUserNotificationState(out int state)==0 && (state==2||state==3||state==4))return true;
        var h=GetForegroundWindow();
        if(h==IntPtr.Zero||h==GetShellWindow()||IsIconic(h)||!IsWindowVisible(h))return false;
        GetWindowThreadProcessId(h,out uint pid);
        if(pid==self && h!=app)return false;
        var cls=new System.Text.StringBuilder(80);
        GetClassName(h,cls,cls.Capacity);
        switch(cls.ToString()){
            case "Progman": case "WorkerW": case "Shell_TrayWnd": case "Shell_SecondaryTrayWnd":return false;
        }
        if(DwmGetWindowAttribute(h,9,out var b,16)!=0 && !GetWindowRect(h,out b))return false;
        var r=Rectangle.FromLTRB(b.L,b.T,b.R,b.B);
        if(!screen.Bounds.IntersectsWith(r))return false;
        if(r.Contains(screen.Bounds)&&!IsZoomed(h))return true;
        if(fields && pid!=self){
            if(!pending && now-sampled>.4)Probe(h,pid,now);
            if(editor==h && now-sampled<1 && r.Contains(edit) && edit.Width>=155 && edit.Height>=16 && edit.Height<=220 && edit.Top>screen.WorkingArea.Top+155){
                edge=edit;owner=~h.ToInt64();return false;
            }
        }
        if(r.Width>230&&r.Height>110){edge=r;owner=h.ToInt64();}
        return false;
    }
}
