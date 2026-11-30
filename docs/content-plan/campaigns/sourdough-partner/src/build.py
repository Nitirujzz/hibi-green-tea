"""Sourdough partner call (FB group post 1080x1350): Higgsfield backgrounds + HTML text overlay -> Chromium PNG/JPG."""
import subprocess, os
from PIL import Image
D=os.path.abspath(os.path.join(os.path.dirname(__file__),"..")); A=f"{D}/art"; O=f"{D}/out"
mark=open(f"{D}/../../brand/logo/hibi_mark.svg").read()
F="".join(f"@font-face{{font-family:P;font-weight:{w};src:url('file:///root/.fonts/Prompt-{w}-{s}.woff2');unicode-range:{r}}}" for w in (500,600,700) for s,r in (("thai","U+0E00-0E7F"),("latin","U+0000-0DFF,U+0E80-FFFF")))
F+=open("/root/.fonts/extra/cormorant_local.css").read()
CH1=["🥖 ซาวโดว์หั่นชิ้นพร้อมเสิร์ฟ","📦 ส่งได้สม่ำเสมอ","🤝 คุยรายละเอียดกันได้"]
CH3=["📏 ชิ้นเท่ากันทุกชิ้น","🫒 เสิร์ฟคู่เนย Extra Virgin Olive Oil สูตรพิเศษ"]
CH2=["📏 ชิ้นเท่ากันทุกชิ้น","🧈🫒 คู่เนย & น้ำมันมะกอกสูตรพิเศษ","📦 ส่งได้สม่ำเสมอ"]
def build(name,bg,chips=CH1):
    G="#243e1b"
    html=f"""<!doctype html><html><head><meta charset="utf-8"><style>{F}
*{{margin:0;padding:0;box-sizing:border-box}} body{{width:1080px;height:1350px;position:relative;overflow:hidden;font-family:P;color:{G};background:url('file://{A}/{bg}') center/cover}}
.top{{position:absolute;left:0;right:0;top:70px;text-align:center}}
.tag{{display:inline-block;font-family:'Cormorant Garamond';font-size:30px;letter-spacing:6px;color:#fff;background:#4e7c3a;padding:6px 28px;border-radius:30px}}
h1{{font-weight:700;font-size:88px;line-height:1.05;margin-top:22px}} h1 i{{font-family:'Cormorant Garamond';font-weight:500;font-style:italic;font-size:104px;color:#8a5a2b}}
.sub{{font-weight:600;font-size:40px;margin-top:14px}}
.chips{{display:flex;justify-content:center;gap:10px;margin-top:22px;flex-wrap:nowrap;padding:0 30px}}
.chip{{white-space:nowrap;font-weight:500;font-size:24px;background:rgba(255,252,244,.92);border:2px solid #d9cdb4;border-radius:999px;padding:8px 16px;box-shadow:0 4px 12px rgba(0,0,0,.06)}}
.foot{{position:absolute;left:40px;right:40px;bottom:40px;display:flex;align-items:center;gap:18px;background:rgba(255,252,244,.94);border-radius:28px;padding:16px 24px;box-shadow:0 10px 26px rgba(0,0,0,.15)}}
.foot svg path{{fill:{G}}}
</style></head><body>
<div class="top"><span class="tag">PARTNER WANTED</span>
<h1>ตามหา <i>Sourdough</i><br>Partner 🍞</h1>
<div class="sub">มาเสิร์ฟคู่มัทฉะที่ Hibi Matcha Cafe 🍵</div>
<div class="chips">{"".join(f'<span class="chip">{c}</span>' for c in chips)}</div></div>
<div class="foot">{mark.replace('<svg ','<svg height="76" ')}
<div style="flex:1"><div style="font-weight:700;font-size:34px;line-height:1.1">Hibi Matcha Cafe</div><div style="font-size:25px;color:#4e7c3a">ร้านมัทฉะ 5 สาขา · @hibimatchacafe</div></div>
<div style="font-weight:700;font-size:28px;background:#e5484d;color:#fff;border-radius:999px;padding:12px 24px;white-space:nowrap">💬 ทักแชทได้เลย</div></div>
</body></html>"""
    p=f"{O}/{name}.html"; open(p,"w").write(html)
    subprocess.run(["/opt/pw-browsers/chromium","--headless=new","--no-sandbox","--disable-gpu","--hide-scrollbars","--allow-file-access-from-files","--virtual-time-budget=4000",
                    f"--screenshot={O}/{name}_raw.png","--window-size=1080,1500","file://"+p],check=True,capture_output=True)
    Image.open(f"{O}/{name}_raw.png").crop((0,0,1080,1350)).convert("RGB").save(f"{O}/{name}.jpg",quality=93); os.remove(f"{O}/{name}_raw.png"); os.remove(p)
build("sourdough_partner_A_photo","bg_photo.png")
build("sourdough_partner_B_hibi_capy","bg_chars.png")
build("sourdough_partner_C_butter_oil","bg_butter_oil.png",CH2)
build("sourdough_partner_D_dip","bg_dip.png",CH2)
build("sourdough_partner_E_hibi_capy_spread","bg_hc_spread.png",CH3)
build("sourdough_partner_F_hibi_capy_cheers","bg_hc_cheers.png",CH3)
print("ok")
