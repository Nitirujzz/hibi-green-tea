# Cinematic reel: clips/s1..s6.mp4 (Seedance, native SFX) + cap/*.png + sfx/*.mp3 -> out/dr_doom_reel.mp4
import subprocess, os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(R)
# (clip, in, out) -> timeline order
shots=[('s1',0.0,5.0),('s2',0.5,4.5),('s3',0.5,4.5),('s4',0.3,4.8),('s5',0.3,4.8),('s6',0.0,5.0)]
starts=[];t=0
for _,a,b in shots: starts.append(t); t+=b-a
HOLD=1.5; END=t+HOLD
caps=[('c1a',0.2,2.0),('c1b',2.0,5.0),('c2',5.15,9.0),('c3',9.3,13.0),('c4',13.3,15.6),('c4b',15.3,17.5),
      ('c5',17.7,22.0),('c6',22.3,26.0),('c6b',25.7,END)]
# sfx: file, at, gain dB, extra filter
sfx=[('braam',0.0,-2,''),('laugh',5.4,-4,''),('scratch',8.75,-1,''),('whoosh',12.7,-4,''),
     ('braam',13.0,-9,'atrim=0:3,afade=t=out:st=2:d=1,'),('gasp',14.3,-6,'atrim=0:3,afade=t=out:st=2.3:d=0.7,'),
     ('whoosh',17.2,-6,''),('powerup',23.2,-3,'')]
inp=[];fc=[]
for c,a,b in shots: inp+=['-i',f'clips/{c}.mp4']
n=len(shots)
for i,(c,a,b) in enumerate(shots):
    tp=f',tpad=stop_mode=clone:stop_duration={HOLD}' if i==n-1 else ''
    fc.append(f'[{i}:v]trim={a}:{b},setpts=PTS-STARTPTS,fps=30,scale=1080:1920,setsar=1{tp}[v{i}]')
    ap=f',apad=pad_dur={HOLD}' if i==n-1 else ''
    fc.append(f'[{i}:a]atrim={a}:{b},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=7dB{ap}[a{i}]')
fc.append(''.join(f'[v{i}][a{i}]' for i in range(n))+f'concat=n={n}:v=1:a=1[vc][ac]')
fc.append(f'[vc]fade=t=in:st=0:d=0.25,fade=t=out:st={END-0.4}:d=0.4[v0x]')
k=n;last='v0x'
for j,(c,s,e) in enumerate(caps):
    inp+=['-loop','1','-framerate','30','-t',f'{e}','-i',f'cap/{c}.png']
    fo='' if e>=END else f',fade=t=out:st={e-0.25}:d=0.25:alpha=1'
    fc.append(f'[{k}:v]format=rgba,fade=t=in:st={s}:d=0.25:alpha=1{fo}[o{j}]')
    fc.append(f'[{last}][o{j}]overlay=0:0:eof_action=pass:enable=\'between(t,{s},{e})\'[w{j}]');last=f'w{j}';k+=1
# music: epic 0..8.75 (cut by scratch), funny 9.3..END
inp+=['-i','sfx/music_epic.mp3'];fc.append(f'[{k}:a]atrim=0:8.9,afade=t=in:d=0.3,afade=t=out:st=8.6:d=0.15,volume=-15dB,aresample=48000,aformat=channel_layouts=stereo[me]');k+=1
inp+=['-i','sfx/music_funny.mp3'];fc.append(f'[{k}:a]atrim=0:{END-9.3},afade=t=in:d=0.4,afade=t=out:st={END-9.3-1.2}:d=1.2,volume=-19dB,adelay=9300|9300,aresample=48000,aformat=channel_layouts=stereo[mf]');k+=1
mix=['[ac]','[me]','[mf]']
for j,(f,at,g,x) in enumerate(sfx):
    inp+=['-i',f'sfx/{f}.mp3']; ms=int(at*1000)
    fc.append(f'[{k}:a]{x}volume={g}dB,aresample=48000,aformat=channel_layouts=stereo,adelay={ms}|{ms}[x{j}]');mix.append(f'[x{j}]');k+=1
fc.append(''.join(mix)+f'amix=inputs={len(mix)}:normalize=0:duration=first,volume=GAIN,alimiter=limit=0.89,afade=t=out:st={END-0.6}:d=0.6[aout]')
def run(gain,out):
    g=';'.join(fc).replace('GAIN',f'{gain}dB')
    subprocess.run(['ffmpeg','-v','error','-y',*inp,'-filter_complex',g,'-map',f'[{last}]','-map','[aout]','-t',f'{END}',
        '-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',out],check=True)
def lufs(f):
    o=subprocess.run(['ffmpeg','-i',f,'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    return float([l for l in o.splitlines() if l.strip().startswith('I:')][-1].split()[1])
tmp='out/.tmp.mp4'; run(0,tmp); L=lufs(tmp); print('pass1',L)
gain=round(-14-L+1.0,1); run(gain,'out/dr_doom_reel.mp4'); os.remove(tmp); print('gain',gain,'final',lufs('out/dr_doom_reel.mp4'),'dur',END)
