"""Hibi Xmas Beat promo posts: 3-slide carousel 4:5 (1080x1350) + Story 9:16 (1080x1920). HTML -> PNG (Playwright)."""
import os,subprocess,json
D=os.path.dirname(os.path.abspath(__file__));A=os.path.abspath(f"{D}/../art");O=os.path.abspath(f"{D}/../out")
F="".join(f"@font-face{{font-family:'{n}';font-weight:{w};src:url('file:///root/.fonts/{f}-{w}-{s}.woff2') format('woff2');}}"
  for n,f,ws in [("Prompt","Prompt",(500,600,700)),("Plex","IBMPlexSansThai",(400,600))] for w in ws for s in ("thai","latin"))
CSS=F+"""*{margin:0;padding:0;box-sizing:border-box}body{font-family:Plex;color:#fbf8f0;overflow:hidden;position:relative}
.p{font-family:Prompt}.nw{white-space:nowrap}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}
.dark{background:radial-gradient(ellipse at 50% 30%,#2f5a24 0,#1b3613 55%,#0f2109 100%)}
.ttl{font-family:Prompt;font-weight:700;letter-spacing:-1px;text-shadow:0 6px 24px rgba(0,0,0,.45)}.ttl .x{color:#ff5a4f}
.pill{display:inline-block;font-family:Prompt;font-weight:700;border-radius:999px;white-space:nowrap}
.kick{font-family:Prompt;font-weight:600;letter-spacing:3px;color:#ffd23f;font-size:24px}
.url{background:#c8323a;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.4)}
.card{background:rgba(255,252,244,.97);color:#243e1b;border-radius:36px;box-shadow:0 14px 40px rgba(0,0,0,.35)}
.dots i{position:absolute;border-radius:50%;filter:blur(10px)}
"""
import random;random.seed(3)
DOTS='<div class="dots">'+"".join(f'<i style="left:{random.randint(-40,1080)}px;top:{random.randint(-40,1920)}px;width:{(s:=random.randint(30,120))}px;height:{s}px;background:{random.choice(["#ffd23f","#ff9f6b","#a8d48a","#fff"])};opacity:{random.uniform(.10,.28):.2f}"></i>' for _ in range(45))+'</div>'
def img(n):return f"file://{A}/{n}"
P={}
P['01_cover']=(1080,1350,f'''<div class="bg" style="background-image:url({img('hero45.png')})"></div>
<div style="position:absolute;inset:0;background:linear-gradient(rgba(10,26,8,.55),rgba(10,26,8,0) 34%)"></div>
<div style="position:absolute;top:70px;left:0;right:0;text-align:center">
 <div class="kick">HIBI MATCHA CAFE · CHRISTMAS GAME</div>
 <div class="ttl" style="font-size:118px;line-height:1.05;margin-top:10px">Hibi <span class="x">Xmas</span> Beat</div>
 <div class="p nw" style="font-size:40px;font-weight:600;margin-top:16px;text-shadow:0 3px 12px rgba(0,0,0,.5)">เกมกดตามจังหวะเพลงคริสต์มาส 🎄</div>
 <div class="pill" style="margin-top:22px;background:#ffd23f;color:#243e1b;font-size:36px;padding:12px 34px">ใครแม่นที่สุดของวัน รับคูปอง 🏆</div>
</div>
<div style="position:absolute;bottom:46px;left:0;right:0;text-align:center"><span class="pill url" style="font-size:44px;padding:16px 42px">เล่นฟรี 👉 game.hibimatcha.com</span></div>
<div class="pill" style="position:absolute;right:28px;top:28px;background:rgba(0,0,0,.35);font-size:24px;padding:8px 20px">ปัดดูวิธีเล่น →</div>''')
STEPS=[("เปิดเกมบนมือถือ 📱","game.hibimatcha.com<br>ไม่ต้องโหลดแอป"),("ของขวัญถึงเส้น 🎁","แตะปุ่มสีเดียวกัน<br>กดโดน = ได้ยินเสียงเพลง 🔔"),
       ("เพลงใหม่ทุกวัน 🎵","เพลงคริสต์มาส · เลือกโหมด<br>ง่าย / ปกติ / ยาก"),("โหมดยาก ชิงอันดับ 🏆","เข้าด้วย LINE ก่อนเล่น<br>ง่าย/ปกติ เล่นได้เลย")]
