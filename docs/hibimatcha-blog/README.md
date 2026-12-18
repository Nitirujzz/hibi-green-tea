# บทความสำหรับ hibimatcha.com

บทความแรก **ตีมัทฉะให้ฟองละเอียด แบบฉบับญี่ปุ่น** ทำจาก
- เนื้อหา: artifact "คู่มือตีมัทฉะ ฟองละเอียด" (Claude, 17 ธ.ค. 2026) เรียบเรียงใหม่ให้เป็นบทความสำหรับลูกค้า
- ภาพ: 8 ภาพจาก Higgsfield (gpt_image_2_5, 17 ธ.ค. 2026 17:27–17:28 UTC) แปลงเป็น `.webp`

หน้าเว็บใช้ `/assets/site.css` header และ footer เดียวกับหน้า `/matcha-class/`

## ไฟล์ในโฟลเดอร์นี้ (โครงเดียวกับ `public_html`)

```
blog/index.html                          → https://hibimatcha.com/blog/
blog/matcha-whisking-guide/index.html    → https://hibimatcha.com/blog/matcha-whisking-guide/
assets/blog/matcha-whisking/*.webp, og.jpg
sitemap-additions.xml                    ← เอาไปต่อใน sitemap.xml เดิม
```

## วิธีขึ้นเว็บ (Hostinger hPanel)

1. hPanel → Websites → hibimatcha.com → **File Manager** → เปิด `public_html`
2. อัปโหลด `hibimatcha-blog.zip` แล้วคลิกขวา **Extract** ใน `public_html`
   (จะได้โฟลเดอร์ `blog/` และ `assets/blog/` ไม่ทับไฟล์เดิม)
3. เปิด `public_html/sitemap.xml` แล้ววางบล็อก `<url>` จาก `sitemap-additions.xml` ไว้ก่อน `</urlset>`
4. (แนะนำ) เพิ่มลิงก์ `<a href="/blog/">บทความ</a>` ใน `<nav class="nav">` และในส่วน footer `links` ของหน้าเดิม
5. เปิด https://hibimatcha.com/blog/matcha-whisking-guide/ ตรวจหน้า
6. Google Search Console → URL Inspection → วาง URL บทความ → Request indexing

## เพิ่มบทความต่อไป
- คัดลอกโฟลเดอร์ `blog/matcha-whisking-guide/` เป็นชื่อใหม่ แล้วแก้เนื้อหา meta canonical og และ JSON-LD
- ใส่รูปใน `assets/blog/<ชื่อบทความ>/`
- เพิ่มการ์ดใน `blog/index.html` และ `<url>` ใน sitemap
