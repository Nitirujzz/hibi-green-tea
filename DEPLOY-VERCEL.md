# Hibi Wish Wall: deploy ขึ้น Vercel

ไฟล์นี้ใช้ส่งต่อให้คนหรือ AI agent ที่จะ deploy โปรเจกต์นี้บน Vercel อ่านจบแล้วทำตามได้เลย

## ภาพรวม

แขกสแกน QR บนจอ วาดรูปและพิมพ์คำอวยพรบนมือถือ แล้วรูปจะลอยขึ้นจอใหญ่ในร้าน
หรือเลือก **"ลูกบอลหน้าฉัน"** ถ่ายเซลฟี่ด้วยกล้องหน้า ใส่ในลูกบอลคริสต์มาส แล้ววาดทับได้ ต้องกดยินยอม PDPA ก่อนส่ง และพนักงานต้องอนุมัติก่อนขึ้นจอ

| หน้า | ใช้ทำอะไร |
|---|---|
| `/wall` | จอใหญ่ในร้าน (แนวตั้ง) เปิดเต็มจอทิ้งไว้ |
| `/draw` | หน้ามือถือที่ QR ชี้มา ใช้วาด พิมพ์คำอวยพร และส่ง |
| `/wall/staff?key=<WALL_ADMIN_KEY>` | หน้าพนักงาน ใช้อนุมัติหรือซ่อนรูป |
| `/api/wall`, `/api/wall/[id]`, `/api/wall/staff` | API ฝั่งเซิร์ฟเวอร์ |
| `/api/wall/cleanup` | ลบภาพหน้าคนที่เก็บเกินกำหนด Vercel Cron เรียกทุกคืนตอน 02:17 เวลาไทย (ตั้งใน `vercel.json`) |

- **Stack:** Next.js 16 (App Router) และ Supabase (Postgres กับ Storage) เรียกผ่าน REST ไม่มี SDK เพิ่ม
- **Repo:** `nitirujzz/hibi-green-tea` branch `master`
- **Supabase:** project `marketing-os` (ref `abogzlkjdwhxjvzxemvd`, region `ap-southeast-1`)
- **Vercel:** `vercel.json` ตั้ง region ของ function เป็น `sin1` (สิงคโปร์) ให้อยู่ใกล้ฐานข้อมูล

## ขั้นตอน

### 1. สร้างโปรเจกต์บน Vercel

1. ไปที่ https://vercel.com/new แล้ว Import Git Repository `nitirujzz/hibi-green-tea`
2. Framework จะขึ้นเป็น **Next.js** ให้เอง ส่วน build, install และ output ใช้ค่าเริ่มต้นทั้งหมด
3. ตั้งชื่อโปรเจกต์ตามสะดวก เช่น `hibi-wish-wall`
4. ยังไม่ต้องกด Deploy ใส่ Environment Variables ในข้อ 2 ก่อน

### 2. Environment Variables

ใส่ใน Vercel → Settings → Environment Variables (ติ๊ก Production และ Preview) ค่าทั้งหมดดูได้ใน `.env.example`

| ชื่อ | จำเป็น | ค่า |
|---|---|---|
| `SUPABASE_URL` | ✅ | `https://abogzlkjdwhxjvzxemvd.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Supabase → Project Settings → API Keys → `service_role` หรือ secret key ตั้งเป็นแบบ **Sensitive** |
| `WALL_ADMIN_KEY` | ✅ | ข้อความสุ่มยาว ๆ ใช้เป็นรหัสเข้าหน้าพนักงาน |
| `WALL_MODERATION` | | `delay` (ค่าเริ่มต้น: ขึ้นจอเองหลังรอ) หรือ `approve` (ต้องให้พนักงานอนุมัติ) |
| `WALL_HOLD_SECONDS` | | วินาทีที่รอก่อนขึ้นจอในโหมด delay ค่าเริ่มต้น Hibi `0` (ขึ้นจอทันที) แบรนด์อื่น `10` |
| `WALL_COOLDOWN_SECONDS` | | `10` มือถือเครื่องเดียวกันส่งได้ทุกกี่วินาที |
| `WALL_IP_LIMIT_PER_MIN` | | `20` จำนวนครั้งต่อ IP ต่อนาที |
| `WALL_PHOTO_MODERATION` | | `approve` (ภาพหน้าคนต้องรอพนักงานอนุมัติ) หรือ `delay` (ขึ้นจอเองเหมือนรูปวาด) ค่าเริ่มต้น Hibi `delay` |
| `WALL_PHOTO_RETENTION_DAYS` | | `30` วันที่เก็บภาพหน้าคนก่อนลบอัตโนมัติ ถ้าเปลี่ยน ให้แก้ `SELFIE_RETENTION_DAYS` ใน `src/lib/wall/shapes.ts` ด้วย ข้อความยินยอมจะได้ตรงกัน |
| `CRON_SECRET` | แนะนำ | ข้อความสุ่มยาว ๆ Vercel Cron ส่งค่านี้มาเรียก `/api/wall/cleanup` ถ้าไม่ตั้ง ภาพจะถูกลบตอนที่มีคนเปิดหน้าพนักงานแทน (ไม่เกินชั่วโมงละครั้ง) |
| `NEXT_PUBLIC_WALL_DRAW_URL` | | ลิงก์ที่ QR ชี้ไป ถ้าไม่ใส่จะใช้ `<โดเมนปัจจุบัน>/draw` |
| `NEXT_PUBLIC_WALL_REWARD` | | ข้อความของรางวัลที่ขึ้นหลังส่งรูป |
| `NEXT_PUBLIC_WALL_HASHTAG` | | แฮชแท็กบนภาพ IG Story ค่าเริ่มต้น `#HibiWishWall` |

