# Storyboard "MATCHA CITY: ภารกิจมัทฉะ" — 9 shots, ~28s. Thai text laid out in HTML, rendered by Chromium.
import os, subprocess, base64
D = os.path.dirname(os.path.abspath(__file__)) + "/.."
F = "".join(f"@font-face{{font-family:P;font-weight:{w};src:url('file:///root/.fonts/Prompt-{w}-{s}.woff2');unicode-range:{r}}}"
            for w in (400, 500, 600) for s, r in (("thai", "U+0E00-0E7F"), ("latin", "U+0000-0DFF,U+0E80-FFFF")))
S = [
 ("00:00–02.5", "ESTABLISHING · ดริฟต์มาจอด", "Wide, low angle, drone ลงหา", "Hibi ขับรถเปิดประทุนสีมิ้นต์ ดริฟต์จอดหน้าร้าน ควันล้อฟุ้ง", "เครื่องยนต์ + ล้อเสียดถนน + เบสตึบแรก", "HUD: MATCHA CITY · 16:47 · มินิแมปมีหมุดใบชา"),
 ("02.5–05", "THE LOOK", "Close-up, push-in ช้า", "ถอดแว่นลงครึ่งตา จ้องแบบจริงจังสุดชีวิต", "เพลงหยุด 1 จังหวะ · เสียงลมพัด", "ซับ: Hibi: \"ถึงเวลาแล้ว…\""),
 ("05–07.5", "ENTRANCE · เตะประตู", "Slow-mo 50% → speed ramp", "เตะประตูเปิด ลูกค้าหันขวับ ครัวซองต์หลุดมือ", "ประตูปัง + เสียง gasp + crowd hush", "ป๊อปอัป: ภารกิจใหม่ — สั่งมัทฉะให้ได้"),
 ("07.5–10.5", "THE ORDER", "Medium two-shot, OTS", "ตบเคาน์เตอร์ ‘ขอแก้วที่สดชื่นที่สุดในเมืองนี้!’ Capy ยักคิ้วนิ่ง ๆ", "ตบโต๊ะ + เพลงเงียบ (deadpan beat)", "ซับ: Capy: \"…หวานกี่เปอร์เซ็นต์ครับ\""),
 ("10.5–14", "WHISK MODE", "Low angle hero + whip-pan, motion blur", "Capy ตีมัทฉะเร็วระดับเทพ ฟองกระจาย", "เพลงดรอป + วิ้ง ๆ ของแปรง", "แถบ: ความเข้มข้น ▮▮▮▮▮ MAX"),
 ("14–16.5", "THE WAIT", "ECU เหงื่อ / นาฬิกา insert", "Hibi เคาะนิ้วรัว เหงื่อหยดเม็ดเดียว เหลือบมองนาฬิกา", "ติ๊กต่อกดดัน + เคาะโต๊ะ", "ตัวจับเวลา 00:03… 00:02…"),
 ("16.5–19.5", "THE SLIDE", "Tracking shot ตามแก้ว", "Capy ไถแก้ว Kirei Yuzu ไปตามเคาน์เตอร์ Hibi รับโดยไม่หันมอง", "แก้วไถลยาว + 'ติ๊ง'", "ไอเท็มที่ได้: Kirei Yuzu ฿89"),
 ("19.5–23", "BLISS", "Close-up, soft glow", "ดูดคำแรก ละลายเป็นกระต่ายนุ่มนิ่ม แว่นไหลลงจมูก", "เพลงเปลี่ยนเป็นเสียงระฆังหวาน ๆ", "เกจใบชา: ความสดชื่น +100"),
 ("23–28", "MISSION COMPLETE", "Slow-mo walk to camera", "เดินออกคู่กัน ฉากหลังผงมัทฉะฟุ้ง ‘บึ้ม’ (ไม่อันตราย)", "บึ้มเบา ๆ + เบสจบ + เสียงเชียร์", "ภารกิจสำเร็จ! · CTA: มาทำภารกิจที่ Hibi Matcha Cafe"),
]
def img(i):
    return "data:image/png;base64," + base64.b64encode(open(f"{D}/storyboard/frames/g0{i}.png", "rb").read()).decode()
