# 05 · Buffer publishing

## บัญชี
- Organization: **My Organization** `6a6a0f5be23ae9c056a5995a` · Timezone **Asia/Bangkok (+07:00)**
| ช่องทาง | Channel ID |
|---|---|
| Instagram | `6aca72736a5c39ccb67408e5` |
| Facebook | `6accb410778b240e2fe516ac` |
| TikTok | `6aca77bc6a5c39ccb6743911` |

| แท็ก | ID | ใช้เมื่อ |
|---|---|---|
| 🤖 AI Generate | `6accbff711bee99e6c9a0d48` | มีภาพ/วิดีโอจาก AI |
| 📷 ถ่ายจริงในร้าน | `6accbff732da9d8379ea82a9` | มี footage/รูปจริง |
| ให้น้อง Year ทำเด้อ | `6ad73a3c9bd5357216a3872d` | งานที่น้อง Year รับผิดชอบ (ทีมร้านใช้) |

## กฎแต่ละแพลตฟอร์ม
- **Instagram**: `metadata.instagram.type` = `reel` (+ `shouldShareToFeed: true`) หรือ `post` · `isAiGenerated: true` ถ้ามี AI · `firstComment` = คำถามชวนตอบ
- **Facebook**: `metadata.facebook.type` = `reel` / `post` · ไม่มีช่อง AI label
- **TikTok**: `schedulingType: notification` (กดโพสต์เองในแอป → ใส่เพลงได้) · photo mode **ไม่เกิน 10 ภาพ** · `isAiGenerated` ใช้ได้กับวิดีโอ
- Video thumbnail: `metadata.thumbnailOffset` (ms) เลือกเฟรมที่ข้อความ hook ขึ้นครบ
- `dueAt` ต้องมี offset `+07:00` และต้องอยู่ในอนาคต

## การส่งไฟล์ให้ Buffer
- ใช้ลิงก์ **raw.githubusercontent.com ที่ล็อก commit sha** (`.../hibi-green-tea/<sha>/docs/...`) — Buffer รับทั้งรูปและวิดีโอ mp4 (ทดสอบแล้ว 50 MB ผ่าน)
- ⚠️ **ต้องเปิด repo เป็น public** จนกว่าโพสต์ที่ใช้ลิงก์นั้นจะขึ้นครบ
- ❌ `upload.higgsfield.ai` ถูกบล็อกในเครือข่ายนี้ → อัปโหลดไฟล์ผ่าน Higgsfield ไม่ได้
- ❌ jsDelivr จำกัด 20 MB/ไฟล์ → ใช้กับวิดีโอใหญ่ไม่ได้