> ⚠️ ห้ามตั้ง service role key เป็นชื่อที่ขึ้นต้นด้วย `NEXT_PUBLIC_` เพราะจะหลุดไปฝั่งเบราว์เซอร์
> ถ้าไม่ใส่ `SUPABASE_URL` หรือ `SUPABASE_SERVICE_ROLE_KEY` แอปจะเก็บข้อมูลไว้ในหน่วยความจำแทน บน Vercel โหมดนี้ใช้ไม่ได้: รูปหายและไม่ขึ้นจอ

### 3. Deploy

กด **Deploy** จากนั้นทุกครั้งที่ push เข้า `master` Vercel จะ deploy ใหม่ให้เอง

ถ้าเพิ่มหรือเปลี่ยนค่า `NEXT_PUBLIC_*` ทีหลัง ต้องกด Redeploy เพราะค่ากลุ่มนี้ถูกฝังตอน build

### 4. Supabase

**สร้างไว้แล้ว ไม่ต้องทำอะไร** (เช็กเมื่อ 8 ธ.ค. 2026)

- **ตาราง:** `public.hibi_wall_drawings` เปิด RLS และไม่มี policy คนนอกจึงเข้าถึงตรงไม่ได้ ต้องผ่าน API ของแอปที่ใช้ service role เท่านั้น
- **Index:** มีครบตามที่ระบุใน SQL ข้างล่าง
- **คอลัมน์สำหรับเซลฟี่:** `has_photo`, `consent_at` และ `consent_version` เก็บว่าแขกยินยอมเมื่อไหร่ และยอมรับข้อความยินยอมฉบับไหน
- **Storage bucket:** `hibi-wall` เป็น public รับ `image/png` และ `image/webp` ไม่เกิน 400KB

ถ้าต้องตั้ง Supabase project ใหม่ ให้รัน SQL นี้ใน SQL Editor:

```sql
create table if not exists public.hibi_wall_drawings (
  id uuid primary key default gen_random_uuid(),
  shape text not null,
  color text not null,
  name text,
  message text,
  image_path text not null,
  status text not null default 'approved' check (status in ('pending','approved','hidden')),
  visible_at timestamptz,
  reviewed_at timestamptz,
  device_id text,
  ip_hash text,
  created_at timestamptz not null default now(),
  has_photo boolean not null default false,
  consent_at timestamptz,
  consent_version text
);
create index if not exists hibi_wall_visible_idx on public.hibi_wall_drawings (status, visible_at desc);
create index if not exists hibi_wall_created_idx on public.hibi_wall_drawings (created_at desc);
create index if not exists hibi_wall_device_idx  on public.hibi_wall_drawings (device_id, created_at desc);
create index if not exists hibi_wall_ip_idx      on public.hibi_wall_drawings (ip_hash, created_at desc);
create index if not exists hibi_wall_reviewed_idx on public.hibi_wall_drawings (reviewed_at desc) where status = 'hidden';
create index if not exists hibi_wall_photo_idx on public.hibi_wall_drawings (created_at) where has_photo;
alter table public.hibi_wall_drawings enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hibi-wall', 'hibi-wall', true, 400000, array['image/png','image/webp'])
on conflict (id) do nothing;
```

## 5. เช็กหลัง deploy

แทน `<URL>` ด้วยโดเมนของ Vercel แล้วไล่เช็กทีละข้อ

