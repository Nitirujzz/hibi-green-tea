# Hibi Green Tea · Christmas Wish Wall

แขกสแกน QR บนจอ วาดรูปและเขียนคำอวยพรบนมือถือ แล้วรูปจะลอยขึ้นจอใหญ่ในร้าน

| หน้า | ใช้ทำอะไร |
|---|---|
| `/` | redirect ไป `/draw` |
| `/draw` | หน้ามือถือที่ QR ชี้มา |
| `/wall` | จอใหญ่ในร้าน |
| `/wall/staff?key=<WALL_ADMIN_KEY>` | หน้าพนักงาน อนุมัติหรือซ่อนรูป |

- รันในเครื่อง: คัดลอก `.env.example` เป็น `.env.local` แล้ว `npm install && npm run dev`
- Deploy: ดู [DEPLOY-VERCEL.md](DEPLOY-VERCEL.md)
- คู่มือเต็ม: [docs/wish-wall.md](docs/wish-wall.md)

## YaanPass

บัตรสะสมแสตมป์ข้ามร้านในย่านผ่าน LINE อยู่ในโปรเจกต์เดียวกัน: `/yaan` (ลูกค้า) `/yaan/shop` (ร้าน) `/yaan/team` (ทีมกลาง) วิธีตั้งค่าดู [docs/yaanpass/README.md](docs/yaanpass/README.md)
