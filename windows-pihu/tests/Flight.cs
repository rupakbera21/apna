using System;
class Flight{
    static void Expect(bool b){if(!b)throw new Exception("motion regression");}
    static void Main(){
        foreach(double s in new[]{1,1.25,1.5,2}){
            Motion.Perch(200*s,590*s,140*s,0,1200*s,125*s,760*s,s,.75,out var x,out var y);
            Expect(x==492.5*s && y==140*s);
            Motion.Perch(0,1200*s,0,0,1200*s,125*s,760*s,s,.75,out x,out y);
            Expect(x==1132*s && y==192*s);
            Motion.Perch(0,600*s,10,0,1200*s,125*s,760*s,s,.75,out x,out y);
            Expect(x>600*s && y<300*s);
        }
        Expect(Motion.Dock(1556,76,8,1996,1.5));
        Expect(!Motion.Dock(240,76,8,1996,1.5));
        Expect(!Motion.Dock(1556,760,8,1996,1.5));
        Expect(!Motion.Dock(1556,76,440,1996,1.5));
        var hover=new Motion{Hover=true};
        hover.Pin(160,180);
        double min=100,max=0;
        for(int i=0;i<180;i++){
            hover.Step(1d/60,160,180,125,700,0,0,130);
            min=Math.Min(min,hover.Wing);max=Math.Max(max,hover.Wing);
            Expect(!hover.Sleeping && Math.Abs(hover.FloatOffset)<5);
        }
        Expect(max-min>50);
        hover.Reduced=true;hover.Step(.02,160,180,125,700,0,0,130);
        Expect(hover.Wing==0 && hover.FloatOffset==0);
        Expect(Motion.BubbleOpacity(2,true)==1 && Motion.BubbleOpacity(3,true)<.5 && Motion.BubbleOpacity(3.4,true)==0);
        Expect(Motion.BubbleOpacity(4,false)==1 && Motion.BubbleOpacity(13,false)==0);
        foreach(double hz in new[]{24,30,60,120}){
            var m=new Motion();m.Pin(740,730);m.Fly(true);
            for(int i=0;i<3*hz;i++){
                m.Step(1/hz,660,780,120,780,770,700,0);
                Expect(m.Y<=780&&m.Y>=120);
                if(i==(int)(hz*.14))Expect(m.Y>730 && m.State=="slip");
                if(hz==60)Console.WriteLine($"{m.X:F2},{m.Y:F2},{m.Wing:F2},{m.Angle:F2},{m.Head:F2},{m.Lid:F2},{m.Lift:F2},{m.Squash:F3}");
            }
            Expect(m.State=="rest" && Math.Abs(m.X-660)<.1 && m.EyeX>0);
            m.Fly();for(int i=0;i<hz*3;i++)m.Step(1/hz,410+i/hz,350,130,780,400,300,100);
            Expect(m.Sleeping && Math.Abs(m.X-413)<1);
            m.Held=true;m.Step(.01,700,320,130,780,0,0,0);Expect(m.X==700&&m.Y==320);
            m.Reduced=true;m.Step(.03,811,520,130,780,0,0,0);Expect(m.X==811&&m.Angle==0&&m.Wing==0);
        }
    }
}
