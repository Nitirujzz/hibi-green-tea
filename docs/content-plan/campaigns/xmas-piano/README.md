# 🎄🎹 Hibi & Capy Christmas Piano (มินิเกม) · 30 พ.ย. 2026

- **หน้าเกม:** `/xmas` (`app/xmas/page.tsx` · `songs.ts` · `xmas.css`) · ใช้ภาพตัวละครชุดเดิมจาก `/public/game/`
- **ที่มาของไอเดีย:** รูปแบบ “โน้ตตกลงบนคีย์บอร์ด” จากคลิปอ้างอิง YouTube Shorts 0IH57a1cI4Y
  - เพลงในคลิปนั้น (Hero – Mili) มีลิขสิทธิ์ → **ไม่ใช้**
  - ใช้เพลงคริสต์มาสพื้นบ้าน (Public Domain) แทน: Jingle Bells · We Wish You a Merry Christmas · Deck the Halls
  - ทำนองเรียบเรียงเอง ให้อยู่บนคีย์ขาว 9 ตัว (ซอล–ลา)

## วิธีเล่น
- กดคีย์ตอนโน้ตตกถึงเส้นสีทอง
- **คะแนน:**
  - PERFECT (±0.09 วิ) = 100 · GOOD (±0.17 วิ) = 60
  - โบนัสคอมโบสูงสุด +150/โน้ต
- **ปฏิกิริยาตัวละคร:** PERFECT → Hibi ดีใจ · MISS → Capy เซ็ง
- **ผลลัพธ์ 0–3 ดาว:** Capy ยังซ้อมอยู่ → Capy ปรบมือให้ → Hibi ชมเลย → Matcha Maestro
- เก็บสถิติสูงสุดในเครื่อง · ปุ่ม “ท้าเพื่อน”
- **โหมดโชว์:** เล่นอัตโนมัติ ใช้ดูโน้ตก่อนเล่น หรืออัดหน้าจอทำคลิปแบบคลิปอ้างอิง
- **คอมพิวเตอร์:** ใช้คีย์ A S D F G H J K L
- **เสียง:** สังเคราะห์ในเบราว์เซอร์ (เปียโน + กระดิ่งเลื่อน) ไม่ต้องใช้ไฟล์เพลง

## ทดสอบแล้ว
- Playwright (มือถือ 400×820): เมนู · นับถอยหลัง · โหมดโชว์ได้ PERFECT 51/51 · กดเองแล้วตัดสินถูก · ไม่มี error
- `next build` ผ่าน · ภาพหน้าจอ: `screens.jpg`

## ทำต่อได้
- ของรางวัลที่ร้าน (เช่น 3 ดาวแลกท็อปปิ้ง) → ให้เจ้าของร้านกำหนดก่อน
- เพิ่มเพลง · คลิปสั้นจากโหมดโชว์พร้อมเสียงลง TikTok/Reels

## เว็บแยกบน Subdomain (30 พ.ย.): เพราะ Netlify เครดิตหมด
- **ปัญหา:** Netlify ข้ามทุก deploy หลัง 18 พ.ย. (“Skipped due to account credit usage exceeded”) หน้า /xmas จึงไม่ขึ้น
- **ทางแก้:** ทำเป็นเว็บ static ล้วน → `hibi-xmas-piano-site.zip` (1.8 MB) อัปโหลดขึ้น Hostinger เป็น subdomain เช่น `game.hibimatcha.com`
- **วิธีสร้าง zip ใหม่:**
  1. สร้างโปรเจกต์ชั่วคราว: `app/page.tsx` = `app/xmas/page.tsx`
  2. ใส่ `songs.ts`, `xmas.css`, `game/game.css`
  3. ใช้ layout + `next.config.ts` จาก `static-build/` (`output: 'export'`)
  4. คัดลอก `public/game/*.webp`, `og.jpg`, `fonts/`
  5. รัน `next build` → zip โฟลเดอร์ `out/`
- **ทดสอบแล้ว:** เปิดด้วยเว็บเซิร์ฟเวอร์ธรรมดา เล่นโหมดโชว์ได้ PERFECT 51/51 ไม่มี error