## ประวัติการตั้งเวลา (ที่ทำในงานนี้)
| วันที่ | เวลา | คอนเทนต์ | ช่องทาง |
|---|---|---|---|
| 17 ต.ค. | 10:30 / 19:30 | MBTI carousel (TikTok 10 ภาพ) | IG + FB / TikTok (แจ้งเตือน) |
| 25 ต.ค. | 19:30 | Coconut Cloud reel (เวอร์ชัน A) | IG + FB + TikTok (แจ้งเตือน) |
| 27 ต.ค. | 10:30 | Hojicha 101 carousel | IG + FB |
| 29 ต.ค. | 10:30 | Halloween “แต่งแบบ Hibi หรือ Capy” | IG + FB |
| 30 ต.ค. | 19:30 | 5 ความผิดพลาดที่ทำให้มัทฉะขม (VO reel 1:24) | IG + FB + TikTok (แจ้งเตือน) |
| 1 พ.ย. | 19:30 | มัทฉะตีมือ 4 ขั้น (reel 21 วิ) | IG + FB + TikTok (แจ้งเตือน) |
| 11 พ.ย. | 19:30 | Capy หัดตีมัทฉะ (Hibi & Capy reel 32 วิ) | IG + FB + TikTok (แจ้งเตือน) |
| 18 พ.ย. | 19:30 | หนาวนี้ Capy แช่ออนเซ็น (Hibi & Capy reel 33 วิ) | IG + FB + TikTok (แจ้งเตือน) |
| 12 พ.ย. | 12:00 / TikTok 18:00 | K01 (Done batch) | IG + FB / TikTok (แจ้งเตือน) |
| 14 พ.ย. | 15:00 / TikTok 19:00 | G14 (Done batch) | IG + FB / TikTok (แจ้งเตือน) |
| 16 พ.ย. | 12:00 / TikTok 18:00 | G13 (Done batch) | IG + FB / TikTok (แจ้งเตือน) |
| 17 พ.ย. | 12:00 / TikTok 17:00 | SQ01 (Done batch) | IG + FB / TikTok (แจ้งเตือน) |
| 20 พ.ย. | 12:00 / TikTok 18:00 | SQ02 (Done batch) | IG + FB / TikTok (แจ้งเตือน) |
| 21 พ.ย. | 15:00 / TikTok 19:00 | SQ03 (Done batch) | IG + FB / TikTok (แจ้งเตือน) |
| 23 พ.ย. | 12:00 / TikTok 18:00 | G12 (Done batch) | IG + FB / TikTok (แจ้งเตือน) |
| 26 พ.ย. | 12:00 / TikTok 18:00 | K09 (Done batch) | IG + FB / TikTok (แจ้งเตือน) |
| 29 พ.ย. | 15:00 / TikTok 19:00 | SQ05 (Done batch) | IG + FB / TikTok (แจ้งเตือน) |
- Done batch พ.ย.: รายละเอียด/Post IDs/งานที่ Hold → `../campaigns/done-batch-nov26/README.md` · TikTok รูปต้อง ≤ 2,073,600 px → ย่อเป็น 1080×1920 (พื้นหลังเบลอ)
| 18 พ.ย. | 20:00 | โปร HIBI ครบ 1 ปี เป่ายิ้งฉุบ (ขยายถึง 22 พ.ย.) · IG 6afd88e4be723dbbcfdb6289 · FB 6afd88e9812f98283313373a · TikTok 6afd88eef4526871ade31264 | IG + FB + TikTok (แจ้งเตือน) |
| 24 พ.ย. | 19:30 | Matcha Lab #1 ปลูกในที่มืด (no-VO) · IG 6b0308eabf5d5a73b69dfff1 · FB 6b0308f1846b0ee907974f3f · TikTok 6b0308f4c72676f5e93bb18e | IG + FB + TikTok (แจ้งเตือน) |
| 27 พ.ย. | 19:30 | Matcha Lab #2 หินโม่ (no-VO) · IG 6b030907bf5d5a73b69e0779 · FB 6b03090ec72676f5e93bb711 · TikTok 6b03091ad864a01105d38bce | IG + FB + TikTok (แจ้งเตือน) |
- 22 พ.ย.: ย้ายคลิป “ช่วงพัก” 5 โพสต์ไปเป็น draft (IG 6aec004c71cbe1a7c3d87353, 6aec007212c344f9814476a3 · FB 6aec004c71cbe1a7c3d87352, 6aec007212c344f9814476a2 · TikTok 6aec007212c344f9814476a4) ตามแผน reset (`../07-reset-plan-dec26.md`)
| 1 ธ.ค. | 08:00 | ตามหา Sourdough Partner (ภาพ E+F, เนย EVOO + Hibi & Capy) · IG 6b0db6b014de4c5c95383d0c · FB 6b0db6b214de4c5c95383d85 · TikTok 6b0db6b714de4c5c95383e3f | IG + FB + TikTok (แจ้งเตือน) |
| 7 ธ.ค. | 19:00 | ซูเปอร์แมน Capy (Hibi & Capy reel 42 วิ, no-VO) · IG 6b14d6d8b4760ec00e3fda05 · FB 6b14d6db6f7991d6c50b5c82 · TikTok 6b14d6dd917a597feb840d62 | IG + FB + TikTok (แจ้งเตือน) |
| 6 ธ.ค. | 18:00 | โปรโมตเกม Hibi Xmas Beat (carousel 3 ภาพ + story พร้อม link sticker) · IG 6b14ec416f7991d6c513b572 · FB 6b14ec4bb4760ec00e48b777 · IG story 6b14ec4e1835e1e9e91997e1 · FB story 6b14eca01c202fc1dc55de06 · TikTok photo 4 ภาพ 6b14ef83b4760ec00e4a0bf3 | IG + FB + TikTok (แจ้งเตือน) |
| 8 ธ.ค. | 13:00 | Staff skit "ของขาด… Contents Overdose" (คลิปจริง 25 วิ, ตัดใหม่ + SFX) · แคปชันสั้นตามเจ้าของ · IG 6b179b447206e7ff6209d423 · FB 6b179c157206e7ff620a1e79 · TikTok 6b179cb6eec48920d0eccc36 | IG + FB + TikTok (แจ้งเตือน) |
- ทีมร้านตั้งเองด้วย (ดูใน Buffer): มัทฉะ vs ชาเขียว 28 ต.ค. · Nutty 30 ต.ค. 11:00 · Yame Saeakari 1 พ.ย. 11:00 · Hojicha Kokoro 2 พ.ย.
- ปฏิทินเดือน ต.ค. ฉบับเต็ม: `../calendar/2026-10-content-calendar.md`

## Ideas board (คอลัมน์งาน)
- คอลัมน์: Year ทำเด้อ `6ad1f4c6e806306083b75ba6` · **AI ทำเด้อ** `6ad72bba1c5e4ed095f1a9ca` · Post `6ad1f4da0f04519838670afa` · วางแผนโพสต์แล้ว `6aec010cca652320a86031d8` · Done `6a8c76f6e81a012e68e8975f`
- `create_idea` **เลือกคอลัมน์ไม่ได้** (Idea ใหม่ไม่มี group) → แจ้งเจ้าของให้ลากเข้าคอลัมน์เอง · แนบได้แค่รูป/เอกสาร (วิดีโอใส่เป็นลิงก์ใน text)
- แท็กที่ใช้: 🤖 AI Generate `6accbff711bee99e6c9a0d48` · ความรู้เรื่องชา `6ad79a175d596c451c9a9730` · Draft รอ Owner `6ad79a0e58d9946a79b849fa` · Hibi–Capy `6ad79a5a86ab4b10200c75c8`
- รูปแบบ Idea ของทีม: ชื่อ “รหัส | สถานะ | ผู้รับผิดชอบ | หัวข้อ” · เนื้อหา: สถานะ → ช่องทาง → ไฟล์ → สคริปต์/ข้อความบนภาพ → Caption Draft → ข้อควรระวัง → ไฟล์ต้นทาง

- (ธ.ค. 2026) Buffer MCP เปลี่ยนให้ assets อ้างด้วย `upload_asset` id แต่ `upload_asset` ตอบ "ต้อง reconnect connector" — **ส่ง `{image:{url, metadata:{altText}}}` (raw.githubusercontent commit-pinned) ใน create_post ยังใช้ได้** · IG carousel = `metadata.instagram.type:"post"` + หลายภาพ · FB = `type:"post"`
