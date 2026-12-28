using System;
using static System.Math;

// Coordinates are the centre of the feet, in physical screen pixels.
class Motion {
    public double X,Y,Angle,Head,Wing,EyeX,EyeY,Lid=1,Lift,Squash=1,Time;
    public bool Hover,Held,Reduced,Sleeping,Calm=false;
    public string State="rest";
    public double Scale=1;
    double startX,startY,age,length,blink=2.7,knock=-10,joy=-10,stretch=15;
    readonly Random rng=new Random(213);
    public void Knock(){knock=Time;}
    public void Happy(){joy=Time;}
    public void Pin(double x,double y){X=x;Y=y;State="rest";age=0;}
    public void Fly(bool drop=false){
        startX=X;startY=Y;age=0;State=drop?"slip":"launch";
    }
    public static double Limit(double v,double a,double b)=>Max(a,Min(b,v));
    // Keep feet on the frame. With no headroom, prefer a free outside shoulder.
    public static void Perch(double l,double r,double y,double left,double right,double top,double floor,double s,double anchor,out double x,out double feet){
        double pad=68*s;
        x=Limit(l+(r-l)*anchor,l+pad,r-pad);
        feet=Limit(y,top,floor);
        if(y>=top)return;
        if(right-r>=pad*2)x=r+pad;
        else if(l-left>=pad*2)x=l-pad;
        else x=anchor<.5?l+pad:r-pad;
        feet=Min(floor,top+67*s);
    }
    // Upper surface of a wide floating taskbar. All arguments are physical pixels.
    public static bool Dock(double width,double height,double gap,double screenWidth,double scale){
        return width>=Math.Min(screenWidth*.3,360*scale) && height>=18*scale &&
            height<=136*scale && width>=height*3 && gap>=-12*scale && gap<=64*scale;
    }
    public double FloatOffset => Hover && !Reduced && !Held && State=="rest" ?
        (Calm?2.3:4.1)*Sin(Time*4.6)+.65*Sin(Time*20) : 0;
    public static double BubbleOpacity(double age,bool caught){
        double t=Limit((age-(caught?2.4:12))/.9,0,1);
        return 1-t*t*(3-2*t);
    }
    static double Ease(double u)=>u*u*u*(10+u*(-15+u*6));
    static double Damp(double from,double to,double k,double dt)=>to+(from-to)*Exp(-k*dt);
    public void Step(double dt,double tx,double ty,double ceiling,double floor,double mx,double my,double idle){
        dt=Limit(dt,0,.065);
        Time+=dt;age+=dt;
        double s=Scale,t=Time,bank=0,flap=0,hop=0,squish=1;
        if(Reduced){Pin(tx,ty);Head=Wing=Angle=EyeX=EyeY=Lift=0;Lid=Squash=1;return;}
        if(Held){Pin(tx,ty);bank=10*Sin(t*10);flap=38+27*Sin(t*34);}
        else if(State=="slip"){
            bank=-14*Sin(age*12);
            Y=Min(floor,startY+880*s*age*age);
            flap=20+18*Sin(age*30);
            if(age>=.235){startY=Y;State="launch";age=.11;}
        }else if(State=="launch"){
            squish=1-.105*Sin(PI*Min(1,age/.12));
            if(age>=.12){
                length=Limit(.44+Sqrt(Pow(tx-X,2)+Pow(ty-Y,2))/(s*1380),.52,1.36);
                age=0;State="flight";
            }
        }else if(State=="flight"){
            double u=Min(1,age/length),q=Ease(u),arc=Sin(PI*u);
            X=startX+(tx-startX)*q;
            Y=startY+(ty-startY)*q-arc*Min(136*s,52*s+Abs(tx-startX)*.12);
            bank=Limit((tx-startX)/s*.07,-16,16)*arc;
            flap=(46+32*Sin(2*PI*(6*age+u)))*Min(1,arc*5);
            if(u>=1){State="land";age=0;}
        }else{
            if(Abs(tx-X)+Abs(ty-Y)>s*155)Fly();
            else {
                X=Damp(X,tx,29,dt);Y=Damp(Y,ty,29,dt);
                if(State=="land"){
                    squish=1-.16*Sin(23*age)*Exp(-9*age);
                    if(age>.52)State="rest";
                }
            }
        }
        Y=Limit(Y,ceiling,floor);
        Sleeping=!Hover && idle>80 && !Held && State=="rest";
        double dx=(mx-X)/s,dy=(my-Y)/s+59;
        bool sees=!Sleeping && dx*dx+dy*dy<360*360;
        EyeX=Damp(EyeX,sees?Limit(dx/50,-2,2):0,14,dt);
        EyeY=Damp(EyeY,sees?Limit(dy/65,-1.6,1.6):0,14,dt);
        if(t>blink+.17)blink=t+2+rng.NextDouble()*4;
        Lid=Sleeping || t-joy<.56 ? 0 : Limit(Abs(t-blink)*15,0,1);
        if(t>stretch+2)stretch=t+14+rng.NextDouble()*15;
        double wake=0;
        if(!Held && State=="rest" && !Sleeping){
            if(t-stretch>=0){
                wake=Pow(Sin((t-stretch)*PI/2),2);
                if(wake>.77)Lid=0;
                flap=64*wake;
            }
            double k=t-knock;
            if(k<.82){double tap=Pow(Sin(PI*k/.41),4);hop=6*tap;bank=8*tap;flap=14*tap;}
            if(t-joy<.55)hop=12*Sin(PI*(t-joy)/.55);
        }
        if(Hover && !Held && State=="rest"){
            // Asymmetric recovery stroke with a slow variation in beat frequency.
            double phase=t*(Calm?18:24)+.52*Sin(3*t);
            flap=43+39*Sin(phase)+6*Sin(phase*2);
            bank+=2*Sin(t*3.2);
        }
        Head=Damp(Head,Sleeping?11:EyeX*2.8-9*wake+1.7*Sin(t*1.4)-bank*.32,11,dt);
        Angle=Damp(Angle,Calm?bank*.38:bank,17,dt);
        Wing=Damp(Wing,Calm?flap*.54:flap,48,dt);
        Lift=(Sleeping?-3:0)+1.3*Sin(t*(Sleeping?1.65:2.7))+4*wake+hop;
        if(Calm)Lift*=.55;
        Squash=squish;
    }
}
