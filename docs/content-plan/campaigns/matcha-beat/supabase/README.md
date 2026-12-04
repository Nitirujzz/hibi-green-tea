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
- PIN 4 หลักกันได้ระดับเกมแคมเปญ ไม่ใช่ระดับบัญชีสำคัญ — ไม่เก็บเบอร์/อีเมล
- ลิงก์ทดสอบบน claude.ai เรียกฐานข้อมูลไม่ได้ (นโยบายความปลอดภัยของหน้า) → ใช้ได้จริงเมื่ออัปขึ้นเว็บร้าน (Hostinger)
