"""Motion graphics for 'ซูเปอร์แมน Capy' Reel (42 s): top captions, time badges, speech bubbles, end card -> mg.html (render with render_mg.js)."""
import os, json
D=os.path.dirname(os.path.abspath(__file__))
FONTS="".join(f"@font-face{{font-family:'Prompt';font-weight:{w};src:url('file:///root/.fonts/Prompt-{w}-{s}.woff2') format('woff2');}}" for w in (500,600,700) for s in ("thai","latin"))
# shot boundaries (s): shot k uses frame index k+2
S=[0.0,3.2,6.2,9.2,12.4,16.0,19.2,22.2,25.6,28.8,32.0,36.4,42.0]
# captions (start, end, html)
CAP=[(0.1,3.1,'แฟนเราเป็นซูเปอร์แมน 🦸'),(9.3,12.3,'ทำอะไรก็เร็วไปหมด ✨'),(12.5,15.9,'ยกเว้น… เรื่องเดียว 🐌'),
     (16.1,19.1,'Hibi ล้างจาน… 🧽'),(19.3,22.1,'ตากผ้า… 👕'),(25.7,28.7,'ในขณะเดียวกัน… 🎮'),(28.9,31.9,'บ้านสะอาดเอี่ยม ✨')]
# time badges (start, end, html, kind)  kind: fast / slow
BAD=[(0.35,3.1,'อาบน้ำ ⚡ 3 นาที','fast'),(3.3,6.1,'กินข้าว ⚡ 5 นาที','fast'),(6.3,9.1,'หลับ ⚡ 10 วินาที','fast'),
     (16.3,19.1,'⏱ 15 นาที','slow'),(19.4,22.1,'⏱ 30 นาที','slow'),(22.3,25.5,'⏱ 45 นาที','slow'),(29.1,31.9,'⏱ 1 ชั่วโมง','slow')]
# bubbles (start, end, who, html, font px, top px, tail x px)
BUB=[(3.6,6.1,'Hibi','ยังไม่ทันได้ชิมเลย… 🥢',58,1190,'75%'),
     (6.6,9.1,'Hibi','หลับแล้ว?!<br>เพิ่งปิดไฟเองนะ',58,1150,'22%'),
     (12.7,14.4,'Capy','เข้าห้องน้ำแป๊บนึงนะ~ 🎮',58,1190,'58%'),
     (14.5,15.9,'Hibi','แป๊บนึง… ของใคร? 🤨',60,1190,'18%'),
     (22.4,23.9,'Hibi','ยังไม่เสร็จอีกเหรอ?',62,1190,'22%'),
     (24.0,25.5,'Capy','(เสียงจากในห้องน้ำ)<br>ใกล้แล้ววววว~',58,1190,'78%'),
     (26.0,28.7,'Capy','อีกด่านเดียว…<br>อีกด่านเดียวจริง ๆ 🎮',58,1210,'48%'),
     (32.1,34.2,'Capy','ซูเปอร์แมนมาแล้ว!<br>ให้ช่วยอะไรดี? 💪',58,1190,'25%'),
     (34.3,36.3,'Hibi','…เสร็จหมดแล้วจ้า 😑',66,1190,'78%'),
     (36.6,38.6,'Capy','งั้น… นวดไหล่ให้นะ 💚',58,1240,'70%')]