P['02_how']=(1080,1350,f'''<div class="bg dark"></div>{DOTS}
<div style="position:absolute;top:64px;left:0;right:0;text-align:center"><div class="kick">HOW TO PLAY</div>
 <div class="ttl" style="font-size:76px;margin-top:6px">เล่นยังไง? 🎮</div></div>
<div style="position:absolute;left:60px;top:250px;width:470px;height:836px;border-radius:52px;background:#0c1609;border:6px solid #ffd23f;box-shadow:0 20px 50px rgba(0,0,0,.5);padding:14px">
 <div style="width:100%;height:100%;border-radius:40px;background:url({img('game_63.2.png')}) center/cover"></div></div>
<div style="position:absolute;left:560px;right:44px;top:250px;height:836px;display:flex;flex-direction:column;justify-content:space-between">
{''.join(f'<div class="card" style="padding:26px 24px;display:flex;gap:16px;align-items:flex-start;min-height:190px"><div class="p" style="flex:none;width:58px;height:58px;border-radius:50%;background:#243e1b;color:#ffd23f;font-weight:700;font-size:32px;display:flex;align-items:center;justify-content:center">{i}</div><div><div class="p" style="font-weight:700;font-size:33px;line-height:1.3;white-space:nowrap">{a}</div><div style="font-size:25px;line-height:1.45;color:#4e5a45;margin-top:6px">{b}</div></div></div>' for i,(a,b) in enumerate(STEPS,1))}
</div>
<div style="position:absolute;bottom:56px;left:0;right:0;text-align:center"><span class="pill" style="background:rgba(255,255,255,.12);font-size:30px;padding:12px 32px">ภาพจากเกมจริง · โหมดยาก แม่นยำ 96% ✨</span></div>''')
P['03_rewards']=(1080,1350,f'''<div class="bg dark"></div>{DOTS}
<div style="position:absolute;top:64px;left:0;right:0;text-align:center"><div class="kick">REWARDS</div>
 <div class="ttl" style="font-size:76px;margin-top:6px">เล่นแล้วได้อะไร? 🎁</div></div>
<div class="card" style="position:absolute;left:60px;right:60px;top:250px;padding:40px 44px">
 <div class="p" style="font-size:30px;font-weight:600;color:#4e7c3a">🏆 ที่ 1 โหมดยาก ประจำวัน</div>
 <div class="p nw" style="font-size:68px;font-weight:700;margin-top:6px">คูปอง <span style="color:#c8323a">5% → 10% → 15%</span></div>
 <div style="font-size:26px;color:#4e5a45;margin-top:8px">ชนะครั้งที่ 1 = 5% · ครั้งที่ 2 = 10% · ครั้งที่ 3 = 15% · ตัดสินตอนเที่ยงคืน</div></div>
<div class="card" style="position:absolute;left:60px;right:60px;top:590px;padding:44px 44px;height:440px">
 <div class="p" style="font-size:30px;font-weight:600;color:#4e7c3a">✨ สะสมแต้มทั้งเดือน</div>
 <div class="p" style="font-size:58px;font-weight:700;margin-top:10px;line-height:1.3">ลุ้นรางวัลใหญ่<br>ถ้วยชาวัน 🍵<br>+ แปรงชาเซ็น</div>
 <img src="{img('pose-hug.webp')}" style="position:absolute;right:16px;bottom:8px;height:400px"></div>
<div style="position:absolute;bottom:140px;left:0;right:0;text-align:center"><span class="pill url" style="font-size:48px;padding:16px 44px">เล่นเลย 👉 game.hibimatcha.com</span></div>
<div style="position:absolute;bottom:72px;left:0;right:0;text-align:center;font-size:26px;color:#cfe0c4">รายละเอียดและอันดับดูได้ในเกม · เพลงเปลี่ยนทุกวัน</div>''')
P['story']=(1080,1920,f'''<div class="bg" style="background-image:url({img('hero916.png')})"></div>
<div style="position:absolute;inset:0;background:linear-gradient(rgba(10,26,8,.85) 18%,rgba(10,26,8,0) 34%,rgba(10,26,8,0) 72%,rgba(10,26,8,.9) 82%)"></div>
<div style="position:absolute;top:150px;left:0;right:0;text-align:center">
 <div class="kick">HIBI MATCHA CAFE</div>
 <div class="ttl" style="font-size:116px;line-height:1.05;margin-top:8px">Hibi <span class="x">Xmas</span> Beat</div>
 <div class="p nw" style="font-size:44px;font-weight:600;margin-top:14px;text-shadow:0 3px 12px rgba(0,0,0,.5)">เกมกดตามจังหวะเพลงคริสต์มาส 🎄</div></div>
<div style="position:absolute;top:1430px;left:0;right:0;text-align:center">
 <div class="pill" style="background:#ffd23f;color:#243e1b;font-size:40px;padding:14px 36px">ที่ 1 โหมดยากของวัน รับคูปอง 5–15% 🏆</div>
 <div style="font-size:30px;font-weight:600;margin-top:12px;color:#ffd23f">ใช้คูปองเมื่อซื้อครบ 150 บาท/บิล</div>
 <div class="p" style="font-size:36px;font-weight:600;margin-top:18px">เล่นฟรีบนมือถือ 👉 <span style="color:#ffd23f">game.hibimatcha.com</span></div>
 <div style="font-size:30px;margin-top:14px;color:#e4eedc">แตะลิงก์ด้านล่างได้เลย 👇</div></div>''')
os.makedirs(O,exist_ok=True);jobs=[]
for k,(w,h,body) in P.items():
    open(f"{D}/{k}.html","w").write(f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}body{{width:{w}px;height:{h}px}}</style></head><body>{body}</body></html>");jobs.append([k,w,h])
js="""const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();for(const [k,w,h] of %s){const p=await b.newPage({viewport:{width:w,height:h}});
await p.goto('file://%s/'+k+'.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);await p.screenshot({path:'%s/'+k+'.png'});await p.close()}await b.close()})()"""%(json.dumps(jobs),D,O)
subprocess.run(["node","-e",js],check=True);print("ok")
