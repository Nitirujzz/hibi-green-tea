# 🎮 Hibi: Matcha City — ฉากแนวเกม Open-world (สั่งเครื่องดื่มที่ร้าน) · 1 ธ.ค. 2026

- `out/open_world_00_cover.jpg`: ปกแนว key art (Hibi ใส่แว่นดำ แจ็กเก็ตหนัง ชูมัทฉะ หน้าเมืองยามพระอาทิตย์ตก) · ชื่อ “MATCHA CITY”
- `out/open_world_01_mission.jpg`: ฉากเกมมุมหลังไหล่
  - Hibi เดินเข้าไปสั่ง · Capy เป็นบาริสต้า
  - UI: กล่องภารกิจ · ราคา ฿89 · ใบชา 3/5 “ระดับความอยากมัทฉะ” · มินิแมป · ซับไตเติล
- **ภาพ:** Higgsfield gpt_image_2_5 + ชีต Hibi/Capy (jobs: scene `ab68e957` · keyart `914318c8`) · UI/ตัวหนังสือวางด้วย `src/build.py`
- **ลิขสิทธิ์:**
  - ได้แรงบันดาลใจจากแนวเกม open-world แต่**ไม่ใช้ชื่อ โลโก้ ฟอนต์ หรือ HUD ของเกมใดจริง** (เช่น GTA ของ Rockstar)
  - UI ทั้งหมดออกแบบใหม่ (ใบชาแทนดาว ฯลฯ)
- **เมนูในภาพ:** Kirei Yuzu Matcha 89.- ตามภาพเมนู 1 ธ.ค. · ⚠️ ถ้าโซดามีค่าเพิ่ม ต้องแก้ราคาบนภาพ

## Caption (ร่าง)
🎮 MATCHA CITY · ภารกิจใหม่!
เป้าหมาย: สั่ง Kirei Yuzu Matcha ฐาน Sayaka · โซดา · หวาน 3g
ระดับความอยากมัทฉะ 🍃🍃🍃▫️▫️ … รีบไปก่อนพระอาทิตย์ตก 🌇
ถ้าเป็นภารกิจของคุณ จะสั่งสูตรไหน? คอมเมนต์มาเลย 👇
#HibiMatchaCafe #MatchaCity #มัทฉะ #KireiYuzu

## Storyboard v2 — "MATCHA CITY: ภารกิจสั่งมัทฉะ" (Reel 28 วิ)
- PDF: `storyboard/matcha_city_storyboard.pdf` (cover + 9 shots) · build: `python3 src/build_storyboard.py`
- Frames: `storyboard/frames/g01–g09.png` (Higgsfield gpt_image_2_5, 9:16, ref = Hibi/Capy sheets) — พร้อมใช้เป็น start_image ของ Seedance
- Look: กราฟิกเกมโอเพนเวิลด์สมจริง + มุกมาดโหดแต่ภารกิจคือสั่งชาเขียว; เมนูพระเอก Kirei Yuzu ฿89
- HUD/ข้อความออกแบบเองทั้งหมด ห้ามใช้ชื่อ/โลโก้/ฟอนต์/คำของเกมจริง

## Characters v2 — Realistic in-game (ทดสอบ)
- `characters-v2/r1_hibi.png` (Hibi: กระต่ายสัดส่วนผู้ใหญ่ แจ็กเก็ตหนัง ผ้าพันคอใบชา แว่นเอวิเอเตอร์) · `r2_capy.png` (Capy: บาริสต้าร่างหนา ผ้ากันเปื้อน sage ส้มบนหัว หน้านิ่ง)
- `r3_counter.png` ฉากสั่งที่เคาน์เตอร์ · `r4_keyart.png` คีย์อาร์ตพิงรถ · `contact_sheet.jpg`
- ยังคง identity: สีขน, ผ้าพันคอใบชา (Hibi), ส้ม + ผ้ากันเปื้อน (Capy) — ไม่ใช้ชื่อ/โลโก้/ฟอนต์ของเกมจริง

## Characters v3 — Human version (ตามคำขอ: Hibi ผู้หญิงเซ็กซี่มั่นใจ / Capy หนุ่มล่ำผิวแทน)
- `characters-v3-human/h1_hibi.png` (ผมยาวชมพูอ่อน กิ๊บหูกระต่าย ผ้าพันคอลายใบชา แจ็กเก็ตหนัง กางเกงหนัง) · `h2_capy.png` (บาริสต้าล่ำ ผิวแทน ผ้ากันเปื้อน sage ส้มในกระเป๋าเสื้อ หน้านิ่ง)
- `h3_counter.png`, `h4_keyart.png`, `contact_sheet.jpg`
- Signature ที่ต้องคงไว้ทุกช็อต: Hibi = ผมชมพู + กิ๊บหูกระต่าย + ผ้าพันคอใบชา; Capy = ผ้ากันเปื้อน sage + ส้มในกระเป๋า + หน้านิ่ง
- ล็อกหน้า: ใช้ h1/h2 เป็น image_references ทุกช็อต (รอบแรกหน้า Capy ใน h3 ยังไม่ตรงกับ h2)
- ใช้เฉพาะซีรีส์ parody นี้ แบรนด์หลักยังใช้มาสคอตตามชีตเดิม; แต่งตัวเซ็กซี่แบบแฟชั่น ไม่โป๊

## Characters v4 — In-engine game model look (ล็อกหน้าจาก h1/h2)
- Higgsfield media: Hibi ref a22c1045-5c2f-47d3-991e-60f9157a682b · Capy ref d8e7edef-1112-4fc9-9f73-810f28ff7b8b (ใช้เป็น image_references ทุกช็อต)
- `characters-v4-ingame/g1_hibi.png`, `g2_capy.png`, `g3_cutscene.png`, `g4_gameplay.png`, `contact_sheet.jpg`
- ไม่ใช้หน้า/ตัวละคร/ชื่อจากเกมจริง (ลิขสิทธิ์ + ห้ามใช้หน้าคนจริง) — ใช้แค่ "ลุคกราฟิกเกมโอเพนเวิลด์" + ตัวละครออริจินัลของร้าน

## Video v1 — `video/matcha_city_reel_28s.mp4` (ใช้ตัวละครชุด storyboard/frames เดิม)
- 9 คลิป Seedance 2.5 (start_image = เฟรม g01–g09, 5 วิ/คลิป) → ตัดแบบ hard cut ใน `video/src/compose.py`
- HUD ออกแบบเอง (`video/src/hud.js` → `video/hud/*.png`): MATCHA CITY, มินิแมป, นาฬิกา 16:47, เกจใบชา, ภารกิจใหม่, ตัวจับเวลา, ไอเท็ม Kirei Yuzu ฿89, ภารกิจสำเร็จ + CTA
- เสียง: เพลง Funky Hibi Matcha (2:08–2:36) ลดเสียงช่วงมุก deadpan 7.6–10.4 วิ + SFX สังเคราะห์ (`video/src/sfx.py`) · −14.2 LUFS, peak −2.5 dBFS
- แก้: คลิป 1 ตัดเริ่ม 1.6 วิ (ให้ดริฟต์อยู่ใน 3 วิแรก) · คลิป 7 ใช้แค่ 0–2.4 วิ (หลัง 2.5 วิมีกระต่ายตัวที่สองโผล่)
