"""Storyboard book: Hibi & Capy · ตอน "ซูเปอร์แมน Capy" (HTML -> Chromium print-to-PDF, A4 landscape)."""
import os, subprocess
D=os.path.dirname(os.path.abspath(__file__)); F=os.path.abspath(f"{D}/../frames"); O=os.path.abspath(f"{D}/../storyboard")
FONTS="".join(f"@font-face{{font-family:'{fam}';font-weight:{w};src:url('file:///root/.fonts/{f}-{w}-{s}.woff2') format('woff2');}}"
  for fam,f in [("Prompt","Prompt"),("Plex","IBMPlexSansThai")] for w in ([400,500,600,700] if f=="Prompt" else [400,600]) for s in ["thai","latin"])
img=lambda n:f"file://{F}/s{n:02d}.jpg"

# (frame, title, narration, dialogue list [(who, line)], badge, camera, sound, seconds)
SC=[
 (2,"อาบน้ำไว","ตอนเช้า… Capy อาบน้ำเสร็จในพริบตา ไอน้ำยังไม่ทันจาง ตัวก็ออกมาแล้ว",
   [("Hibi","เอ๊ะ! เสร็จแล้วเหรอ?"),("Capy","เร็วเหมือนลมเลยใช่มั้ย~")],"⚡ 3 นาที","Medium · Capy พุ่งผ่านกล้อง + speed lines","“วื้ด!” + เสียงประตู","0:00–0:03 (HOOK)"),
 (3,"กินไว","มื้อเที่ยง… ข้าวหมดชามก่อน Hibi จะได้คีบคำแรกด้วยซ้ำ",
   [("Hibi","…ยังไม่ทันได้ชิมเลย")],"⚡ 5 นาที","Wide โต๊ะอาหาร → ซูมชามเปล่า","“ปิ๊ง!” ชามว่าง","0:03–0:06"),
 (4,"หลับง่าย","ตอนกลางคืน… หัวถึงหมอนปุ๊บ หลับปั๊บ",
   [("Hibi","หลับแล้ว?! เพิ่งปิดไฟเองนะ")],"⚡ 10 วินาที","Medium · ไฟหรี่ลง zzz ลอยขึ้น","เสียงกรนเบา ๆ “ฟี้~”","0:06–0:09"),
 (5,"ซูเปอร์แมนของบ้าน","Hibi คิดในใจ… แฟนเรานี่เหมือนซูเปอร์แมนเลย ทำอะไรก็เร็วไปหมด",
   [],"🦸 ซูเปอร์แมน Capy","ภาพฝัน · กล้องตาม Capy บินผ่านเมฆ","ดนตรีฮีโร่สั้น ๆ (แต่งเอง) “ตะแด๊น!”","0:09–0:12"),
 (6,"ยกเว้น… เรื่องเดียว","แต่มีอยู่เรื่องเดียว… ที่ช้าที่สุดในโลก Capy หยิบมือถือ เปิดเกม แล้วค่อย ๆ เดินไปห้องน้ำ",
   [("Capy","เข้าห้องน้ำแป๊บนึงนะ~ (ตาไม่ละจากจอ)"),("Hibi","แป๊บนึง… ของใคร?")],"🐌 โหมดช้า","Medium · เดินช้า ๆ สโลว์โมชัน + หอยทากแซง","เพลงหยุด → เสียงเกม “ติ๊ด ติ๊ด” + เสียงเดิน “ตึ๊บ… ตึ๊บ…”","0:12–0:16"),
 (7,"ล้างจาน","Hibi เริ่มล้างจานกองโต… Capy เดินเข้าห้องน้ำไปทั้งที่ยังเล่นเกมอยู่ ปิดประตูดังแกร๊ก",
   [],"⏱ 15 นาที","Medium · Hibi หน้า, Capy เดินเข้าห้องน้ำด้านหลัง","น้ำไหล + ฟองสบู่ป๊อป ๆ + เสียงเกมลอดประตู","0:16–0:19"),
 (8,"ตากผ้า","ตากผ้าจนหมดตะกร้า… ก็ยังไม่ออกมา",
   [("Hibi","…")],"⏱ 30 นาที","Wide ระเบียง · Hibi หันมองประตู","นกร้อง + ลมพัดผ้า","0:19–0:22"),
 (9,"ก๊อก ก๊อก","ถูพื้นไปครึ่งบ้าน… เลยเคาะประตูถามซะหน่อย",
   [("Hibi","Capy~ ยังไม่เสร็จอีกเหรอ?"),("Capy (ในห้องน้ำ)","ใกล้แล้ววววว~")],"⏱ 45 นาที","Close · มือเคาะประตู → Hibi แก้มป่อง","“ก๊อก ก๊อก” + เสียงเกมจากข้างใน","0:22–0:26"),
 (10,"ในขณะเดียวกัน…","โลกส่วนตัวของ Capy… บัลลังก์เกมเมอร์ ด่านต่อด่าน ไม่มีหยุด!",
   [("Capy","อีกด่านเดียว… อีกด่านเดียวจริง ๆ")],"👑 บัลลังก์ของ Capy","Medium · ซูมเข้าช้า ๆ หน้าฟิน","เสียงเกม “ติ๊ง! LEVEL UP!” + เพลงชิล","0:26–0:29"),
 (11,"บ้านสะอาดเอี่ยม","บ้านสะอาด ผ้าพับเรียบร้อย ต้นไม้รดน้ำแล้ว… ประตูห้องน้ำก็เปิดออกพอดี",
   [],"⏱ 1 ชั่วโมง","Wide · Hibi หมดแรงบนโซฟา ประตูเปิด แสงส่อง","“แอ๊ด…” + ประกายวิ้ง ๆ","0:29–0:32"),
 (12,"ซูเปอร์แมนมาแล้ว!","Capy ออกมาพร้อมผ้าคลุมซูเปอร์แมน พร้อมช่วยเต็มที่",
   [("Capy","ซูเปอร์แมนมาแล้ว! ให้ช่วยอะไรดี?"),("Hibi (หน้าตาย)","…เสร็จหมดแล้วจ้า")],"😑","Two-shot · ค้างหน้าตาย Hibi 1 วิ","เงียบ 0.3 วิ → “ตึ่ง!” (มุกจังหวะ)","0:32–0:36"),
 (13,"ตอนจบ","Capy เลยขอแก้ตัว… นวดไหล่ให้ ส่วน Hibi ได้นั่งจิบมัทฉะลาเต้แก้วโปรด",
   [("Capy","งั้น… ให้ซูเปอร์แมนนวดไหล่ให้นะ"),("Hibi","อืม… ค่อยหายเหนื่อยหน่อย 💚")],"💚 End card","ภาพนิ่ง · ตัวหนังสือขึ้นทีละบรรทัด","เพลงอบอุ่นจบ","0:36–0:42"),
]

