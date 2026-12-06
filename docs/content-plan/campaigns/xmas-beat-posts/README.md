# Hibi Xmas Beat — ภาพโพสต์โปรโมตเกม (game.hibimatcha.com)

| ไฟล์ | ขนาด | ใช้ที่ |
|---|---|---|
| `out/01_cover.png` | 1080×1350 (4:5) | Carousel สไลด์ 1 (IG/FB) — ปก |
| `out/02_how.png` | 1080×1350 | สไลด์ 2 — วิธีเล่น (ภาพจากเกมจริง) |
| `out/03_rewards.png` | 1080×1350 | สไลด์ 3 — รางวัล + CTA |
| `out/story.png` | 1080×1920 (9:16) | IG/FB Story (แปะ link sticker), TikTok Photo |

สร้างใหม่: `python3 src/build.py` (HTML → Playwright screenshot, ฟอนต์ Prompt / IBM Plex Sans Thai)

ที่มาภาพ
- `art/hero45.png`, `art/hero916.png` — Higgsfield gpt_image_2_5 + character ref Hibi/Capy ทางการ
- `art/game_*.png`, `art/result.png` — ภาพจับจากเกมจริง (capture เดียวกับ promo reel)
- `art/pose-*.webp` — จาก character sheet ทางการ

## แคปชัน (ใช้เฉพาะข้อเท็จจริงที่ยืนยันแล้ว)

### Carousel IG / FB
```
🎄 Hibi Xmas Beat มาแล้ว! เกมกดตามจังหวะเพลงคริสต์มาส
ของขวัญตกลงมา กดให้ตรงจังหวะ 🎁🎵

✨ เล่นฟรีบนมือถือ ไม่ต้องโหลดแอป
✨ เพลงใหม่ทุกวัน
🏆 ที่ 1 โหมดยากของวัน รับคูปอง 5% → 10% → 15%
   (โหมดยากชิงอันดับ เข้าด้วย LINE)
🧾 ใช้คูปองที่ร้านเมื่อซื้อครบ 150 บาท/บิล

กล้าท้า Hibi & Capy ไหม? คอมเมนต์ % แม่นยำของคุณมาอวดกันเลย 👇
👉 game.hibimatcha.com (ลิงก์ในไบโอ)

#HibiMatchaCafe #HibiXmasBeat #เกมคริสต์มาส #มัทฉะ #ร้านมัทฉะ
```
First comment (IG): `เล่นเลย 👉 game.hibimatcha.com 🎄`

### Story
ใช้ภาพ `story.png` + **Link sticker** → `https://game.hibimatcha.com` วางบริเวณใต้ข้อความ "แตะลิงก์ด้านล่างได้เลย 👇" (y ≈ 1580–1700)

## ⚠️ รอเจ้าของยืนยันก่อนโพสต์
- เงื่อนไขคูปอง (ใช้ได้ถึงเมื่อไหร่ / ขั้นต่ำ / ใช้สาขาไหน) — ภาพบอกแค่ "รายละเอียดดูได้ในเกม"
- รางวัลใหญ่สิ้นเดือน "ถ้วยชาวัน + แปรงชาเซ็น" — ใช้ตามที่อยู่ในเกม ขอยืนยันว่ายังให้จริง
- ข้อความรางวัลอื่นในเกม (อันดับ 2–10, กล่องสมาชิก) ยังไม่ยืนยัน → ไม่ใส่ในโพสต์
- LIFF_ID ต้องใส่ใน v8 ก่อนอัปโหลด ไม่งั้นปุ่ม LINE / โหมดยากจะใช้ไม่ได้ ซึ่งขัดกับที่โพสต์บอก

## ตั้งเวลาแล้ว — 6 ธ.ค. 18:00 (Buffer)
- IG carousel 6b14ec416f7991d6c513b572 · FB carousel 6b14ec4bb4760ec00e48b777
- IG story (link sticker → game.hibimatcha.com) 6b14ec4e1835e1e9e91997e1 · FB story 6b14eca01c202fc1dc55de06
- รูปใช้ URL pin commit d7c79ce — repo ต้อง public จนกว่าโพสต์จะออก
- TikTok photo 4 ภาพ (9:16, `out/tiktok/`, แจ้งเตือน) 6b14ef83b4760ec00e4a0bf3 — pin commit 44f5d4f
- 6 ธ.ค. 12:42: แก้แคปชัน IG / FB / TikTok ใน Buffer เพิ่ม "ใช้คูปองที่ร้านเมื่อซื้อครบ 150 บาท/บิล" (Story ไม่มีแคปชัน)