css = F + """@page{size:1600px 900px;margin:0}*{margin:0;box-sizing:border-box}body{font-family:P;background:#0f1412;color:#eee;width:1600px;position:relative}
.pg{width:1600px;height:900px;padding:40px 50px;position:relative;overflow:hidden;page-break-after:always}
h1{font-weight:600;font-size:54px;letter-spacing:2px;color:#b8e07a}h1 span{color:#fff}
.sub{font-size:20px;color:#9aa;margin:4px 0 30px}.tx{width:196px;padding-top:4px}
.row{display:flex;gap:26px}      .c{width:480px;display:flex;gap:14px}.c img{width:270px;height:480px;flex:none;object-fit:cover;border-radius:10px;border:2px solid #2b3a30}
.t{display:flex;flex-direction:column;font-size:15px;color:#b8e07a;font-weight:600}
.n{font-size:22px;font-weight:600;margin:2px 0 6px;color:#fff}
.k{font-size:14px;line-height:1.55;color:#ccd}.k b{color:#8fbf5a;font-weight:500;display:block;margin-top:6px}
.hud{margin-top:12px;font-size:14px;background:#1d2a22;border-left:4px solid #b8e07a;padding:6px 10px;border-radius:4px}
.ft{position:absolute;bottom:22px;left:50px;right:50px;font-size:13px;color:#677;display:flex;justify-content:space-between}
.cover{display:flex;gap:50px;align-items:center}.cover img{height:820px;border-radius:14px}
.cv h1{font-size:96px;line-height:1}.cv p{font-size:22px;line-height:1.7;color:#ccd;margin-top:18px}.cv b{color:#b8e07a;font-weight:500}
"""
pages = [f"""<div class=pg><div class=cover><img src="{img(1)}"><div class=cv><h1>MATCHA<br><span>CITY</span></h1>
<div class=sub style="font-size:28px;margin-top:14px">ภารกิจ: สั่งมัทฉะให้ได้ — Storyboard Reel 28 วิ</div>
<p><b>Look:</b> กราฟิกเกมโอเพนเวิลด์สมจริง แสงจริง ขนจริง — แต่ Hibi & Capy ยังเป็นตัวการ์ตูนตามชีตตัวละคร<br>
<b>ฮาตรงไหน:</b> มาดโหดแบบหนังแอ็กชัน แต่ภารกิจคือ ‘สั่งชาเขียว’ / Capy นิ่งใส่ทุกฉาก / ตบท้ายละลายเป็นก้อนนุ่ม<br>
<b>Hook 3 วิแรก:</b> ดริฟต์ + ถอดแว่น (ไม่มีช่วงเงียบเปล่า)<br>
<b>เมนูพระเอก:</b> Kirei Yuzu ฿89 (Matcha Refreshers)<br>
<b>เสียง:</b> เพลงแนว hip-hop/funk ต้นฉบับ (หรือท่อน Funky Hibi Matcha) + SFX ตามจังหวะตัด<br>
<b>HUD:</b> ออกแบบเองทั้งหมด — ไม่ใช้โลโก้ ฟอนต์ หรือคำของเกมใด ๆ</p></div></div>
<div class=ft><span>Hibi Matcha Cafe · Open-World Parody</span><span>Frames: Higgsfield (gpt_image_2_5) · Video: Seedance 9:16</span></div></div>"""]
for p in range(3):
    cells = ""
    for j in range(3):
        i = p * 3 + j
        t, n, cam, act, snd, hud = S[i]
        cells += f"""<div class=c><img src="{img(i+1)}"><div class=tx><div class=t><span>SHOT {i+1:02d}</span><span>{t} s</span></div>
<div class=n>{n}</div><div class=k><b>กล้อง</b> {cam}<br><b>แอ็กชัน</b> {act}<br><b>เสียง</b> {snd}</div><div class=hud>{hud}</div></div></div>"""
    pages.append(f"""<div class=pg><h1>MATCHA <span>CITY</span></h1><div class=sub>Storyboard · หน้า {p+1}/3</div><div class=row>{cells}</div>
<div class=ft><span>Hibi Matcha Cafe · Open-World Parody</span><span>{p+2}/4</span></div></div>""")
html = f"<html><head><meta charset=utf-8><style>{css}</style></head><body>{''.join(pages)}</body></html>"
out = f"{D}/storyboard"
open(f"{out}/storyboard.html", "w").write(html)
subprocess.run(["/opt/pw-browsers/chromium", "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                f"--print-to-pdf={out}/matcha_city_storyboard.pdf", f"file://{out}/storyboard.html"], check=True, capture_output=True)
print("ok")