CSS=FONTS+"""@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Plex';color:#3b3a2e}
.pg{width:297mm;height:210mm;position:relative;overflow:hidden;page-break-after:always;
 background:radial-gradient(circle at 8% 8%,#e9f5df 0,transparent 30%),radial-gradient(circle at 95% 95%,#fff3c4 0,transparent 28%),#fbf8f0}
h1,h2,h3,.pr{font-family:'Prompt'}
.ft{position:absolute;left:14mm;right:14mm;bottom:7mm;display:flex;justify-content:space-between;font-size:9pt;color:#8a8770}
.hd{position:absolute;left:14mm;right:14mm;top:9mm;display:flex;justify-content:space-between;align-items:center;border-bottom:2px dashed #d8e3c8;padding-bottom:3mm}
.hd h2{font-size:15pt;color:#243e1b}.hd h2 span{color:#c8323a}.hd .m{font-size:9.5pt;color:#6b6a55}
.one{position:absolute;left:14mm;right:14mm;top:24mm;bottom:16mm;display:grid;grid-template-columns:auto 1fr;gap:10mm}
.one .im{position:relative;height:100%;aspect-ratio:3/4;border-radius:6mm;background-size:cover;background-position:center;box-shadow:0 2mm 6mm rgba(60,90,40,.18)}
.one .no{position:absolute;left:4mm;top:4mm;background:#a8d48a;color:#1d3314;font-family:'Prompt';font-weight:700;font-size:20pt;padding:.5mm 4mm;border-radius:4mm}
.one .bd{position:absolute;right:4mm;bottom:4mm;background:rgba(255,252,244,.95);color:#243e1b;font-family:'Prompt';font-weight:700;font-size:16pt;padding:1.5mm 4mm;border-radius:4mm;box-shadow:0 1mm 3mm rgba(0,0,0,.15)}
.one .tx{display:flex;flex-direction:column;justify-content:center;padding-right:4mm}
.one h3{font-size:26pt;color:#243e1b;line-height:1.2}.one .t{font-size:11pt;color:#c8323a;font-family:'Prompt';font-weight:600;margin-top:1mm}
.one .na{font-size:15pt;line-height:1.6;margin-top:5mm;color:#3b3a2e}
.dl{margin-top:5mm;display:flex;flex-direction:column;gap:3mm}
.dl div{font-size:14pt;line-height:1.4;padding:3mm 5mm;border-radius:5mm}
.dl .h{background:#fdeef1;color:#7a2a44;margin-right:12mm}.dl .c{background:#f3e9dc;color:#5a3d22;margin-left:12mm}
.dl b{font-family:'Prompt';font-weight:600}
.k{font-size:10.5pt;color:#555443;margin-top:7mm;line-height:1.6;border-top:2px dashed #d8e3c8;padding-top:3mm}.k b{color:#3f8f3a;font-family:'Prompt'}
"""
def scene(i,s):
    n,tt,na,dl,bd,cam,snd,tc=s
    d="".join(f'<div class="{"h" if w.startswith("Hibi") else "c"}"><b>{w}:</b> “{l}”</div>' for w,l in dl)
    return (f'<div class="one"><div class="im" style="background-image:url({img(n)})"><div class="no">{i:02d}</div><div class="bd">{bd}</div></div>'
            f'<div class="tx"><h3>{tt}</h3><div class="na">{na}</div><div class="dl">{d}</div>'
            f'<div class="k"><b>ใช้ทำคลิป</b> · {tc}<br><b>🎥</b> {cam}<br><b>🔊</b> {snd}</div></div></div>')
