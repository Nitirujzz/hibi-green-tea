"""Compose 'Hibi Xmas Beat' promo Reel (22 s, 1080x1920): real gameplay capture (capture.js) in a phone frame + MG overlay + game audio + SFX."""
import subprocess,os,json
from PIL import Image,ImageDraw,ImageFilter
D=os.path.dirname(os.path.abspath(__file__));os.chdir(D)
M=json.load(open("mg_meta.json"));T=M["T"];PH=M["PH"];CARD=M["CARD"]
AOFF=1.579   # game_audio time = capture time - AOFF (flash/beep sync marker, cap/sync.json)
def run(a):subprocess.run(["ffmpeg","-v","error","-y"]+a,check=True)
bg=Image.open("bg.png").convert("RGB")
def framed(r,rad,name,bez=18):
    im=bg.copy();sh=Image.new("RGBA",im.size,(0,0,0,0));d=ImageDraw.Draw(sh)
    d.rounded_rectangle([r["x"]-bez+6,r["y"]-bez+18,r["x"]+r["w"]+bez+6,r["y"]+r["h"]+bez+18],rad+bez,fill=(0,0,0,150))
    sh=sh.filter(ImageFilter.GaussianBlur(18));im.paste(sh,(0,0),sh);d=ImageDraw.Draw(im)
    d.rounded_rectangle([r["x"]-bez,r["y"]-bez,r["x"]+r["w"]+bez,r["y"]+r["h"]+bez],rad+bez,fill=(12,22,9),outline=(255,210,63),width=5)
    im.save(name);m=Image.new("L",(r["w"],r["h"]),0);ImageDraw.Draw(m).rounded_rectangle([0,0,r["w"]-1,r["h"]-1],rad,fill=255);m.save(name.replace(".png","_mask.png"))
framed(PH,46,"bg_phone.png");framed(CARD,40,"bg_card.png",14)
# segments: (start,end,kind,src_video_start,src_audio_start)
SEG=[(0.0,3.0,"g",61.0,61.0),(3.0,7.0,"g",15.0,15.0),(7.0,10.5,"g",66.0,66.0),(10.5,14.5,"r",78.0,74.5),(14.5,T,"e",None,22.0)]
os.makedirs("segs",exist_ok=True);L=[]
for k,(a,b,kind,vs,as_) in enumerate(SEG):
    d=b-a;o=f"segs/s{k}.mkv";n=round(d*30)
    if kind=="g":
        vf=(f"[0:v]trim=start={vs},setpts=PTS-STARTPTS,scale={PH['w']}:{PH['h']}:flags=lanczos,unsharp=5:5:0.4[g];[g][2:v]alphamerge[ga];"
            f"[1:v][ga]overlay={PH['x']}:{PH['y']}:shortest=0,format=yuv420p[v]");ins=["-i","cap/game30.mp4","-loop","1","-i","bg_phone.png","-loop","1","-i","bg_phone_mask.png"]
    elif kind=="r":
        vf=(f"[0:v]trim=start={vs},setpts=PTS-STARTPTS,crop=540:460:0:70,scale={CARD['w']}:{CARD['h']}:flags=lanczos,unsharp=5:5:0.4[g];[g][2:v]alphamerge[ga];"
            f"[1:v][ga]overlay={CARD['x']}:{CARD['y']},format=yuv420p[v]");ins=["-i","cap/game30.mp4","-loop","1","-i","bg_card.png","-loop","1","-i","bg_card_mask.png"]
    else:
        vf="[1:v]format=yuv420p[v]";ins=["-i","cap/game30.mp4","-loop","1","-i","bg.png"]
    af=f"[a]atrim=start={as_-AOFF:.3f},asetpts=PTS-STARTPTS,atrim=0:{n/30:.4f},afade=t=in:d=0.05,afade=t=out:st={n/30-0.08:.4f}:d=0.08[ao]"
    run(ins+["-i","cap/game_audio.wav","-filter_complex",vf+";"+af.replace("[a]",f"[{ins.count('-i')}:a]"),"-map","[v]","-map","[ao]","-frames:v",str(n),"-r","30",
             "-c:v","libx264","-crf","14","-preset","medium","-c:a","pcm_s16le","-ar","48000","-ac","2",o]);L.append(o)
open("segs/list.txt","w").write("".join(f"file '{os.path.basename(x)}'\n" for x in L))
run(["-f","concat","-safe","0","-i","segs/list.txt","-c","copy","base.mkv"])
# SFX (synth)
run(["-f","lavfi","-i","anoisesrc=d=0.45:c=pink:a=0.6","-af","bandpass=f=1800:w=1400,afade=t=in:d=0.2,afade=t=out:st=0.2:d=0.25,volume=-17dB","whoosh.wav"])
run(["-f","lavfi","-i","aevalsrc='0.9*sin(2*PI*(160*exp(-t*9))*t)*exp(-t*14)+0.3*(random(0)-0.5)*exp(-t*40)':s=48000:d=0.35","-af","volume=-15dB","stamp.wav"])
run(["-f","lavfi","-i","aevalsrc='0.9*sin(2*PI*(300+900*exp(-t*40))*t)*exp(-t*28)':s=48000:d=0.18","-af","volume=-20dB","pop.wav"])
run(["-f","lavfi","-i","aevalsrc='0.5*sin(2*PI*1568*t)*exp(-t*4)+0.35*sin(2*PI*2093*t)*exp(-t*5)+0.25*sin(2*PI*2637*t)*exp(-t*6)':s=48000:d=1.4","-af","volume=-20dB","chime.wav"])
ev=[("whoosh.wav",x-0.2) for x in (3.0,7.0,10.5,14.5,18.0)]+[("pop.wav",x) for x in M["caps"]]+[("stamp.wav",x) for x in M["pills"]]+[("chime.wav",18.6)]
ins=[];fl=[]
for k,(f,t) in enumerate(ev):ins+=["-i",f];ms=int(max(0,t)*1000);fl.append(f"[{k}]adelay={ms}|{ms}[e{k}]")
fl.append("".join(f"[e{k}]" for k in range(len(ev)))+f"amix=inputs={len(ev)}:normalize=0,apad,atrim=0:{T}[o]")
run(ins+["-filter_complex",";".join(fl),"-map","[o]","-ac","2","-ar","48000","sfx.wav"])
run(["-i","base.mkv","-i","sfx.wav","-filter_complex",f"[0:a]volume=-2dB[g];[g][1:a]amix=inputs=2:normalize=0,atrim=0:{T},afade=t=out:st={T-0.8}:d=0.8,loudnorm=I=-15:TP=-2:LRA=9,volume=1dB,alimiter=limit=0.80:level=disabled[a]","-map","[a]","-ar","48000","mix.wav"])
if not os.path.exists("mg/00000.png") or len(os.listdir("mg"))<round(T*30):subprocess.run(["node","render_mg.js","mg","30",str(T)],check=True)
os.makedirs("../out",exist_ok=True)
run(["-i","base.mkv","-framerate","30","-i","mg/%05d.png","-i","mix.wav","-filter_complex","[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v]",
     "-map","[v]","-map","2:a","-c:v","libx264","-preset","medium","-crf","18","-r","30","-c:a","aac","-b:a","192k","-movflags","+faststart","-t",str(T),"../xmas_beat_promo_reel.mp4"])
print("done")
