"""Edit 'ซูเปอร์แมน Capy' Reel (42 s, 1080x1920): 12 Seedance shots (clip ASMR kept), MG overlay, original ukulele bed (music.py) + SFX."""
import subprocess, os, json
D=os.path.dirname(os.path.abspath(__file__)); os.chdir(D)
S=json.load(open("timeline.json")); T=S[-1]
OFF={2:0.6,3:0.5,4:0.6,5:0.0,6:0.2,7:0.0,8:0.6,9:0.4,10:0.5,11:0.5,12:0.3,13:0.05}   # where each 5 s clip is cut in
SPD={13:0.88}                                                                       # playback speed per clip (default 1)
def run(a): subprocess.run(["ffmpeg","-v","error","-y"]+a,check=True)
def dur(p): return float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",p]))
GR="eq=saturation=1.04:contrast=1.02,unsharp=5:5:0.25:5:5:0"
PUNCH={12,9}   # small zoom punch at the start of these shots (comedy beats)
def shot(i,out,t):
    n=round(t*30); v=f"clips/v{i:02d}.mp4"; sp=SPD.get(i,1.0)
    o=max(0,min(OFF.get(i,0.3),dur(v)-t*sp-0.05))
    z=f"if(lte(on,8),1.12-0.015*on,1.0+0.03*(on-8)/{n})" if i in PUNCH else f"1.0+0.05*on/{n}"
    vf=(f"[0:v]trim=start={o:.2f},setpts=(PTS-STARTPTS)/{sp},fps=30,scale=2160:3840:flags=lanczos,"
        f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,setsar=1,{GR}[v];"
        f"[0:a]atrim=start={o:.2f},asetpts=PTS-STARTPTS,atempo={sp},aresample=48000,atrim=0:{n/30:.4f},afade=t=in:d=0.04,afade=t=out:st={n/30-0.06:.4f}:d=0.06[a]")
    run(["-i",v,"-filter_complex",vf,"-map","[v]","-map","[a]","-frames:v",str(n),"-c:v","libx264","-pix_fmt","yuv420p","-crf","16","-preset","medium",
         "-c:a","pcm_s16le","-ac","2",out.replace(".mp4",".mkv")])
    return out.replace(".mp4",".mkv")
os.makedirs("segs",exist_ok=True)
L=[shot(k+2,f"segs/s{k+2:02d}.mp4",S[k+1]-S[k]) for k in range(len(S)-1)]
open("segs/list.txt","w").write("".join(f"file '{os.path.basename(x)}'\n" for x in L))
run(["-f","concat","-safe","0","-i","segs/list.txt","-c:v","copy","-c:a","pcm_s16le","base.mkv"])
run(["-i","base.mkv","-vn","-af","highpass=f=60,loudnorm=I=-22:TP=-4:LRA=9","-ar","48000","-ac","2","asmr.wav"])
if not os.path.exists("music.wav"): subprocess.run(["python3","music.py"],check=True)
# SFX (synth)
run(["-f","lavfi","-i","aevalsrc='0.9*sin(2*PI*(300+900*exp(-t*40))*t)*exp(-t*28)':s=48000:d=0.18","-af","volume=-20dB","pop.wav"])
run(["-f","lavfi","-i","aevalsrc='0.9*sin(2*PI*(160*exp(-t*9))*t)*exp(-t*14)+0.3*(random(0)-0.5)*exp(-t*40)':s=48000:d=0.35","-af","volume=-15dB","stamp.wav"])
run(["-f","lavfi","-i","aevalsrc='0.7*sin(2*PI*(1200-1000*t/0.5)*t)*exp(-t*3)':s=48000:d=0.5","-af","volume=-18dB","scratch.wav"])
run(["-f","lavfi","-i","aevalsrc='0.5*sin(2*PI*1568*t)*exp(-t*4)+0.35*sin(2*PI*2093*t)*exp(-t*5)+0.25*sin(2*PI*2637*t)*exp(-t*6)':s=48000:d=1.4","-af","volume=-22dB","chime.wav"])
run(["-f","lavfi","-i","anoisesrc=d=0.45:c=pink:a=0.6","-af","bandpass=f=1800:w=1400,afade=t=in:d=0.2,afade=t=out:st=0.2:d=0.25,volume=-17dB","whoosh.wav"])
MG=json.load(open("mg_times.json"))
ev=[("whoosh.wav",0.05),("scratch.wav",12.35),("chime.wav",MG["end"])]
ev+=[("stamp.wav",a) for a in MG["badges"]]+[("pop.wav",a) for a in MG["bubbles"]+MG["caps"]]
ins=[];fl=[]
for k,(f,t) in enumerate(ev): ins+=["-i",f]; fl.append(f"[{k}]adelay={int(t*1000)}|{int(t*1000)}[e{k}]")
fl.append("".join(f"[e{k}]" for k in range(len(ev)))+f"amix=inputs={len(ev)}:normalize=0,apad,atrim=0:{T}[o]")
run(ins+["-filter_complex",";".join(fl),"-map","[o]","-ac","2","-ar","48000","sfx.wav"])
# music dips: slow-mo gag (12.4-16.0) and deadpan beat (34.3-36.4)
duck="volume='if(between(t,12.4,16.0),0.22,if(between(t,34.3,36.4),0.3,1))':eval=frame"
run(["-i","music.wav","-i","asmr.wav","-i","sfx.wav","-filter_complex",
     f"[0:a]volume=-6dB,{duck}[m];[1:a]volume=-3dB[s];[m][s][2:a]amix=inputs=3:normalize=0,atrim=0:{T},afade=t=out:st={T-0.7}:d=0.7,loudnorm=I=-15:TP=-2:LRA=8,volume=1dB,alimiter=limit=0.80:level=disabled[a]",
     "-map","[a]","-ar","48000","mix.wav"])
run(["-i","base.mkv","-framerate","30","-i","frames/%05d.png","-i","mix.wav","-filter_complex","[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v]",
     "-map","[v]","-map","2:a","-c:v","libx264","-preset","medium","-crf","19","-r","30","-c:a","aac","-b:a","192k","-movflags","+faststart","-t",str(T),
     "../../capy_superman_reel.mp4"])
print("done")
