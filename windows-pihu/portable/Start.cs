using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Linq;

sealed class Launch:Form {
    readonly string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"APNA","Sessions",Guid.NewGuid().ToString("N"));
    readonly Label hint,info;
    readonly Button voice,privateMode,offline,pick;
    string file;
    bool starting;
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern IntPtr LoadLibrary(string path);
    [DllImport("kernel32.dll")] static extern bool FreeLibrary(IntPtr handle);
    [DllImport("kernel32.dll",CharSet=CharSet.Ansi,ExactSpelling=true)] static extern IntPtr GetProcAddress(IntPtr handle,string symbol);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate int Check(IntPtr folder,out IntPtr version);
    bool HasRuntime(){
        var dll=LoadLibrary(Path.Combine(dir,"WebView2Loader.dll"));
        if(dll==IntPtr.Zero)return false;
        try{
            var probe=Marshal.GetDelegateForFunctionPointer<Check>(GetProcAddress(dll,"GetAvailableCoreWebView2BrowserVersionString"));
            int hr=probe(IntPtr.Zero,out var version);
            if(version!=IntPtr.Zero)Marshal.FreeCoTaskMem(version);
            return hr==0;
        }finally{FreeLibrary(dll);}
    }
    double scale;
    int U(double value)=> (int)Math.Round(value*scale);
    Font Face(int pt,FontStyle style=FontStyle.Regular)=>new Font("Segoe UI",U(pt*96.0/72),style,GraphicsUnit.Pixel);
    Label Line(string text,int y,int size,int h=34){
        var l=new Label{Text=text,Location=new Point(U(28),U(y)),Size=new Size(U(408),U(h)),Font=Face(size,size>12?FontStyle.Bold:FontStyle.Regular),AutoEllipsis=true};
        Controls.Add(l);return l;
    }
    Button Choice(string text,int y,string mode){
        var b=new Button{Text=text,Font=Face(11,FontStyle.Bold),Size=new Size(U(406),U(48)),Location=new Point(U(28),U(y)),FlatStyle=FlatStyle.Flat,Cursor=Cursors.Hand,BackColor=mode=="guest"?ForeColor:Color.FromArgb(244,231,208),ForeColor=mode=="guest"?Color.White:ForeColor};
        b.FlatAppearance.BorderSize=0;b.Click+=async(s,e)=>await Run(mode);
        Controls.Add(b);return b;
    }
    Launch(){
        Text="APNA  ·  Living Pihu";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        AutoScaleMode=AutoScaleMode.None;
        var work=Screen.PrimaryScreen.WorkingArea;
        using(var g=Graphics.FromHwnd(IntPtr.Zero))
            scale=Math.Min(g.DpiX/96.0,Math.Min((work.Height-80)/490.0,(work.Width-32)/462.0));
        ClientSize=new Size(U(462),U(490));StartPosition=FormStartPosition.CenterScreen;
        FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;
        BackColor=Color.FromArgb(255,250,238);ForeColor=Color.FromArgb(22,72,62);
        Line("Meet Pihu",22,24,52);Line("A little nudge to call home.",78,12);
        voice=Choice("Try Pihu   ·   Demo families",128,"guest");
        privateMode=Choice("My family   ·   Sign in",186,"sync");
        offline=Choice("Explore offline",244,"offline");
        hint=Line("No setup needed. Online voice uses Sarvam. Family updates require sign-in.",309,10,50);
        pick=new Button{Text="Developer options",Location=new Point(U(28),U(363)),Size=new Size(U(178),U(34)),FlatStyle=FlatStyle.Flat,Font=Face(10),Cursor=Cursors.Hand};
        Controls.Add(pick);
        var menu=new ContextMenuStrip();
        menu.Items.Add("Local voice agent",null,async(s,e)=>await Run("voice"));
        menu.Items.Add("Local family service",null,async(s,e)=>await Run("family"));
        menu.Items.Add("Choose .env.local…",null,(s,e)=>Browse());
        pick.Click+=(s,e)=>menu.Show(pick,new Point(0,pick.Height));
        info=Line("Click Pihu for actions. Right-click for settings and exit.",408,10,70);
        file=Paths.Candidates(AppDomain.CurrentDomain.BaseDirectory,Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory)).FirstOrDefault(File.Exists);
        FormClosing+=(s,e)=>{if(starting && e.CloseReason==CloseReason.UserClosing)e.Cancel=true;};
    }
    void DisplayPath(){hint.Text="Developer configuration selected.";}
    void Browse(){
        using(var d=new OpenFileDialog{FileName=".env.local",Filter="APNA settings (.env.local)|.env.local|All files|*.*",CheckFileExists=true}){
            if(d.ShowDialog(this)==DialogResult.OK && Path.GetFileName(d.FileName).Equals(".env.local",StringComparison.OrdinalIgnoreCase)){
                file=d.FileName;DisplayPath();
            }
        }
    }
    bool extracted;
    void Extract(){
        if(extracted)return;
        Directory.CreateDirectory(dir);
        using(var data=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
        using(var archive=new ZipArchive(data,ZipArchiveMode.Read)){
            foreach(var item in archive.Entries){
                if(item.Name=="")continue;
                var output=Path.GetFullPath(Path.Combine(dir,item.FullName));
                if(!output.StartsWith(dir+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException();
                Directory.CreateDirectory(Path.GetDirectoryName(output));
                using(var src=item.Open())using(var dest=File.Create(output))src.CopyTo(dest);
            }
        }
        extracted=true;
    }
    ProcessStartInfo Child(string exe){
        var p=new ProcessStartInfo(Path.Combine(dir,exe)){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=dir};
        foreach(var k in p.EnvironmentVariables.Keys.Cast<string>().ToArray())
            if(new[]{"NODE_","SARVAM_","PIHU_","APNA_","VERCEL_","NEXT_PUBLIC_"}.Any(prefix=>k.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))||k.IndexOf("SUPABASE",StringComparison.OrdinalIgnoreCase)>=0)p.EnvironmentVariables.Remove(k);
        return p;
    }
    async Task Run(string mode){
        if(starting)return;
        bool local=mode=="voice"||mode=="family";
        if(local && !File.Exists(file)){Browse();if(!File.Exists(file))return;}
        starting=true;voice.Enabled=privateMode.Enabled=offline.Enabled=pick.Enabled=false;
        Process server=null;
        try{
            info.Text="Getting Pihu ready…";
            await Task.Run((Action)Extract);
            if(!HasRuntime()){
                if(MessageBox.Show(this,"APNA needs Microsoft Edge WebView2. Install it now using the bundled Microsoft setup? Internet required.","APNA",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
                info.Text="Setting up Microsoft WebView2…";
                var install=Child("edge.exe");install.Arguments="/install";
                using(var proc=Process.Start(install))await Task.Run(()=>proc.WaitForExit());
                if(!HasRuntime()){info.Text="WebView2 setup did not finish. Please retry.";return;}
            }
            var desktop=Child("Living Pihu.exe");
            if(mode!="offline"){
                var ticket=Guid.NewGuid().ToString("N");
                var node=Child("node.exe");
                node.RedirectStandardOutput=node.RedirectStandardInput=true;
                node.Arguments="--use-system-ca --use-env-proxy server.mjs "+mode+(local?" \""+file+"\"":"");
                node.EnvironmentVariables["PIHU_TICKET"]=ticket;
                server=Process.Start(node);
                var line=server.StandardOutput.ReadLineAsync();
                if(await Task.WhenAny(line,Task.Delay(15000))!=line){info.Text="APNA took too long to start. Retry or try offline.";return;}
                var msg=await line;
                if(msg!="READY"){info.Text=msg??"Could not start APNA. Check the selected file.";return;}
                desktop.EnvironmentVariables["PIHU_APNA_MODE"]=mode;
                desktop.EnvironmentVariables["PIHU_TICKET"]=ticket;
            }
            using(var p=Process.Start(desktop)){
                Hide();await Task.Run(()=>p.WaitForExit());
                if(p.ExitCode!=0){Show();info.Text="Pihu couldn't open. Check WebView2 and try again.";return;}
            }
            starting=false;Close();
        }catch(Exception){Show();info.Text="Unable to start Pihu. Check Windows permissions and available storage.";}
        finally{
            if(server!=null){
                try{server.StandardInput.Close();if(!server.WaitForExit(1500))server.Kill();}catch(InvalidOperationException){}
                server.Dispose();
            }
            starting=false;
            if(!IsDisposed)voice.Enabled=privateMode.Enabled=offline.Enabled=pick.Enabled=true;
        }
    }
    [STAThread]static void Main(){
        using(var guard=new System.Threading.Mutex(true,@"Local\ApnaPortableLauncher",out bool first)){
            if(!first){MessageBox.Show("Pihu is already running. Right-click her tray icon to exit.");return;}
            Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
            using(var launch=new Launch()){
                Application.Run(launch);
                try{if(Directory.Exists(launch.dir))Directory.Delete(launch.dir,true);}catch(IOException){}catch(UnauthorizedAccessException){}
            }
        }
    }
}