END=38.7
html=f"""<!doctype html><html><head><meta charset="utf-8"><style>{FONTS}
*{{margin:0;padding:0;box-sizing:border-box}} html,body{{width:1080px;height:1920px;background:transparent;overflow:hidden;font-family:Prompt}}
.cap{{position:absolute;left:540px;top:250px;white-space:nowrap;font-weight:700;font-size:64px;color:#fff;padding:16px 42px;border-radius:44px;
 background:rgba(36,62,27,.85);box-shadow:0 10px 30px rgba(0,0,0,.25);opacity:0;transform-origin:50% 50%}}
.bad{{position:absolute;left:540px;top:400px;white-space:nowrap;font-weight:700;font-size:70px;padding:10px 40px;border-radius:30px;opacity:0;transform-origin:50% 50%;box-shadow:0 10px 26px rgba(0,0,0,.25)}}
.bad.fast{{background:#243e1b;color:#ffe066;border:6px solid #ffd23f}} .bad.slow{{background:#fff;color:#c8323a;border:6px solid #c8323a}}
.bub{{position:absolute;left:540px;white-space:nowrap;text-align:center;font-weight:600;line-height:1.25;color:#3b2a30;background:#fff;
 padding:30px 46px 26px;border-radius:46px;box-shadow:0 14px 34px rgba(0,0,0,.25);opacity:0;transform-origin:50% 100%}}
.bub:after{{content:'';position:absolute;bottom:-30px;left:var(--tx);margin-left:-22px;border:22px solid transparent;border-top:32px solid #fff;border-bottom:0}}
.tag{{position:absolute;top:-26px;left:30px;font-weight:700;font-size:32px;color:#fff;padding:4px 20px;border-radius:22px}}
.Hibi .tag{{background:#e88aa6}} .Capy .tag{{background:#8a5a2b}}
#end{{position:absolute;left:70px;right:70px;top:250px;text-align:center;opacity:0;background:rgba(255,252,244,.93);border-radius:44px;padding:40px 20px 34px;box-shadow:0 12px 34px rgba(0,0,0,.18)}}
#end .l{{opacity:0;white-space:nowrap}}
#end .a{{font-weight:600;font-size:54px;color:#4e7c3a}}
#end .b{{font-weight:700;font-size:70px;color:#243e1b;line-height:1.25;margin-top:6px}} #end .b span{{color:#c8323a}}
#end .c{{font-weight:600;font-size:44px;color:#fff;margin-top:28px;display:inline-block;background:#e88aa6;padding:12px 34px;border-radius:40px}}
#end .d{{font-weight:500;font-size:34px;color:#6b6a55;margin-top:20px}}
</style></head><body>
{''.join(f'<div class="cap" id="c{i}">{h}</div>' for i,(a,b,h) in enumerate(CAP))}
{''.join(f'<div class="bad {k}" id="d{i}">{h}</div>' for i,(a,b,h,k) in enumerate(BAD))}
{''.join(f'<div class="bub {w}" id="b{i}" style="font-size:{s}px;top:{y}px;--tx:{tx}px"><span class="tag">{w}</span>{h}</div>' for i,(a,b,w,h,s,y,tx) in enumerate(BUB))}
<div id="end"><div class="l a">ซูเปอร์แมนของบ้านเรา…</div><div class="l b">เร็วทุกเรื่อง<br><span>ยกเว้นเรื่องเดียว</span> 🐌</div><div class="l c">แท็กคนที่เข้าห้องน้ำนานที่สุด 👇</div><div class="l d">Hibi &amp; Capy · Hibi Matcha Cafe</div></div>
<script>
const CAP={json.dumps([(a,b) for a,b,h in CAP])},BAD={json.dumps([(a,b) for a,b,h,k in BAD])},BUB={json.dumps([(a,b) for a,b,*_ in BUB])},END={END};
const back=x=>{{const c=2.2;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)}};
function life(t,a,b,ia=0.3){{if(t<a||t>b)return [0,0];const u=t-a,v=b-t;let s=u<ia?back(u/ia):1,o=Math.min(1,u/0.08);
 if(v<0.15){{s*=0.85+0.15*v/0.15;o*=v/0.15}} return [s,o]}}
function render(t){{
 CAP.forEach(([a,b],i)=>{{const [s,o]=life(t,a,b),e=document.getElementById('c'+i);e.style.opacity=o;e.style.transform=`translateX(-50%) scale(${{s}})`}});
 BAD.forEach(([a,b],i)=>{{let [s,o]=life(t,a,b,0.25),e=document.getElementById('d'+i);const u=t-a;
  const rot=(u>0&&u<0.4)?Math.sin(u*40)*6*(1-u/0.4):0;   // stamp wobble
  e.style.opacity=o;e.style.transform=`translateX(-50%) rotate(${{-4+rot}}deg) scale(${{u<0.25&&u>0?1.6-0.6*back(u/0.25):s}})`}});
 BUB.forEach(([a,b],i)=>{{let [s,o]=life(t,a,b,0.35),e=document.getElementById('b'+i);
  const sh=(i==8&&t>a&&t<a+0.5)?Math.sin((t-a)*60)*6*(1-(t-a)/0.5):0;
  e.style.opacity=o;e.style.transform=`translateX(calc(-50% + ${{sh}}px)) scale(${{s}})`}});
 const E=document.getElementById('end'),u=t-END;E.style.opacity=u<0?0:Math.min(1,u/0.2);
 [...E.children].forEach((l,k)=>{{const w=u-k*0.6;l.style.opacity=w<0?0:Math.min(1,w/0.25);l.style.transform=`translateY(${{w<0?30:Math.max(0,30*(1-w/0.35))}}px)`}});
}}
</script></body></html>"""
open(f"{D}/mg.html","w").write(html); json.dump(S,open(f"{D}/timeline.json","w")); print("mg.html ok")
json.dump({"caps":[a for a,*_ in CAP],"badges":[a for a,*_ in BAD],"bubbles":[a for a,*_ in BUB],"end":END},open(f"{D}/mg_times.json","w"))