- [ ] `GET <URL>/api/wall` ตอบ `200` ได้ JSON `{"drawings":[...],"hiddenIds":[...],"total":N}`
- [ ] `GET <URL>/api/wall/staff` แบบไม่ส่ง header `x-wall-key` ตอบ `401`
- [ ] เปิด `<URL>/wall` แล้วเห็นพื้นหลังคริสต์มาส หัวข้อสีทอง และ QR มุมขวาล่าง
- [ ] สแกน QR ด้วยมือถือ แล้วเปิดหน้า `/draw` ได้ วาดรูป พิมพ์คำอวยพร แล้วกดส่ง
- [ ] เปิด Supabase → Table Editor → `hibi_wall_drawings` ต้องมีแถวใหม่ และใน Storage → `hibi-wall` ต้องมีไฟล์ `YYYY-MM-DD/<uuid>.png`
- [ ] รูปต้องลอยขึ้นจอภายในไม่กี่วินาที (Hibi ไม่ต้องรอ แบรนด์อื่นรอ `WALL_HOLD_SECONDS` 10 วินาที) มีคำอวยพรใต้รูป และชื่อขึ้นเมื่อเอาเมาส์ชี้
- [ ] เปิด `<URL>/wall/staff?key=<WALL_ADMIN_KEY>` แล้วกด "✕ ซ่อน" รูปต้องหายจากจอภายในไม่กี่วินาที
- [ ] กด "ลูกบอลหน้าฉัน" กล้องหน้าต้องเปิด (ครั้งแรกเบราว์เซอร์จะถามสิทธิ์) ถ่าย วาดทับ แล้วปุ่มส่งต้องกดไม่ได้จนกว่าจะติ๊กยินยอม
- [ ] ส่งเซลฟี่แล้ว ในหน้าพนักงานแท็บ "รอขึ้นจอ" ต้องมีป้าย "📸 หน้าคน · ยินยอมแล้ว" กด "✓ ขึ้นจอเลย" แล้วรูปต้องขึ้นจอ
- [ ] ใน Supabase แถวเซลฟี่ต้องมี `has_photo = true` มีค่า `consent_at` และไฟล์ใน Storage เป็น `.webp`
- [ ] `GET <URL>/api/wall/cleanup` โดยใส่ header `x-wall-key: <WALL_ADMIN_KEY>` ต้องตอบ `{"deleted":0,"retentionDays":30}`
- [ ] กดส่งซ้ำทันทีจากมือถือเครื่องเดิม ต้องขึ้นนับถอยหลัง (API ตอบ `429`)

## 6. แก้ปัญหา

| อาการ | สาเหตุที่น่าจะเป็น |
|---|---|
| ส่งรูปแล้วไม่ขึ้นจอ หรือรีเฟรชแล้วรูปหาย | ยังไม่ได้ใส่ `SUPABASE_URL` หรือ `SUPABASE_SERVICE_ROLE_KEY` แอปเลยใช้โหมดหน่วยความจำ ใส่แล้ว Redeploy |
| `500` ตอนส่งรูป แล้ว log มี `401`/`403` จาก supabase.co | key ผิดหรือเป็น anon key ต้องใช้ service_role หรือ secret key |
| `500` ตอนส่งรูป แล้ว log มี `Supabase upload failed` และ `Bucket not found` | ยังไม่ได้สร้าง bucket `hibi-wall` รัน SQL ข้อ 4 |
| QR บนจอชี้ผิดโดเมน | ตั้ง `NEXT_PUBLIC_WALL_DRAW_URL` แล้ว Redeploy |
| หน้าพนักงานขึ้น "รหัสพนักงานไม่ถูกต้อง" | `?key=` ต้องตรงกับ `WALL_ADMIN_KEY` ทุกตัวอักษร |
| กด "ลูกบอลหน้าฉัน" แล้วกล้องไม่เปิด | เบราว์เซอร์ในแอป LINE/IG บางเครื่องไม่ให้ใช้กล้อง ให้ใช้ปุ่ม "🤳 กล้องของเครื่อง" หรือ "🖼 เลือกจากอัลบั้ม" ที่อยู่ในหน้านั้น หรือเปิดลิงก์ใน Safari/Chrome |
| ส่งเซลฟี่แล้วได้ `400 consent required` | ไม่ได้ติ๊กยินยอม (ปกติปุ่มส่งจะกดไม่ได้อยู่แล้ว) |
| แขกหลายคนในร้านโดนบล็อกพร้อมกัน | ทั้งร้านใช้ IP เดียวกัน ให้เพิ่ม `WALL_IP_LIMIT_PER_MIN` |

## 7. เพิ่มเว็บของแบรนด์อื่น (เช่น Tamada Clinic)

โค้ดชุดเดียวรันได้หลายแบรนด์ แต่ละแบรนด์เป็น**โปรเจกต์ Vercel แยก** ที่ import repo เดียวกัน แล้วเลือกแบรนด์ด้วย `NEXT_PUBLIC_WALL_BRAND`