HD=lambda p:(f'<div class="hd"><h2>Hibi &amp; Capy <span>·</span> ตอน “ซูเปอร์แมน Capy”</h2><div class="m">Storyboard · หน้า {p}</div></div>')
FT='<div class="ft"><span>Hibi Matcha Cafe · Hibi &amp; Capy Story · Storyboard v1 · 6 ธ.ค. 2026</span><span>ภาพประกอบ: Higgsfield (อ้างอิงชีตตัวละครทางการ)</span></div>'

pages=[]
# cover
pages.append(f'''<div class="pg" style="background:#f6efe2">
<div style="position:absolute;inset:0;background:url({img(1)}) center 62%/cover"></div>
<div style="position:absolute;left:0;right:0;top:0;height:55%;background:linear-gradient(#f9f3e8 35%,rgba(249,243,232,0))"></div>
<div style="position:absolute;left:0;right:0;top:12mm;text-align:center">
 <div class="pr" style="font-size:13pt;letter-spacing:2px;color:#3f8f3a;font-weight:600">HIBI &amp; CAPY STORY</div>
 <h1 style="font-size:46pt;color:#243e1b;line-height:1.15;margin-top:2mm">ซูเปอร์แมน <span style="color:#c8323a">Capy</span></h1>
 <div class="pr" style="font-size:16pt;color:#5a3d22;margin-top:1mm">เร็วทุกเรื่อง… ยกเว้นเรื่องเดียว 🐌</div>
</div>
<div style="position:absolute;right:10mm;bottom:8mm;background:rgba(255,252,244,.92);border-radius:4mm;padding:2mm 5mm;font-size:10pt;color:#6b6a55">Storyboard ฉบับเล่ม · 12 ฉาก</div></div>''')
# overview
thumbs="".join(f'<div style="text-align:center"><div style="aspect-ratio:3/4;border-radius:3mm;background:url({img(s[0])}) center/cover;position:relative">'
               f'<div style="position:absolute;left:1.5mm;top:1.5mm;background:#a8d48a;font-family:Prompt;font-weight:700;font-size:9pt;padding:0 2mm;border-radius:2mm">{i:02d}</div></div>'
               f'<div class="pr" style="font-size:8.5pt;font-weight:600;color:#243e1b;margin-top:1mm;line-height:1.2">{s[1]}</div></div>' for i,s in enumerate(SC,1))
