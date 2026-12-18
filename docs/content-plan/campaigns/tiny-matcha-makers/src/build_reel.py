# Tiny matcha makers reel: clips/s1..s6.mp4 (Seedance native SFX) + cap/*.png + sfx/*.mp3 -> out/tiny_matcha_reel.mp4
import subprocess, os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R)
shots=[('s1',0.2,4.7),('s2',1.5,5.0),('s3',0.3,4.8),('s4',0.5,4.5),('s5',0.3,4.8),('s6',0.0,5.0)]
st=[];t=0
for _,a,b in shots: st.append(t); t+=b-a
HOLD=1.5; END=t+HOLD
caps=[('c1',0.15,st[1]-0.1)]+[(f'c{i+1}',st[i]+0.1,st[i+1]-0.1) for i in range(1,5)]+[('c6',st[5]+0.1,st[5]+3.3),('c6b',st[5]+3.4,END)]
sfx=[('pop',0.15,-8,'')]+[('pop',st[i],-8,'') for i in range(1,6)]+[('splash',st[4]+0.15,-6,''),('inflate',st[4]+2.4,-5,'atrim=0:2.2,afade=t=out:st=1.8:d=0.4,')]
inp=[];fc=[];n=len(shots)
for c,a,b in shots: inp+=['-i',f'clips/{c}.mp4']
for i,(c,a,b) in enumerate(shots):
    tp=f',tpad=stop_mode=clone:stop_duration={HOLD}' if i==n-1 else ''
    fc.append(f'[{i}:v]trim={a}:{b},setpts=PTS-STARTPTS,fps=30,scale=1080:1920,setsar=1{tp}[v{i}]')
    ap=f',apad=pad_dur={HOLD}' if i==n-1 else ''
    fc.append(f'[{i}:a]atrim={a}:{b},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.05,volume=6dB{ap}[a{i}]')
fc.append(''.join(f'[v{i}][a{i}]' for i in range(n))+f'concat=n={n}:v=1:a=1[vc][ac]')
fc.append(f'[vc]fade=t=in:st=0:d=0.2,fade=t=out:st={END-0.4}:d=0.4[v0x]')
k=n;last='v0x'
for j,(c,s,e) in enumerate(caps):
    inp+=['-loop','1','-framerate','30','-t',f'{e:.2f}','-i',f'cap/{c}.png']
    fo='' if e>=END else f',fade=t=out:st={e-0.2:.2f}:d=0.2:alpha=1'
    fc.append(f'[{k}:v]format=rgba,fade=t=in:st={s:.2f}:d=0.2:alpha=1{fo}[o{j}]')
    fc.append(f'[{last}][o{j}]overlay=0:0:eof_action=pass:enable=\'between(t,{s:.2f},{e:.2f})\'[w{j}]');last=f'w{j}';k+=1
inp+=['-stream_loop','1','-i','sfx/music.mp3'];fc.append(f'[{k}:a]atrim=0:{END},afade=t=in:d=0.3,afade=t=out:st={END-1.5}:d=1.5,volume=-17dB,aresample=48000,aformat=channel_layouts=stereo[mu]');k+=1
mix=['[ac]','[mu]']
for j,(f,at,g,x) in enumerate(sfx):
    inp+=['-i',f'sfx/{f}.mp3']; ms=int(at*1000)
    fc.append(f'[{k}:a]{x}volume={g}dB,aresample=48000,aformat=channel_layouts=stereo,adelay={ms}|{ms}[x{j}]');mix.append(f'[x{j}]');k+=1
fc.append(''.join(mix)+f'amix=inputs={len(mix)}:normalize=0:duration=first,volume=GAIN,alimiter=limit=0.84,afade=t=out:st={END-0.6}:d=0.6[aout]')
def run(gain,out):
    g=';'.join(fc).replace('GAIN',f'{gain}dB')
    subprocess.run(['ffmpeg','-v','error','-y',*inp,'-filter_complex',g,'-map',f'[{last}]','-map','[aout]','-t',f'{END}',
        '-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',out],check=True)
def lufs(f):
    o=subprocess.run(['ffmpeg','-i',f,'-vn','-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    return float([l for l in o.splitlines() if l.strip().startswith('I:')][-1].split()[1])
# fast loudness pass: audio only
g0=';'.join(fc).replace('GAIN','0dB')+f';[{last}]nullsink'
subprocess.run(['ffmpeg','-v','error','-y',*inp,'-filter_complex',g0,'-map','[aout]','-t',f'{END}','-c:a','pcm_s16le','out/.a.wav'],check=True)
L=lufs('out/.a.wav'); os.remove('out/.a.wav'); gain=round(-14-L+1.0,1)
run(gain,'out/tiny_matcha_reel.mp4'); print('pass1',L,'gain',gain,'final',lufs('out/tiny_matcha_reel.mp4'),'dur',END)
