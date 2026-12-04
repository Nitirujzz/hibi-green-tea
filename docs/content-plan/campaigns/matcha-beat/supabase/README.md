# Hibi Xmas Beat — ฐานข้อมูลสมาชิก / อันดับ / สะสม 7 วัน (Supabase)

โปรเจกต์: `marketing-os` (ref abogzlkjdwhxjvzxemvd, ap-southeast-1) — เพิ่มเฉพาะตาราง `xb_*` ไม่แตะตารางเดิม

## เพลงประจำวัน + 3 โหมด
- เพลงเปลี่ยนทุกวันตามวันที่ (เวลาไทย) วน 6 เพลงสาธารณสมบัติ: `jingle` Jingle Bells → `wish` We Wish You → `deck` Deck the Halls → `tree` O Christmas Tree → `joy` Joy to the World → `silent` Silent Night (วอลซ์) · 1, 7, 13, 19, 25, 31 ธ.ค. = Jingle Bells
- ฟังก์ชัน `xb_song_of(date)` ต้องตรงกับ `songOf()` ในเกม · จำนวนโน้ตแต่ละเพลง/โหมดอยู่ใน `xb_song_notes` (ถ้าแก้โน้ตในเกม ต้องอัปเดตตารางนี้)
- โหมด ง่าย / ปกติ / ยาก — ทุกโหมดได้แสตมป์ · **อันดับใช้เฉพาะโหมดยาก**

## ตาราง (RLS เปิด, ไม่มี policy, revoke สิทธิ์ anon → เข้าถึงได้ผ่านฟังก์ชันเท่านั้น)
- `xb_members` ชื่อเล่น + PIN เข้ารหัส bcrypt (ผิด 5 ครั้งล็อก 15 นาที) หรือ `line_user_id`
- `xb_sessions` token อายุ 60 วัน
- `xb_scores` เพลง, โหมด, accuracy, avg_ms, max_combo, day (เวลาไทย)
- `xb_rewards` รหัส HB7-XXXXX เมื่อเล่นครบ 7 วัน (ไม่ต้องติดกัน) ระหว่าง 1–31 ธ.ค. 2026
- `xb_wins` ผู้ชนะรายวัน = อันดับ 1 โหมดยากของเพลงวันนั้น · ชนะครั้งที่ 1 = 5%, ครั้งที่ 2 = 10%, ครั้งที่ 3 ขึ้นไป = 15% · รหัส HBW-XXXXX ใช้ได้ครั้งเดียว
  - ตัดสินอัตโนมัติหลังเที่ยงคืน (คำนวณตอนมีคนเปิดเกม/ดูอันดับครั้งแรกของวันใหม่ — ไม่ต้องตั้ง cron)

## ฟังก์ชันที่เว็บเรียก (anon)
`xb_register(nick,pin)` · `xb_login(nick,pin)` · `xb_me(token)` · `xb_submit(token,song,mode,acc,ms,combo)` · `xb_leaderboard(day)`
- ตรวจคะแนน: ต้องเป็นเพลงของวันนี้ · combo ไม่เกินจำนวนโน้ตของเพลง/โหมด · 0–100% · avg_ms ≤140 · ส่งห่างกัน ≥25 วิ · ไม่เกิน 40 ครั้ง/วัน
- อันดับรายวัน: ดีที่สุดของแต่ละคน เรียง % → ms น้อย → ส่งก่อน · top 20 · ย้อนดูวันก่อน ๆ ได้ พร้อมชื่อผู้ชนะ

## LINE Login (LIFF)
- Edge Function `xb-line-login` (โค้ด: `functions/xb-line-login/index.ts`) รับ ID token จาก LIFF → ให้ LINE ตรวจกับ Channel ID → สร้าง/หาสมาชิกด้วย `line_user_id` → คืน session token
- `xb_line_session(sub,name)` เรียกได้เฉพาะ service role (ฟังก์ชันข้างบน) · ชื่อบนอันดับ = ชื่อที่แสดงใน LINE (ซ้ำจะต่อท้าย _1, _2) · บัญชี LINE ใช้ PIN เข้าไม่ได้
- สมาชิกเดิมแบบ PIN ใช้ต่อได้ตามปกติ

ตั้งค่า (ทำครั้งเดียว):
1. LINE Developers → Provider ของร้าน → Create channel → **LINE Login** (Region: Thailand, App type: Web app)
2. ในแชนเนลนั้น แท็บ LIFF → Add: Size **Full**, Endpoint URL = ลิงก์เกม https (เช่น https://xmas.hibimatcha.com/), Scope **openid + profile**, Add friend option **On (Aggressive)** ถ้าอยากให้คนเพิ่มเพื่อน LINE OA ตอนล็อกอิน (ต้องผูก LINE OA ในแท็บ Basic settings → Linked LINE Official Account)
3. Supabase → Edge Functions → Secrets: `LINE_CHANNEL_ID` = Channel ID (ตัวเลข 10 หลักในแท็บ Basic settings)
4. ใส่ LIFF ID ใน `xmas4/index.html` บรรทัด `const LIFF_ID=''` แล้วอัปไฟล์ใหม่ · เผยแพร่แชนเนลเป็น **Published**
5. แชร์ลิงก์ `https://liff.line.me/<LIFF ID>` ในแชท LINE OA / Rich menu → เปิดในแอป LINE แล้วล็อกอินอัตโนมัติ

## งานพนักงาน (รันใน Supabase SQL editor)
```sql
-- เช็กคูปองผู้ชนะรายวัน (HBW-) ที่ลูกค้าโชว์
select w.code, m.nickname, w.day, w.pct, w.redeemed_at from xb_wins w join xb_members m on m.id=w.member_id where w.code='HBW-XXXXX';
-- ใช้คูปองแล้ว
update xb_wins set redeemed_at=now() where code='HBW-XXXXX' and redeemed_at is null;
-- รายชื่อผู้ชนะทุกวัน
select xb_settle(); select w.day, w.song, m.nickname, w.accuracy, w.avg_ms, w.pct, w.code, w.redeemed_at from xb_wins w join xb_members m on m.id=w.member_id order by w.day;
-- เช็ก/ใช้รางวัลครบ 7 วัน (HB7-)
select m.nickname, r.code, r.earned_at, r.redeemed_at from xb_rewards r join xb_members m on m.id=r.member_id where r.code='HB7-XXXXX';
update xb_rewards set redeemed_at=now() where code='HB7-XXXXX' and redeemed_at is null;
-- อันดับวันใดวันหนึ่ง
select xb_leaderboard('2026-12-04');
```

## ข้อจำกัด
- คะแนนคำนวณบนเครื่องผู้เล่น → คนเก่งโค้ดปลอมได้ ให้ผู้ชนะอันดับ 1–3 มาเล่นยืนยันที่ร้าน
- PIN 4 หลักกันได้ระดับเกมแคมเปญ (LINE Login ปลอดภัยกว่า แนะนำให้ใช้เป็นหลัก) ไม่ใช่ระดับบัญชีสำคัญ — ไม่เก็บเบอร์/อีเมล
- ลิงก์ทดสอบบน claude.ai เรียกฐานข้อมูลไม่ได้ (นโยบายความปลอดภัยของหน้า) → ใช้ได้จริงเมื่ออัปขึ้นเว็บร้าน (Hostinger)