**Tamada Clinic**
1. vercel.com/new → Import `nitirujzz/hibi-green-tea` อีกครั้ง ตั้งชื่อโปรเจกต์ เช่น `tamada-wish-wall`
2. Environment Variables:

| ชื่อ | ค่า |
|---|---|
| `NEXT_PUBLIC_WALL_BRAND` | `tamada` |
| `SUPABASE_URL` | เหมือน Hibi: `https://abogzlkjdwhxjvzxemvd.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | เหมือน Hibi |
| `WALL_ADMIN_KEY` | รหัสใหม่ของคลินิก (อย่าใช้ซ้ำกับ Hibi) |
| `CRON_SECRET` | ข้อความสุ่มใหม่ |
| `NEXT_PUBLIC_WALL_DRAW_URL` | ใส่หลัง deploy เสร็จ เช่น `https://tamada-wish-wall.vercel.app/draw` แล้ว Redeploy |

3. Deploy แล้วเช็กตามข้อ 5 โดยใช้ลิงก์ของโปรเจกต์ใหม่

ข้อมูลแยกจาก Hibi ทั้งหมด: Tamada ใช้ตาราง `tamada_wall_drawings` และที่เก็บรูป `tamada-wall` (สร้างใน Supabase ไว้แล้ว โครงเหมือนของ Hibi ทุกคอลัมน์) หน้าพนักงานของแต่ละเว็บเห็นเฉพาะรูปของแบรนด์ตัวเอง

**Kingdom of God Church Bangkok (ธีม "Christmas Meadow of Blessings")**

ทำแบบเดียวกับ Tamada ต่างกันแค่:
- ตั้งชื่อโปรเจกต์ เช่น `kogc-wish-wall`
- `NEXT_PUBLIC_WALL_BRAND` = `kogc`
- `WALL_ADMIN_KEY` และ `CRON_SECRET` ใช้ค่าใหม่ ไม่ซ้ำกับเว็บอื่น
- `NEXT_PUBLIC_WALL_DRAW_URL` = เช่น `https://kogc-wish-wall.vercel.app/draw`

ใช้ตาราง `kogc_wall_drawings` และที่เก็บรูป `kogc-wall` (สร้างใน Supabase ไว้แล้ว) แบรนด์นี้มีตู้ถ่ายรูป: ถ่าย 4 ช็อตในกรอบคริสต์มาส ได้รูปนิ่ง (JPG) และ GIF ให้บันทึก แล้วหน้าจะไปอยู่ในลูกแกะที่เลือกสีขนได้ ภาพหน้าคนขึ้นจอเองหลัง 10 วินาทีและพนักงานกดซ่อนได้ ถ้าอยากให้พนักงานอนุมัติก่อนทุกรูป ตั้ง `WALL_PHOTO_MODERATION` = `approve`

งานนี้มีแขกราว 250 คน ถ้าแขกส่วนใหญ่ใช้ Wi-Fi ของโบสถ์ (IP เดียวกัน) ให้ตั้ง `WALL_IP_LIMIT_PER_MIN` = `60` จะได้ไม่โดนบล็อกตอนคนส่งพร้อมกัน

**เพิ่มแบรนด์ใหม่**
1. เพิ่มค่าตั้งของแบรนด์ใน `src/lib/wall/brand.ts` (ชื่อ ข้อความ สี รูปทรง ตาราง ที่เก็บรูป) และใส่ชื่อในตัวแปร `BRANDS`
2. ใส่รูปใน `public/brands/<id>/` (พื้นหลังจอ พื้นหลังมือถือ พื้นหลัง Story โลโก้ มาสคอต)
3. สร้างตารางและที่เก็บรูปใน Supabase ด้วย SQL ในข้อ 4 โดยเปลี่ยน `hibi_wall_drawings` และ `hibi-wall` เป็นชื่อของแบรนด์ใหม่
4. สร้างโปรเจกต์ Vercel ใหม่ตามขั้นตอนข้างบน

## ไฟล์สำคัญ

- `src/lib/wall/store.ts`: เชื่อม Supabase (REST/Storage) และมีโหมดหน่วยความจำสำรอง
- `app/api/wall/route.ts`: รับรูป ตรวจไฟล์ PNG จำกัดการส่งถี่ และคัดกรองรูป
- `app/wall/page.tsx`, `src/lib/wall/engine.ts`: หน้าจอใหญ่และระบบฟิสิกส์ให้รูปลอย
- `app/draw/page.tsx`: หน้ามือถือ วาดรูป ลูกบอลหน้าฉัน (กล้องและความยินยอม PDPA) พิมพ์คำอวยพร และแชร์ IG Story
- `app/api/wall/cleanup/route.ts`: ลบภาพหน้าคนที่หมดอายุ
- `docs/wish-wall.md`: คู่มือฉบับเต็ม
