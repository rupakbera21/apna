using System;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using static System.Math;

class Bird : Canvas {
    readonly Dictionary<string,Image> parts=new Dictionary<string,Image>();
    readonly Canvas pose=new Canvas{Width=160,Height=160};
    string scene,hand;
    public Bird(){
        Width=Height=168;
        var frame=new Viewbox{Width=120,Height=120,Child=pose};
        SetLeft(frame,24);SetTop(frame,24);Children.Add(frame);
        foreach(var k in "body wing head eyes blink hand phone radio letter".Split(' ')){
            var i=new Image{Width=160,Height=160,IsHitTestVisible=false};
            parts[k]=i;pose.Children.Add(i);
        }
        var target=new System.Windows.Shapes.Ellipse{Width=93,Height=101,Fill=Brushes.Transparent};
        SetLeft(target,38);SetTop(target,35);Children.Add(target);
        Dress("sharma");
    }
    public void Dress(string name){
        if(name==scene || !(name=="sharma"||name=="chatterjee"||name=="iyer"))return;
        scene=name;
        foreach(var kv in parts){
            using(var stream=typeof(Bird).Assembly.GetManifestResourceStream(name+"-"+kv.Key+".png")){
                var source=BitmapFrame.Create(stream,BitmapCreateOptions.None,BitmapCacheOption.OnLoad);
                var frame=new FormatConvertedBitmap(source,PixelFormats.Pbgra32,null,0);
                frame.Freeze();kv.Value.Source=frame;
            }
        }
    }
    public void Draw(Motion m,string prop){
        if(hand!=prop){
            foreach(var k in new[]{"hand","phone","radio","letter"})parts[k].Visibility=k==prop?Visibility.Visible:Visibility.Hidden;
            hand=prop;
        }
        var root=Matrix.Identity;
        root.ScaleAt(1+(1-m.Squash)*.55,m.Squash,80,144);
        root.RotateAt(m.Angle,80,113);
        root.Translate(0,m.FloatOffset);
        pose.RenderTransform=new MatrixTransform(root);
        var head=Matrix.Identity;
        head.RotateAt(m.Head,80,80);head.Translate(0,-m.Lift);
        parts["head"].RenderTransform=parts["blink"].RenderTransform=new MatrixTransform(head);
        var eyes=Matrix.Identity;
        eyes.ScaleAt(1,Max(.02,m.Lid),80,63);eyes.Translate(m.EyeX,m.EyeY);eyes.Append(head);
        parts["eyes"].RenderTransform=new MatrixTransform(eyes);
        parts["eyes"].Opacity=m.Lid<.18?0:1;
        parts["blink"].Opacity=m.Lid<.18?1:0;
        parts["wing"].RenderTransform=new RotateTransform(m.Wing,47,91);
        parts[hand].RenderTransform=new RotateTransform(-m.Wing*.87-m.Lift*1.7,111,96);
    }
}
