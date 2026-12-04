# Hibi Xmas Beat — ฐานข้อมูลสมาชิก / อันดับ / สะสม 7 วัน (Supabase)

โปรเจกต์: `marketing-os` (ref abogzlkjdwhxjvzxemvd, ap-southeast-1) — เพิ่มเฉพาะตาราง `xb_*` ไม่แตะตารางเดิม

## ตาราง (RLS เปิด, ไม่มี policy, revoke สิทธิ์ anon → เข้าถึงได้ผ่านฟังก์ชันเท่านั้น)
- `xb_members` ชื่อเล่น (unique ไม่สนตัวพิมพ์) + PIN 4 หลักเข้ารหัส bcrypt · ผิด 5 ครั้งล็อก 15 นาที
- `xb_sessions` token อายุ 60 วัน
- `xb_scores` เพลง, accuracy, avg_ms, max_combo, day (เวลาไทย)
- `xb_rewards` รหัส HB7-XXXXX เมื่อเล่นครบ 7 วัน (ไม่ต้องติดกัน) ระหว่าง 1–31 ธ.ค. 2026

## ฟังก์ชันที่เว็บเรียก (anon)
`xb_register(nick,pin)` · `xb_login(nick,pin)` · `xb_me(token)` · `xb_submit(token,song,acc,ms,combo)` · `xb_leaderboard(song,today)`
- ตรวจคะแนน: เพลงเดียว `jinglehard` (204 โน้ต), 0–100%, avg_ms ≤120, combo ≤204 · ส่งห่างกัน ≥60 วิ · ไม่เกิน 40 ครั้ง/วัน
- อันดับ: ดีที่สุดของแต่ละคน เรียง % → ms น้อย → ส่งก่อน · top 20 · ทั้งเดือน / วันนี้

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
-- เช็กรหัสรางวัลที่ลูกค้าโชว์
select m.nickname, r.code, r.earned_at, r.redeemed_at from xb_rewards r join xb_members m on m.id=r.member_id where r.code='HB7-XXXXX';
-- มอบรางวัลแล้ว
update xb_rewards set redeemed_at=now() where code='HB7-XXXXX' and redeemed_at is null;
-- ผู้ชนะ (Jingle Bells โหมดยาก)
select * from json_array_elements(xb_leaderboard('jinglehard'));
```

## ข้อจำกัด
- คะแนนคำนวณบนเครื่องผู้เล่น → คนเก่งโค้ดปลอมได้ ให้ผู้ชนะอันดับ 1–3 มาเล่นยืนยันที่ร้าน
- PIN 4 หลักกันได้ระดับเกมแคมเปญ (LINE Login ปลอดภัยกว่า แนะนำให้ใช้เป็นหลัก) ไม่ใช่ระดับบัญชีสำคัญ — ไม่เก็บเบอร์/อีเมล
- ลิงก์ทดสอบบน claude.ai เรียกฐานข้อมูลไม่ได้ (นโยบายความปลอดภัยของหน้า) → ใช้ได้จริงเมื่ออัปขึ้นเว็บร้าน (Hostinger)
