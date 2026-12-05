# MATCHA CITY reel: 9 Seedance clips (hard cuts) + HUD overlays + music (owner's song) + synthesized SFX. 1080x1920, 28 s.
import subprocess, os
H=os.path.dirname(os.path.abspath(__file__)); V=os.path.join(H,'..')
SONG=os.path.join(V,'..','..','xmas-band-hibi-capy','audio','funky_hibi_matcha_2m08-2m38.m4a')
# (clip, in-point, duration)
SHOTS=[(1,1.6,2.5),(2,0.5,2.5),(3,0.3,2.5),(4,0.2,3.0),(5,0.3,3.5),(6,0.5,2.5),(7,0.0,2.4),(8,0.8,4.1),(9,0.0,5.0)]
# (hud png, start, end)
HUD=[('s1',0,2.5),('s2',2.5,5),('s3',5,7.5),('s4a',7.5,9.1),('s4b',9.1,10.5),('s5',10.5,14),
     ('s6a',14,14.8),('s6b',14.8,15.6),('s6c',15.6,16.5),('s7',16.5,18.9),('s8',18.9,23),('s9a',23,25),('s9b',25,28)]
inp=[];fc=[]
for k,(c,ss,d) in enumerate(SHOTS):
    inp+=['-ss',str(ss),'-t',str(d),'-i',f'{V}/clips/c{c:02d}.mp4']
    fc.append(f'[{k}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,format=yuv420p[v{k}]')
fc.append(''.join(f'[v{k}]' for k in range(len(SHOTS)))+f'concat=n={len(SHOTS)}:v=1:a=0[base]')
last='base'; n=len(SHOTS)
for j,(h,a,b) in enumerate(HUD):
    inp+=['-i',f'{V}/hud/{h}.png']
    fc.append(f'[{last}][{n+j}:v]overlay=0:0:enable=\'between(t,{a},{b-0.001})\'[o{j}]'); last=f'o{j}'
m=n+len(HUD); inp+=['-i',SONG,'-i',f'{V}/sfx.wav']
# music: dip for the deadpan beat (7.6-10.4), fade out at end
fc.append(f"[{m}:a]atrim=0:28,asetpts=PTS-STARTPTS,volume='if(between(t,7.6,10.4),0.3,1)':eval=frame,afade=t=out:st=26.5:d=1.5[mu]")
fc.append(f'[{m+1}:a]volume=0.9[fx]')
fc.append('[mu][fx]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.8:level=0,volume=-1.1dB[a]')
out=f'{V}/matcha_city_reel_28s.mp4'
subprocess.run(['ffmpeg','-y','-loglevel','error',*inp,'-filter_complex',';'.join(fc),'-map',f'[{last}]','-map','[a]',
  '-c:v','libx264','-crf','19','-preset','medium','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-ar','48000','-t','28','-movflags','+faststart',out],check=True)
print(out)
