using System;
class Flight{
    static void Expect(bool b){if(!b)throw new Exception("motion regression");}
    static void Main(){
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
