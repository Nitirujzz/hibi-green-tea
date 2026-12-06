"""Original playful ukulele bed for 'ซูเปอร์แมน Capy' (42 s, 104 BPM). Karplus-Strong ukulele, glockenspiel melody, shaker, sub. -> music.wav"""
import numpy as np, scipy.io.wavfile as wf, os
SR=48000; BPM=104; B=60/BPM; T=42.0; N=int(SR*(T+2))
L=np.zeros(N); R=np.zeros(N); np.random.seed(11)
def ks(f,dur,bright=0.5,decay=0.996):
    n=int(SR*dur); p=max(2,int(SR/f)); buf=np.random.uniform(-1,1,p)
    for _ in range(int(3*(1-bright))+1): buf=0.5*(buf+np.roll(buf,1))
    out=np.zeros(n)
    for i in range(n): out[i]=buf[i%p]; buf[i%p]=decay*0.5*(buf[i%p]+buf[(i+1)%p])
    return out*np.exp(-np.arange(n)/SR*1.8)
def add(sig,t,g=1.0,pan=0.0):
    i=int(t*SR)
    if i>=N: return
    j=min(N,i+len(sig)); s=sig[:j-i]*g; L[i:j]+=s*(1-pan); R[i:j]+=s*(1+pan)
hz=lambda m:440*2**((m-69)/12)
CH={"C":[67,60,64,72],"G":[67,62,71,67],"Am":[69,60,64,69],"F":[69,60,65,69],"Dm":[69,62,65,69]}
ROOT={"C":36,"G":31,"Am":33,"F":29,"Dm":38}
nb=int(np.ceil(T/(4*B))); PROG=(["C","G","Am","F"]*6)[:nb-1]+["C"]
cache={}
def note(m,d,br):
    k=(m,round(d,2),br)
    if k not in cache: cache[k]=ks(hz(m),d,br)
    return cache[k]
PAT=[(0,1),(1,1),(1.5,-1),(2,1),(2.5,-1),(3,1),(3.5,-1)]
for bar,ch in enumerate(PROG):
    t0=bar*4*B; last=bar==len(PROG)-1
    for b,d in ([(0,1)] if last else PAT):
        st=CH[ch] if d>0 else CH[ch][::-1]
        for k,m in enumerate(st): add(note(m,3.0 if last else 0.9,0.55 if d>0 else 0.75),t0+b*B+k*0.011,g=0.15 if d>0 else 0.10,pan=-0.15)
    n=int(SR*(4*B)); tt=np.arange(n)/SR
    for b in (0,2):
        add(0.11*np.sin(2*np.pi*hz(ROOT[ch]+12)*tt[:int(SR*2*B)])*np.exp(-tt[:int(SR*2*B)]*1.5)*(1-np.exp(-tt[:int(SR*2*B)]*40)),t0+b*B)
# bouncy glockenspiel melody from bar 1 (pentatonic, call & answer)
PEN=[72,74,76,79,81,84]; rng=np.random.RandomState(3)
for bar in range(1,len(PROG)-1):
    for beat in ((0,1,2,3.5) if bar%2 else (0,1.5,2,3)):
        m=PEN[rng.randint(0,len(PEN))]; n=int(SR*1.2); tt=np.arange(n)/SR; f=hz(m)
        s=(np.sin(2*np.pi*f*tt)+0.35*np.sin(2*np.pi*f*2.76*tt)*np.exp(-tt*6))*np.exp(-tt*3.2)*(1-np.exp(-tt*300))
        add(0.05*s,bar*4*B+beat*B,pan=0.25)
for k in range(8,int((len(PROG)-1)*8)):
    n=int(SR*0.06); tt=np.arange(n)/SR; s=np.diff(np.concatenate([[0],np.random.uniform(-1,1,n)*np.exp(-tt*60)]))
    add(s*(0.016 if k%2 else 0.010),k*B/2,pan=0.3)
mix=np.stack([L,R],1)
for d,g in ((0.029,0.22),(0.061,0.13)): i=int(d*SR); mix[i:]+=g*mix[:-i]
mix=mix[:int(SR*(T+0.5))]; fo=int(SR*0.8); mix[-fo:]*=np.linspace(1,0,fo)[:,None]; mix/=np.max(np.abs(mix))*1.12
wf.write(os.path.join(os.path.dirname(os.path.abspath(__file__)),"music.wav"),SR,(mix*32767).astype(np.int16)); print("music ok",mix.shape[0]/SR)