pages.append(f'''<div class="pg">{HD(2)}
<div style="position:absolute;left:14mm;top:25mm;width:118mm">
 <h3 class="pr" style="font-size:16pt;color:#3f8f3a">เรื่องย่อ</h3>
 <p style="font-size:11pt;line-height:1.6;margin-top:1.5mm">Capy เป็นผู้ชายที่ทำทุกอย่าง<b>เร็วเหมือนซูเปอร์แมน</b> อาบน้ำไว กินข้าวไว หัวถึงหมอนก็หลับทันที
 จน Hibi แอบปลื้มในใจ… แต่มีอยู่เรื่องเดียวที่เขาช้าที่สุดในโลก คือ<b>การเข้าห้องน้ำ</b>
 นั่งนานจน Hibi ล้างจาน ตากผ้า ถูพื้น ทำงานบ้านเสร็จหมด แล้ว Capy ก็เดินออกมาพร้อมถามว่า “ให้ช่วยอะไรดี?”</p>
 <h3 class="pr" style="font-size:13pt;color:#3f8f3a;margin-top:4mm">ตัวละคร</h3>
 <div style="display:flex;gap:3mm;margin-top:1.5mm">
  <div style="flex:1;background:#f3e9dc;border-radius:4mm;padding:2.5mm 3mm;font-size:10pt;line-height:1.45"><b class="pr">Capy</b> (คาปิบาร่า · ผู้ชาย)<br>ชิล ใจดี ทำทุกอย่างไว ยกเว้นเข้าห้องน้ำ · ไอเทม: ผ้าเช็ดตัวสีแดงผูกเป็นผ้าคลุมซูเปอร์แมน</div>
  <div style="flex:1;background:#fdeef1;border-radius:4mm;padding:2.5mm 3mm;font-size:10pt;line-height:1.45"><b class="pr">Hibi</b> (กระต่าย · ผ้าพันคอใบชา)<br>สดใส ขยัน ช่างสังเกต · มุกหลักคือ “หน้าตาย” ตอนท้าย</div>
 </div>
 <h3 class="pr" style="font-size:13pt;color:#3f8f3a;margin-top:4mm">โครงเรื่อง</h3>
 <p style="font-size:10pt;line-height:1.55;margin-top:1mm">① ฉาก 1–4 โชว์ความ “ไว” (ป้าย ⚡ เวลา)<br>② ฉาก 5 หักมุม “ยกเว้นเรื่องเดียว” 🐌<br>③ ฉาก 6–10 เวลาผ่านไป (ป้าย ⏱ 15 นาที → 1 ชั่วโมง)<br>④ ฉาก 11–12 มุกหน้าตาย + จบอบอุ่นด้วยมัทฉะลาเต้</p>
</div>
<div style="position:absolute;left:140mm;right:14mm;top:25mm;display:grid;grid-template-columns:repeat(4,1fr);gap:3mm">{thumbs}</div>
{FT}</div>''')
for i,sc in enumerate(SC,1):
    pages.append(f'<div class="pg">{HD(i+2)}{scene(i,sc)}{FT}</div>')
