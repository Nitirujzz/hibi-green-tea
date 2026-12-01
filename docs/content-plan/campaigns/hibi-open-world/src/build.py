"""Open-world game style Hibi posts (original UI, not any real game's branding): HUD + key-art title over Higgsfield art."""
import subprocess, os
from PIL import Image
D=os.path.abspath(os.path.join(os.path.dirname(__file__),"..")); A=f"{D}/art"; O=f"{D}/out"
F="".join(f"@font-face{{font-family:P;font-weight:{w};src:url('file:///root/.fonts/Prompt-{w}-{s}.woff2');unicode-range:{r}}}" for w in (600,700) for s,r in (("thai","U+0E00-0E7F"),("latin","U+0000-0DFF,U+0E80-FFFF")))
BASE="*{margin:0;padding:0;box-sizing:border-box}body{width:1080px;height:1350px;position:relative;overflow:hidden;font-family:P;color:#fff}"
OUT=lambda c,w=4:f"-webkit-text-stroke:{w}px {c};paint-order:stroke fill"
def shot(name,body,bg):
    p=f"{O}/{name}.html"; open(p,"w").write(f"<!doctype html><html><head><meta charset='utf-8'><style>{F}{BASE}body{{background:url('file://{A}/{bg}') center/cover}}</style></head><body>{body}</body></html>")
    subprocess.run(["/opt/pw-browsers/chromium","--headless=new","--no-sandbox","--disable-gpu","--hide-scrollbars","--allow-file-access-from-files","--virtual-time-budget=3000",
                    f"--screenshot={O}/{name}_raw.png","--window-size=1080,1500","file://"+p],check=True,capture_output=True)
    Image.open(f"{O}/{name}_raw.png").crop((0,0,1080,1350)).convert("RGB").save(f"{O}/{name}.jpg",quality=93); os.remove(f"{O}/{name}_raw.png"); os.remove(p)
leaf=lambda on:f'<svg width="46" height="46" viewBox="0 0 24 24"><path d="M5 19C5 10 11 4 20 4c0 9-6 15-15 15z" fill="{"#7fd14a" if on else "rgba(255,255,255,.25)"}" stroke="#102a12" stroke-width="1.6"/><path d="M5 19L14 10" stroke="#102a12" stroke-width="1.4"/></svg>'
hud=f'''
<div style="position:absolute;left:36px;top:40px;width:560px;background:rgba(10,20,12,.72);border-left:8px solid #7fd14a;border-radius:10px;padding:18px 22px">
 <div style="font-size:24px;color:#7fd14a;font-weight:700;letter-spacing:2px">ภารกิจใหม่</div>
 <div style="font-size:38px;font-weight:700;line-height:1.2;margin-top:4px">สั่ง Kirei Yuzu Matcha</div>
 <div style="font-size:26px;opacity:.9;margin-top:4px">ฐาน Sayaka · โซดา · หวาน 3g</div></div>
<div style="position:absolute;right:36px;top:40px;text-align:right">
 <div style="font-size:64px;font-weight:700;color:#9be86a;{OUT('#0c1f0e',6)}">฿89</div>
 <div style="display:flex;gap:4px;justify-content:flex-end;margin-top:6px">{leaf(1)*3}{leaf(0)*2}</div>
 <div style="font-size:22px;font-weight:600;margin-top:2px;{OUT('#0c1f0e',4)}">ระดับความอยากมัทฉะ</div></div>
<div style="position:absolute;left:36px;bottom:150px;width:230px;height:230px;border-radius:50%;border:6px solid rgba(10,20,12,.85);background:radial-gradient(circle,#3c5a3c,#1e2f20);overflow:hidden">
 <svg width="230" height="230" viewBox="0 0 230 230"><g stroke="#8aa08a" stroke-width="14" opacity=".55"><path d="M0 120H230M115 0V230M30 0L200 230"/></g>
 <path d="M115 175 C115 140 160 140 160 95" stroke="#7fd14a" stroke-width="8" fill="none" stroke-dasharray="14 10"/>
 <circle cx="160" cy="85" r="20" fill="#e5484d" stroke="#fff" stroke-width="4"/><text x="160" y="93" font-size="22" text-anchor="middle">🍵</text>
 <path d="M115 162 l-12 24 l12 -7 l12 7z" fill="#fff"/></svg></div>
<div style="position:absolute;left:110px;right:110px;bottom:60px;text-align:center;font-size:34px;font-weight:600;line-height:1.35;{OUT('#000',5)}">
 <span style="color:#ffd23f">Hibi:</span> “ขอ Kirei Yuzu โซดา หวาน 3 กรัม… เร็ว ๆ นะ 😎”</div>'''
shot("open_world_01_mission",hud,"scene.png")
title=f'''
<div style="position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.35),transparent 30%,transparent 72%,rgba(0,0,0,.55))"></div>
<div style="position:absolute;left:0;right:0;top:46px;text-align:center">
 <div style="font-size:30px;font-weight:700;letter-spacing:10px;color:#ffd23f;{OUT('#2a1200',5)}">HIBI MATCHA CAFE PRESENTS</div>
 <div style="font-size:150px;font-weight:700;line-height:.95;font-style:italic;color:#fff;{OUT('#0c1f0e',12)};transform:rotate(-4deg);margin-top:10px">MATCHA<br><span style="color:#9be86a">CITY</span></div></div>
<div style="position:absolute;left:40px;right:40px;bottom:46px;text-align:center">
 <div style="display:inline-block;background:#e5484d;color:#fff;font-size:34px;font-weight:700;padding:10px 26px;border-radius:12px;transform:rotate(-2deg);box-shadow:0 8px 0 #8a1f23">ภารกิจ: สั่งมัทฉะให้ทันก่อนพระอาทิตย์ตก 🌇</div></div>'''
shot("open_world_00_cover",title,"keyart.png")
print("ok")
