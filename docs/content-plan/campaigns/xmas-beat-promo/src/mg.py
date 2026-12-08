"""Promo Reel 'Hibi Xmas Beat' (22 s): background (bg.html) + MG overlay (mg.html, render(t)). Facts used = owner-confirmed only."""
import os,json
D=os.path.dirname(os.path.abspath(__file__));X=os.path.abspath(f"{D}/../../matcha-beat/xmas4")
FONTS="".join(f"@font-face{{font-family:'Prompt';font-weight:{w};src:url('file:///root/.fonts/Prompt-{w}-{s}.woff2') format('woff2');}}" for w in (500,600,700) for s in ("thai","latin"))
T=22.0
PH=dict(x=230,y=320,w=621,h=1104)        # phone screen rect (gameplay 540x960 scaled 1.15)
CARD=dict(x=108,y=520,w=864,h=736)       # result card (src crop y70-530 scaled 1.6)
# top captions (start,end,html)
CAP=[(0.1,3.0,'แม่นที่สุดของวัน รับคูปอง Hibi 🏆'),(3.1,6.95,'เพลงคริสต์มาสใหม่ทุกวัน 🎵'),(7.05,10.45,'ท่อน FINAL รัวสุด! 🔥'),(10.6,14.45,'ที่ 1 โหมดยากของวัน 🏆')]
# pills on the phone (start,end,html,top,kind)
PIL=[(3.6,6.9,'กดโดน = ได้ยินเสียงเพลง 🔔',1080,'w'),(7.4,10.4,'โหมดยาก · ชิงอันดับ',1080,'r'),
     (11.0,14.4,'รับคูปองส่วนลด <b>5% → 10% → 15%</b>',1290,'y'),(11.5,14.4,'ตามจำนวนครั้งที่ได้ที่ 1 ของวัน',1400,'s')]
