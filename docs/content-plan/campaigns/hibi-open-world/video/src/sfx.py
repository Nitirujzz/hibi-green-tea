# Synthesized SFX bed (original) + music from the owner's song "Funky Hibi Matcha" (2:08-2:36), 28 s, 48 kHz stereo.
import numpy as np, subprocess, os
SR=48000; T=28.0; N=int(SR*T); R=np.random.default_rng(7)
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..','sfx.wav')
x=np.zeros(N)
def add(t,s,g=1.0):
    i=int(t*SR); s=s[:max(0,N-i)]; x[i:i+len(s)]+=g*s
def env(n,a=0.005,r=0.2):
    t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/r)
def noise(d): return R.standard_normal(int(SR*d))
def lp(s,k):  # simple moving-average low-pass
    return np.convolve(s,np.ones(k)/k,'same')
def screech(d=1.6):
    n=int(SR*d); t=np.arange(n)/SR; f=1800-500*t/d
    return (0.5*np.sin(2*np.pi*np.cumsum(f)/SR)*(1+0.3*np.sin(2*np.pi*23*t))+0.4*lp(noise(d),3))*np.minimum(1,t/0.05)*np.clip((d-t)/0.4,0,1)
def boom(d=0.9,f0=70):
    n=int(SR*d); t=np.arange(n)/SR; return (np.sin(2*np.pi*f0*t*(1-0.4*t))+0.5*lp(noise(d),40))*env(n,0.002,0.25)
def hit(d=0.35): n=int(SR*d); return (0.8*lp(noise(d),6)+np.sin(2*np.pi*120*np.arange(n)/SR))*env(n,0.001,0.06)
def whoosh(d=0.6):
    n=int(SR*d); t=np.arange(n)/SR; s=lp(noise(d),12)-lp(noise(d),60); return s*np.sin(np.pi*t/d)**2*3
def tick(): n=int(SR*0.05); return np.sin(2*np.pi*2600*np.arange(n)/SR)*env(n,0.0005,0.008)
def ding(f=1568,d=1.2):
    n=int(SR*d); t=np.arange(n)/SR; return (np.sin(2*np.pi*f*t)+0.4*np.sin(2*np.pi*2*f*t)+0.2*np.sin(2*np.pi*3.01*f*t))*env(n,0.002,0.35)
def chime():
    s=np.zeros(int(SR*1.6))
    for k,f in enumerate([1047,1319,1568,2093]):
        d=ding(f,1.2); i=int(k*0.09*SR); s[i:i+len(d)]+=0.5*d
    return s
add(0.0,screech(),0.35); add(2.2,hit(),0.5)            # drift + stop
add(2.5,whoosh(1.2),0.25)                                # wind on the look
add(5.0,boom(0.8,90),0.7); add(5.05,hit(),0.5)            # door kick
add(7.6,hit(),0.9); add(7.62,boom(0.4,60),0.5)           # counter slam
add(10.45,whoosh(0.5),0.5)                               # whisk mode
for k in range(16): add(10.6+k*0.2,whoosh(0.18),0.18)    # whisking swishes
for k in range(10): add(14.0+k*0.25,tick(),0.6)          # clock ticks
add(16.5,whoosh(1.0),0.4); add(17.4,ding(2093,0.8),0.35) # slide + catch
add(19.0,chime(),0.4)                                    # bliss
add(23.2,boom(1.4,55),0.9); add(23.25,lp(noise(1.2),25)*env(int(SR*1.2),0.01,0.4),0.5)  # matcha puff
add(24.0,chime(),0.35)                                   # mission complete
x=np.tanh(x*0.9)*0.8
st=np.stack([x,x],1).astype(np.float32)
import wave
w=wave.open(OUT,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((st*32767).astype('<i2').tobytes()); w.close(); print('sfx ok')