# production notes
pages.append(f'''<div class="pg">{HD(15)}
<div style="position:absolute;left:14mm;right:14mm;top:25mm;display:grid;grid-template-columns:1fr 1fr;gap:8mm;font-size:10.5pt;line-height:1.55">
<div>
 <h3 class="pr" style="font-size:15pt;color:#243e1b">📝 ใช้ต่อเป็นคลิป Reels / TikTok</h3>
 <p style="margin-top:1.5mm">• ความยาว ~42 วิ · 9:16 · Hook ใน 3 วิแรก (ฉาก 01 Capy พุ่งออกจากห้องน้ำ + ป้าย ⚡ 3 นาที)<br>
 • ภาพทั้งเล่มเป็น 3:4 → ตอนทำคลิปให้ขยายฉากหลังเป็น 9:16 หรือทำวิดีโอ (Seedance) จากภาพนี้ช็อตละ 3–4 วิ<br>
 • ตัวหนังสือบนจอ = บรรทัด “บรรยาย” แบบสั้น + บับเบิลบทพูด · อยู่ใน safe zone (x 70–950, y 190–1440)<br>
 • ป้ายเวลา ⚡/⏱ เด้งมุมจอทุกฉาก เป็นตัวเดินเรื่อง<br>
 • เสียง: ดนตรีแต่งเอง (ไม่ใช้เพลงมีลิขสิทธิ์) + SFX การ์ตูน · ไม่มี dead air · ถ้าใส่เสียงพากย์ ให้เพลงเบากว่าเสียงพูด ~10 dB</p>
 <h3 class="pr" style="font-size:13pt;color:#243e1b;margin-top:4mm">💬 แคปชันตัวอย่าง</h3>
 <div style="background:#fff;border-radius:4mm;padding:3mm 4mm;margin-top:1.5mm;font-size:10pt">บ้านนี้มีซูเปอร์แมน 🦸 อาบน้ำไว กินไว หลับไว…<br>แต่เข้าห้องน้ำทีนึง งานบ้านเสร็จหมดทั้งหลัง 🚽🐌😂<br>
 จบด้วยมัทฉะลาเต้แก้วโปรดของ Hibi 💚<br>บ้านคุณมีซูเปอร์แมนแบบนี้ไหม? แท็กมาเลย 👇<br>#HibiMatcha #HibiAndCapy #ซูเปอร์แมนCapy</div>
</div>
<div>
 <h3 class="pr" style="font-size:13pt;color:#243e1b">🍵 สินค้าในเรื่อง</h3>
 <p style="margin-top:1.5mm">มัทฉะลาเต้ฉากบ้านสะอาด (10) และฉากจบ (12) · ไม่ใส่ราคา/โปรในเรื่อง (ถ้าจะใส่ ให้เช็กราคาล่าสุดก่อน)</p>
 <div style="margin-top:4mm;padding:3mm 4mm;border-radius:4mm;background:#fff3c4"><b class="pr">🟡 ให้เจ้าของร้านยืนยัน</b><br>
 • มุกเข้าห้องน้ำ (ฉาก 10 Capy นั่งบนฝาชักโครกที่ปิดอยู่ แต่งภาพสะอาด ไม่มีอะไรน่าเกลียด) โอเคกับภาพลักษณ์แบรนด์ไหม<br>
 • ทำต่อเป็นคลิป Reel / เป็นอัลบั้มภาพ / หรือทำเป็นหนังสือนิทานแจกในร้าน</div>
 <div style="margin-top:3mm;padding:3mm 4mm;border-radius:4mm;background:#ecf8e6"><b class="pr">📁 ไฟล์</b><br>ภาพ 13 ภาพ <code>frames/s01–s13</code> (Higgsfield อ้างอิงชีตทางการ) · สร้างเล่มด้วย <code>src/build_book.py</code></div>
</div></div>{FT}</div>''')
# back cover / end card
pages.append(f'''<div class="pg" style="background:#f6efe2">
<div style="position:absolute;inset:0;background:url({img(13)}) center 70%/cover"></div>
<div style="position:absolute;left:0;right:0;top:0;height:50%;background:linear-gradient(#f9f3e8 40%,rgba(249,243,232,0))"></div>
<div style="position:absolute;left:0;right:0;top:14mm;text-align:center">
 <h1 style="font-size:28pt;color:#243e1b;line-height:1.3">ซูเปอร์แมนของบ้านเรา…<br>เร็วทุกเรื่อง <span style="color:#c8323a">ยกเว้นเรื่องเดียว</span> 🐌</h1>
 <div class="pr" style="font-size:14pt;color:#5a3d22;margin-top:2mm">แท็กคนที่เข้าห้องน้ำนานที่สุดในบ้าน 👇</div>
 <div style="font-size:10pt;color:#6b6a55;margin-top:2mm">— จบตอน · Hibi &amp; Capy —</div>
</div></div>''')
html=f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{''.join(pages)}</body></html>"
os.makedirs(O,exist_ok=True); hp=f"{O}/_book.html"; open(hp,"w",encoding="utf-8").write(html)
pdf=f"{O}/Capy_Superman_Storyboard.pdf"
subprocess.run(["/opt/pw-browsers/chromium","--headless=new","--no-sandbox","--disable-gpu","--allow-file-access-from-files","--virtual-time-budget=6000",
  "--no-pdf-header-footer",f"--print-to-pdf={pdf}","file://"+hp],check=True,capture_output=True)
os.remove(hp); print(pdf)