html=f"""<!doctype html><html><head><meta charset="utf-8"><style>{FONTS}
*{{margin:0;padding:0;box-sizing:border-box}}html,body{{width:1080px;height:1920px;background:transparent;overflow:hidden;font-family:Prompt}}
.cap{{position:absolute;left:540px;top:200px;white-space:nowrap;font-weight:700;font-size:60px;color:#fff;padding:14px 40px;border-radius:44px;background:#c8323a;
 box-shadow:0 10px 30px rgba(0,0,0,.35);opacity:0;transform-origin:50% 50%}}
.pil{{position:absolute;left:540px;white-space:nowrap;font-weight:600;font-size:46px;padding:14px 36px;border-radius:40px;opacity:0;box-shadow:0 10px 26px rgba(0,0,0,.35);transform-origin:50% 50%}}
.pil.w{{background:rgba(255,252,244,.96);color:#243e1b}}.pil.r{{background:#243e1b;color:#ffe066;border:5px solid #ffd23f;font-weight:700}}
.pil.y{{background:#ffd23f;color:#243e1b;font-size:50px}}.pil.y b{{color:#c8323a}}.pil.s{{background:rgba(0,0,0,.45);color:#fff;font-size:36px;font-weight:500}}
.scn{{position:absolute;inset:0;opacity:0}}
.scn img{{position:absolute;left:50%;transform:translateX(-50%)}}
.t1{{position:absolute;left:0;right:0;text-align:center;font-weight:700;color:#fff;white-space:nowrap}}
.box{{position:absolute;left:90px;right:90px;text-align:center;background:rgba(255,252,244,.96);border-radius:46px;padding:34px 20px;box-shadow:0 14px 34px rgba(0,0,0,.3)}}
.url{{display:inline-block;margin-top:18px;background:#c8323a;color:#fff;font-weight:700;font-size:74px;padding:14px 44px;border-radius:30px;white-space:nowrap}}
</style></head><body>
{''.join(f'<div class="cap" id="c{i}">{h}</div>' for i,(a,b,h) in enumerate(CAP))}
{''.join(f'<div class="pil {k}" id="p{i}" style="top:{y}px">{h}</div>' for i,(a,b,h,y,k) in enumerate(PIL))}
<div class="scn" id="e"><div class="t1" style="top:215px;font-size:62px">สะสมแต้มทั้งเดือน ✨</div>
 <img src="file://{X}/pose-hug.webp" style="top:330px;height:820px">
 <div class="box" style="top:1170px"><div style="font-weight:600;font-size:46px;color:#4e7c3a">ลุ้นรางวัลใหญ่</div>
 <div style="font-weight:700;font-size:70px;color:#243e1b;white-space:nowrap">ถ้วยชาวัน + แปรงชาเซ็น 🍵</div></div></div>
<div class="scn" id="f"><div class="t1" style="top:215px;font-size:58px">เล่นฟรีบนมือถือ ไม่ต้องโหลดแอป 📱</div>
 <img src="file://{X}/pose-cheer.webp" style="top:320px;height:700px">
 <div class="box" style="top:1040px"><div style="font-weight:700;font-size:62px;color:#243e1b;white-space:nowrap">🎄 Hibi Xmas Beat</div>
 <div class="url">game.hibimatcha.com</div>
 <div style="font-weight:500;font-size:38px;color:#6b6a55;margin-top:20px;white-space:nowrap">เพลงเปลี่ยนทุกวัน · มาแข่งกันว่าใครแม่นสุด!</div></div></div>
<script>
const CAP={json.dumps([(a,b) for a,b,_ in CAP])},PIL={json.dumps([(a,b) for a,b,*_ in PIL])};
const back=x=>{{const c=2.2;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)}};
function life(t,a,b,ia=0.3){{if(t<a||t>b)return [0,0];const u=t-a,v=b-t;let s=u<ia?back(u/ia):1,o=Math.min(1,u/0.08);if(v<0.15){{s*=0.85+0.15*v/0.15;o*=v/0.15}}return [s,o]}}
function scn(id,t,a,b){{const e=document.getElementById(id),u=t-a;if(t<a||t>b){{e.style.opacity=0;return}}e.style.opacity=Math.min(1,u/0.15);
 [...e.children].forEach((c,k)=>{{const w=u-0.12-k*0.35;const o=w<0?0:Math.min(1,w/0.2),y=w<0?40:Math.max(0,40*(1-w/0.35));c.style.opacity=o;
  c.style.transform=(c.tagName==='IMG'?'translateX(-50%) ':'')+`translateY(${{y}}px) scale(${{c.tagName==='IMG'?1+0.02*Math.sin(u*3):1}})`}})}}
function render(t){{
 CAP.forEach(([a,b],i)=>{{const [s,o]=life(t,a,b),e=document.getElementById('c'+i);e.style.opacity=o;e.style.transform=`translateX(-50%) scale(${{s}})`}});
 PIL.forEach(([a,b],i)=>{{const [s,o]=life(t,a,b,0.25),e=document.getElementById('p'+i),u=t-a;const r=(i==1&&u>0&&u<0.4)?Math.sin(u*40)*5*(1-u/0.4):0;
  e.style.opacity=o;e.style.transform=`translateX(-50%) rotate(${{r}}deg) scale(${{u>0&&u<0.25&&i==1?1.5-0.5*back(u/0.25):s}})`}});
 scn('e',t,14.5,18.0);scn('f',t,18.0,{T});
}}
</script></body></html>"""
open(f"{D}/mg.html","w").write(html)
# static background: deep green + warm bokeh lights + soft snow
import random;random.seed(7)
dots="".join(f'<i style="left:{random.randint(-40,1080)}px;top:{random.randint(-40,1920)}px;width:{(s:=random.randint(20,110))}px;height:{s}px;background:{random.choice(["#ffd23f","#ff9f6b","#a8d48a","#ffffff","#ff6b6b"])};opacity:{random.uniform(.10,.32):.2f};filter:blur({random.randint(4,16)}px)"></i>' for _ in range(70))
snow="".join(f'<b style="left:{random.randint(0,1080)}px;top:{random.randint(0,1920)}px;width:{(s:=random.randint(4,10))}px;height:{s}px"></b>' for _ in range(120))
bg=f"""<!doctype html><html><head><meta charset="utf-8"><style>*{{margin:0}}body{{width:1080px;height:1920px;overflow:hidden;
background:radial-gradient(ellipse at 50% 35%,#2f5a24 0,#1b3613 55%,#0f2109 100%)}}i,b{{position:absolute;border-radius:50%}}b{{background:#fff;opacity:.55}}</style></head><body>{dots}{snow}</body></html>"""
open(f"{D}/bg.html","w").write(bg)
json.dump({"T":T,"PH":PH,"CARD":CARD,"caps":[a for a,*_ in CAP],"pills":[a for a,*_ in PIL]},open(f"{D}/mg_meta.json","w"))
print("ok")
