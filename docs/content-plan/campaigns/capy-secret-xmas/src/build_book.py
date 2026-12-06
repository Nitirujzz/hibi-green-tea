"""Storyboard book: Hibi & Capy · ตอน "Capy มีความลับ" (HTML -> Chromium print-to-PDF, A4 landscape)."""
import os, subprocess
D=os.path.dirname(os.path.abspath(__file__)); F=os.path.abspath(f"{D}/../frames"); O=os.path.abspath(f"{D}/../storyboard")
FONTS="".join(f"@font-face{{font-family:'{fam}';font-weight:{w};src:url('file:///root/.fonts/{f}-{w}-{s}.woff2') format('woff2');}}"
  for fam,f in [("Prompt","Prompt"),("Plex","IBMPlexSansThai")] for w in ([400,500,600,700] if f=="Prompt" else [400,600]) for s in ["thai","latin"])
img=lambda n:f"file://{F}/s{n:02d}.jpg"

# (frame, title, narration, dialogue list [(who, line)], badge, camera, sound, seconds)
SC=[
 (2,"ซ่อนจอ","ช่วงนี้ Capy แปลก ๆ… ทุกครั้งที่ Hibi เดินผ่าน เขารีบคว่ำมือถือแนบอกทันที",
   [("Hibi","ดูอะไรอยู่น้า~?"),("Capy","ปะ… เปล่า! ไม่มีอะไร!")],"🤫 ความลับ #1","Medium · Capy สะดุ้ง เหงื่อกระเด็น","“ฟึ่บ!” + เสียงดนตรีลึกลับสั้น ๆ","0:00–0:03 (HOOK)"),
 (3,"แอบออกแต่เช้า","ตีห้ายังไม่สว่าง… Capy ย่องออกจากบ้านแบบนินจา",
   [("Hibi (ตาข้างเดียว)","…จะไปไหนแต่เช้า?")],"🤫 ความลับ #2","Wide · โทนฟ้ามืด ย่องเท้าทีละก้าว","“ย่อง… ย่อง…” + นาฬิกาติ๊กต็อก","0:03–0:06"),
 (4,"ผงเขียวปริศนา","ตกเย็นกลับมา หน้าตาใสซื่อ… แต่มีผงสีเขียวติดปลายจมูกกับอุ้งมือ",
   [("Hibi","จมูกเลอะอะไรมาน่ะ?"),("Capy","ฝุ่น… ฝุ่นน่ะ 😅")],"🤫 ความลับ #3","Close · ซูมปลายจมูกเขียว","ผิวปากกลบเกลื่อน “ฟิ้ว~”","0:06–0:09"),
 (5,"หรือว่า…?!","Hibi จินตนาการไปไกล… หรือ Capy แอบไปกินมัทฉะกับใครที่อื่น!",
   [("Hibi","ไม่จริงใช่มั้ย?! 😱")],"💭 จินตนาการ","Medium · ฟองความคิดลอยเหนือหัว","ดนตรีดราม่า “ตึ่ง ตึ่ง ตึ๊ง!”","0:09–0:12"),
 (6,"นักสืบ Hibi","ไม่ไหวแล้ว! Hibi ใส่เสื้อโค้ทนักสืบ ส่องแว่นขยาย ตามรอยเท้าผงเขียวไปตามถนนไฟคริสต์มาส",
   [("Hibi","คดีนี้… ต้องคลี่คลาย 🔍")],"🔍 ออกสืบ","Tracking · กล้องตามหลัง Hibi ย่องต่ำ","ดนตรีสายลับแต่งเอง + เสียงเท้าเบา ๆ","0:12–0:16"),
 (7,"แอบส่อง","รอยเท้าพาไปถึงห้องครัว… Hibi แง้มประตูดู Capy ใส่ผ้ากันเปื้อน ตีมัทฉะจนผงฟุ้งไปทั้งครัว",
   [("Capy (บ่นคนเดียว)","ทำไมฟองไม่ขึ้นนน~")],"👀 เจอแล้ว!","POV · มองผ่านช่องประตู หู Hibi อยู่หน้ากล้อง","เสียงแปรงตีถ้วย “ฉึก ฉึก” + ผงฟุ้ง “ปุ้ฟ!”","0:16–0:19"),
 (8,"ครั้งที่ 37","แก้วลาเต้อาร์ตเบี้ยว ๆ วางเรียงเต็มเคาน์เตอร์ ขีดนับบนกระดานยาวเหยียด… แต่ Capy ยังพับแขนเสื้อลองใหม่",
   [("Capy","อีกแก้ว… ต้องได้!")],"☕ ครั้งที่ 37","Wide · แพนตามแถวแก้วเบี้ยว","ถอนหายใจ “เฮ้อ” → ดนตรีฮึดสู้","0:19–0:22"),
 (9,"รู้แล้วล่ะ","Hibi ค่อย ๆ ปิดประตู เดินกลับบ้านเงียบ ๆ แก้มแดง… ความลับนี้ คือของขวัญสำหรับเธอนี่เอง",
   [("Hibi (คิดในใจ)","…ทำเป็นไม่รู้ดีกว่า 💚")],"💚","Medium · ไฟคริสต์มาสโบเก้ หัวใจลอย","เปียโนอบอุ่นเบา ๆ","0:22–0:25"),
 (10,"คืนคริสต์มาส","คืนคริสต์มาสอีฟ Capy ประหม่า ยื่นมัทฉะลาเต้ร้อนผูกโบแดงด้วยสองมือ",
   [("Capy","เมอร์รี่คริสต์มาส… ชงเองนะ ☕"),("Hibi (แกล้งตกใจ)","ว้าว! ไม่รู้มาก่อนเลย~")],"🎄 Christmas Eve","Two-shot · ไฟต้นคริสต์มาสกะพริบ","กระดิ่งคริสต์มาส “กริ๊ง~”","0:25–0:29"),
 (11,"หัวใจ… หรือหน้า Capy?","ลาเต้อาร์ตที่ตั้งใจวาดเป็นหัวใจ… ออกมาหน้าตาเหมือน Capy เป๊ะ",
   [("Capy","มัน… มันคือหัวใจนะ!"),("Hibi","ฮ่า ๆ ๆ น่ารักกว่าหัวใจอีก 😂")],"😂","Close-up แก้ว → ตัดไป Hibi หัวเราะ","เงียบ 0.3 วิ → เสียงหัวเราะ + “ป๊อป!”","0:29–0:33"),
 (12,"ของขวัญจาก Hibi","Hibi ยื่นกล่องของขวัญกลับ… เป็นแปรงไม้ไผ่ตีมัทฉะอันใหม่ เพราะอันเก่าของ Capy ขนแตกหมดแล้ว",
   [("Hibi (ขยิบตา)","รู้ตั้งนานแล้วล่ะ 😉 อันเก่าพังหมดแล้วนี่"),("Capy","Hibi~ 🥹")],"🎁 รู้ทัน","Medium · แปรงเก่าข้างแปรงใหม่ → หน้า Capy น้ำตาซึม","เสียงแกะกล่อง + ประกาย “วิ้ง”","0:33–0:37"),
 (13,"ตอนจบ","สองคนนั่งห่มผ้าห่มริมหน้าต่าง จิบมัทฉะอุ่น ๆ ด้วยกัน ของขวัญที่ดีที่สุดคือความตั้งใจ",
   [("Capy","ปีหน้าจะวาดหัวใจให้ได้!"),("Hibi","แบบหน้า Capy ก็ดีแล้ว 💚")],"💚 End card","ภาพนิ่ง · ตัวหนังสือขึ้นทีละบรรทัด","เพลงอบอุ่นจบ","0:37–0:42"),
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
HD=lambda p:(f'<div class="hd"><h2>Hibi &amp; Capy <span>·</span> ตอน “Capy มีความลับ”</h2><div class="m">Storyboard · หน้า {p}</div></div>')
FT='<div class="ft"><span>Hibi Matcha Cafe · Hibi &amp; Capy Story · Storyboard v1 · 6 ธ.ค. 2026</span><span>ภาพประกอบ: Higgsfield (อ้างอิงชีตตัวละครทางการ)</span></div>'

pages=[]
# cover
pages.append(f'''<div class="pg" style="background:#f6efe2">
<div style="position:absolute;inset:0;background:url({img(1)}) center 62%/cover"></div>
<div style="position:absolute;left:0;right:0;top:0;height:55%;background:linear-gradient(#f9f3e8 35%,rgba(249,243,232,0))"></div>
<div style="position:absolute;left:0;right:0;top:12mm;text-align:center">
 <div class="pr" style="font-size:13pt;letter-spacing:2px;color:#3f8f3a;font-weight:600">HIBI &amp; CAPY STORY</div>
 <h1 style="font-size:46pt;color:#243e1b;line-height:1.15;margin-top:2mm">Capy <span style="color:#c8323a">มีความลับ</span> 🤫</h1>
 <div class="pr" style="font-size:16pt;color:#5a3d22;margin-top:1mm">ภารกิจลับก่อนคริสต์มาส 🎄</div>
</div>
<div style="position:absolute;right:10mm;bottom:8mm;background:rgba(255,252,244,.92);border-radius:4mm;padding:2mm 5mm;font-size:10pt;color:#6b6a55">Storyboard ฉบับเล่ม · 12 ฉาก</div></div>''')
# overview
thumbs="".join(f'<div style="text-align:center"><div style="aspect-ratio:3/4;border-radius:3mm;background:url({img(s[0])}) center/cover;position:relative">'
               f'<div style="position:absolute;left:1.5mm;top:1.5mm;background:#a8d48a;font-family:Prompt;font-weight:700;font-size:9pt;padding:0 2mm;border-radius:2mm">{i:02d}</div></div>'
               f'<div class="pr" style="font-size:8.5pt;font-weight:600;color:#243e1b;margin-top:1mm;line-height:1.2">{s[1]}</div></div>' for i,s in enumerate(SC,1))
pages.append(f'''<div class="pg">{HD(2)}
<div style="position:absolute;left:14mm;top:25mm;width:118mm">
 <h3 class="pr" style="font-size:16pt;color:#3f8f3a">เรื่องย่อ</h3>
 <p style="font-size:11pt;line-height:1.6;margin-top:1.5mm">ก่อนคริสต์มาส Capy ทำตัว<b>มีพิรุธ</b> ซ่อนจอมือถือ แอบออกจากบ้านแต่เช้า กลับมามีผงเขียวติดจมูก
 Hibi เลยแปลงร่างเป็น<b>นักสืบ</b> ตามรอยเท้าผงเขียวไปจนเจอว่า Capy แอบ<b>ฝึกชงมัทฉะลาเต้</b>เป็นของขวัญให้เธอ
 คืนคริสต์มาส ลาเต้อาร์ตหัวใจออกมาเป็นหน้า Capy 😂 แต่ Hibi ก็รู้ทันตั้งแต่แรก และเตรียมแปรงไม้ไผ่อันใหม่ไว้ให้เขาเหมือนกัน</p>
 <h3 class="pr" style="font-size:13pt;color:#3f8f3a;margin-top:4mm">ตัวละคร</h3>
 <div style="display:flex;gap:3mm;margin-top:1.5mm">
  <div style="flex:1;background:#f3e9dc;border-radius:4mm;padding:2.5mm 3mm;font-size:10pt;line-height:1.45"><b class="pr">Capy</b> (คาปิบาร่า · ผู้ชาย)<br>ใจดี ตั้งใจ แต่โกหกไม่เก่ง · ไอเทม: ผ้ากันเปื้อนสีเซจ แปรงไม้ไผ่อันเก่า</div>
  <div style="flex:1;background:#fdeef1;border-radius:4mm;padding:2.5mm 3mm;font-size:10pt;line-height:1.45"><b class="pr">Hibi</b> (กระต่าย · ผ้าพันคอใบชา)<br>ช่างสังเกต จินตนาการเก่ง · ไอเทม: โค้ทนักสืบ แว่นขยาย</div>
 </div>
 <h3 class="pr" style="font-size:13pt;color:#3f8f3a;margin-top:4mm">โครงเรื่อง</h3>
 <p style="font-size:10pt;line-height:1.55;margin-top:1mm">① ฉาก 1–3 พิรุธ 3 อย่าง (ป้าย 🤫 ความลับ #1–3)<br>② ฉาก 4–7 Hibi คิดไปไกล → ออกสืบ → เจอความจริง<br>③ ฉาก 8 ซึ้ง: รู้ว่าเป็นของขวัญ แต่ทำเป็นไม่รู้<br>④ ฉาก 9–12 คืนคริสต์มาส มุกลาเต้อาร์ต + หักมุม Hibi รู้ทัน + จบอบอุ่น</p>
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
 <p style="margin-top:1.5mm">• ความยาว ~42 วิ · 9:16 · Hook ใน 3 วิแรก (ฉาก 01 Capy ซ่อนจอ + ป้าย “🤫 ความลับ #1”)<br>
 • ภาพทั้งเล่มเป็น 3:4 → ตอนทำคลิปขยายเป็น 9:16 แล้วทำวิดีโอ (Seedance) ช็อตละ 3–4 วิ<br>
 • ข้อความบนจอ = บรรยายสั้น + บับเบิลบทพูด · อยู่ใน safe zone (x 70–950, y 190–1440)<br>
 • ป้ายมุมจอเป็นตัวเดินเรื่อง: 🤫 ความลับ #1–3 → 🔍 → ☕ ครั้งที่ 37 → 🎄<br>
 • เสียง: ดนตรีแต่งเอง (โหมดสายลับ → อบอุ่นคริสต์มาส) + SFX · ไม่มี dead air · ไม่ใช้เพลงคริสต์มาสที่มีลิขสิทธิ์</p>
 <h3 class="pr" style="font-size:13pt;color:#243e1b;margin-top:4mm">💬 แคปชันตัวอย่าง</h3>
 <div style="background:#fff;border-radius:4mm;padding:3mm 4mm;margin-top:1.5mm;font-size:10pt">ช่วงนี้แฟนมีพิรุธ 🤫 ซ่อนจอ แอบออกแต่เช้า จมูกเขียวกลับบ้าน…<br>สืบไปสืบมา เจอว่าแอบฝึกชงมัทฉะลาเต้ให้เรา 🥹☕<br>
 (หัวใจออกมาเป็นหน้า Capy ก็ไม่เป็นไรนะ 😂)<br>ใครเคยแอบเตรียมเซอร์ไพรส์ให้แฟนบ้าง เล่าให้ฟังหน่อย 👇<br>#HibiMatcha #HibiAndCapy #CapyมีความลับXmas</div>
</div>
<div>
 <h3 class="pr" style="font-size:13pt;color:#243e1b">🍵 สินค้าในเรื่อง</h3>
 <p style="margin-top:1.5mm">มัทฉะลาเต้ร้อน (ฉาก 09–10) · แปรงไม้ไผ่ตีมัทฉะ (ฉาก 06, 11) · เป็นการชงเองที่บ้าน ไม่ได้อ้างถึงเมนู ราคา หรือโปรของร้าน</p>
 <div style="margin-top:4mm;padding:3mm 4mm;border-radius:4mm;background:#fff3c4"><b class="pr">🟡 ให้เจ้าของร้านยืนยัน</b><br>
 • มุก “หรือแอบไปกินมัทฉะร้านอื่น?!” (ฉาก 04 ร้านในฝันไม่มีชื่อ/โลโก้) โอเคไหม<br>
 • อยากผูกกับแคมเปญ Xmas Beat ไหม (เช่น แคปชันชวนเล่นเกม) — ถ้าผูก ห้ามใส่เงื่อนไขรางวัลที่ยังไม่ยืนยัน<br>
 • ทำต่อเป็นคลิป Reel (~42 วิ) เหมือนตอนซูเปอร์แมน Capy</div>
 <div style="margin-top:3mm;padding:3mm 4mm;border-radius:4mm;background:#ecf8e6"><b class="pr">📁 ไฟล์</b><br>ภาพ 13 ภาพ <code>frames/s01–s13</code> (Higgsfield อ้างอิงชีตทางการ) · สร้างเล่มด้วย <code>src/build_book.py</code></div>
</div>
</div></div>{FT}</div>''')
# back cover / end card
pages.append(f'''<div class="pg" style="background:#f6efe2">
<div style="position:absolute;right:0;top:0;bottom:0;width:158mm;background:url({img(13)}) center/cover"></div>
<div style="position:absolute;right:108mm;top:0;bottom:0;width:50mm;background:linear-gradient(90deg,#f6efe2,rgba(246,239,226,0))"></div>
<div style="position:absolute;left:10mm;width:135mm;top:62mm;text-align:center">
 <h1 style="font-size:28pt;color:#243e1b;line-height:1.3">ของขวัญที่ดีที่สุด…<br>คือ<span style="color:#c8323a">ความตั้งใจ</span> 💚</h1>
 <div class="pr" style="font-size:14pt;color:#5a3d22;margin-top:2mm">แท็กคนที่อยากชงมัทฉะให้ในคริสต์มาสนี้ 👇</div>
 <div style="font-size:10pt;color:#6b6a55;margin-top:2mm">— จบตอน · Hibi &amp; Capy —</div>
</div></div>''')
html=f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{''.join(pages)}</body></html>"
os.makedirs(O,exist_ok=True); hp=f"{O}/_book.html"; open(hp,"w",encoding="utf-8").write(html)
pdf=f"{O}/Capy_Secret_Xmas_Storyboard.pdf"
subprocess.run(["/opt/pw-browsers/chromium","--headless=new","--no-sandbox","--disable-gpu","--allow-file-access-from-files","--virtual-time-budget=6000",
  "--no-pdf-header-footer",f"--print-to-pdf={pdf}","file://"+hp],check=True,capture_output=True)
os.remove(hp); print(pdf)
