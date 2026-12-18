# บทความสำหรับ hibimatcha.com (5 บทความ ลงครั้งเดียว)

## บทความและที่มา

| # | URL | เนื้อหาจาก | ภาพ |
|---|---|---|---|
| 1 | `/blog/matcha-whisking-guide/` | Claude artifact "คู่มือตีมัทฉะ ฟองละเอียด" | Higgsfield 8 ภาพ (17 ธ.ค.) |
| 2 | `/blog/bitter-matcha-mistakes/` | Claude Doc สคริป "5 ความผิดพลาดที่ทำให้มัทฉะขม" | ภาพชุด 1 + Higgsfield ใหม่ 3 ภาพ |
| 3 | `/blog/okumidori-guide/` | Drive: Hibi-Okumidori-Guide-A5.pdf | Higgsfield ใหม่ 4 ภาพ (18 ธ.ค.) |
| 4 | `/blog/first-flush-matcha/` | Drive: First Flush Matcha Masterclass.pdf (เฉพาะส่วนที่ลงสาธารณะได้) | Higgsfield ใหม่ 3 ภาพ |
| 5 | `/blog/matcha-history-chado/` | Drive: Hibi_Matcha_Class_Handbook_Shu.pdf (ตัดมาบทที่ 1–3 บางส่วน) | Higgsfield ใหม่ 3 ภาพ |

กติกาเนื้อหาที่ใช้: ไม่อ้างสรรพคุณสุขภาพ ไม่ใส่ตัวเลขผลวิจัยหรือราคาที่ยังรอยืนยัน ไม่ลงคู่มือคลาสทั้งเล่ม

## ในไฟล์ `hibimatcha-blog.zip` (โครงเดียวกับ `public_html`)

```
blog/                       ไฟล์ใหม่ทั้งหมด: หน้ารวม + 5 บทความ
assets/blog/                ไฟล์ใหม่ทั้งหมด: รูป .webp, og.jpg, card.webp
index.html                  ⚠ ทับของเดิม: หน้าแรก เพิ่มลิงก์ "บทความ" ในเมนู เมนูมือถือ และ footer
ladprao-107/ nakniwat-48/ saphan-khwai/ nawamin-111/ samyan/
matcha-powder/ matcha-class/   ⚠ ทับของเดิม: เพิ่มลิงก์ "บทความ" ในเมนูบนและ footer
sitemap.xml                 ⚠ ทับของเดิม: 9 URL เดิม + 6 URL ใหม่
```

หน้าเดิมทั้ง 8 หน้าดาวน์โหลดจากเว็บจริงเมื่อ 18 ธ.ค. 2026 แก้แค่เพิ่มลิงก์ ส่วนอื่นเหมือนเดิมทุกตัวอักษร
ต้นฉบับที่แก้แล้วเก็บไว้ใน `site-updates/` ของโฟลเดอร์นี้

## ขั้นตอนลงเว็บ (ครั้งเดียว ~10 นาที)

1. **สำรองก่อน**: hPanel → Websites → hibimatcha.com → **File Manager** → `public_html`
   เลือก `index.html`, `sitemap.xml` และโฟลเดอร์สาขา/ผงมัทฉะ/คลาส ทั้ง 7 โฟลเดอร์ → คลิกขวา **Compress** → ได้ไฟล์ zip สำรอง
   (หรือใช้ hPanel → Backups)
2. ถ้าแก้หน้าเว็บหลังวันที่ 18 ธ.ค. 2026 ให้บอกก่อน จะได้ดึงหน้าล่าสุดมาแก้ใหม่ ไม่งั้นการแก้นั้นจะหาย
3. อัปโหลด `hibimatcha-blog.zip` ลง `public_html` → คลิกขวา **Extract** → ตอบ **Overwrite / แทนที่**
4. ลบ `hibimatcha-blog.zip` ออกจาก `public_html`
5. ตรวจ: เปิด https://hibimatcha.com/blog/ คลิกทั้ง 5 บทความ และดูว่าหน้าแรกมีเมนู "บทความ"
   ถ้าเห็นหน้าเก่า กด Ctrl+F5 หรือ hPanel → **Clear cache** (CDN)
6. Google Search Console → Sitemaps → ส่ง `sitemap.xml` ใหม่ แล้ว URL Inspection → Request indexing ให้ `/blog/` และ 5 บทความ
7. ถ้ามีปัญหา: Extract zip สำรองจากข้อ 1 ทับกลับ

## เพิ่มบทความต่อไป
- คัดลอกโฟลเดอร์บทความเดิมเป็นชื่อใหม่ แก้เนื้อหา title meta canonical og และ JSON-LD
- ใส่รูปใน `assets/blog/<ชื่อ>/` (hero.webp, og.jpg 1200×630, card.webp)
- เพิ่มการ์ดบนสุดใน `blog/index.html` และ `<url>` ใน `sitemap.xml`
