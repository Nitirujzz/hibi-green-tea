# Hibi Wish Wall: deploy ขึ้น Vercel

ไฟล์นี้ใช้ส่งต่อให้คนหรือ AI agent ที่จะ deploy โปรเจกต์นี้บน Vercel อ่านจบแล้วทำตามได้เลย

## ภาพรวม

แขกสแกน QR บนจอ วาดรูปและพิมพ์คำอวยพรบนมือถือ แล้วรูปจะลอยขึ้นจอใหญ่ในร้าน

| หน้า | ใช้ทำอะไร |
|---|---|
| `/wall` | จอใหญ่ในร้าน (แนวตั้ง) เปิดเต็มจอทิ้งไว้ |
| `/draw` | หน้ามือถือที่ QR ชี้มา ใช้วาด พิมพ์คำอวยพร และส่ง |
| `/wall/staff?key=<WALL_ADMIN_KEY>` | หน้าพนักงาน ใช้อนุมัติหรือซ่อนรูป |
| `/api/wall`, `/api/wall/[id]`, `/api/wall/staff` | API ฝั่งเซิร์ฟเวอร์ |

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
| `WALL_HOLD_SECONDS` | | `20` วินาทีที่รอก่อนขึ้นจอในโหมด delay |
| `WALL_COOLDOWN_SECONDS` | | `30` มือถือเครื่องเดียวกันส่งได้ทุกกี่วินาที |
| `WALL_IP_LIMIT_PER_MIN` | | `20` จำนวนครั้งต่อ IP ต่อนาที |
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
- **Storage bucket:** `hibi-wall` เป็น public รับเฉพาะ `image/png` ไม่เกิน 400KB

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
  created_at timestamptz not null default now()
);
create index if not exists hibi_wall_visible_idx on public.hibi_wall_drawings (status, visible_at desc);
create index if not exists hibi_wall_created_idx on public.hibi_wall_drawings (created_at desc);
create index if not exists hibi_wall_device_idx  on public.hibi_wall_drawings (device_id, created_at desc);
create index if not exists hibi_wall_ip_idx      on public.hibi_wall_drawings (ip_hash, created_at desc);
create index if not exists hibi_wall_reviewed_idx on public.hibi_wall_drawings (reviewed_at desc) where status = 'hidden';
alter table public.hibi_wall_drawings enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hibi-wall', 'hibi-wall', true, 400000, array['image/png'])
on conflict (id) do nothing;
```

## 5. เช็กหลัง deploy

แทน `<URL>` ด้วยโดเมนของ Vercel แล้วไล่เช็กทีละข้อ

- [ ] `GET <URL>/api/wall` ตอบ `200` ได้ JSON `{"drawings":[...],"hiddenIds":[...],"total":N}`
- [ ] `GET <URL>/api/wall/staff` แบบไม่ส่ง header `x-wall-key` ตอบ `401`
- [ ] เปิด `<URL>/wall` แล้วเห็นพื้นหลังคริสต์มาส หัวข้อสีทอง และ QR มุมขวาล่าง
- [ ] สแกน QR ด้วยมือถือ แล้วเปิดหน้า `/draw` ได้ วาดรูป พิมพ์คำอวยพร แล้วกดส่ง
- [ ] เปิด Supabase → Table Editor → `hibi_wall_drawings` ต้องมีแถวใหม่ และใน Storage → `hibi-wall` ต้องมีไฟล์ `YYYY-MM-DD/<uuid>.png`
- [ ] รอประมาณ 20 วินาที (`WALL_HOLD_SECONDS`) รูปต้องลอยขึ้นจอ มีคำอวยพรใต้รูป และชื่อขึ้นเมื่อเอาเมาส์ชี้
- [ ] เปิด `<URL>/wall/staff?key=<WALL_ADMIN_KEY>` แล้วกด "✕ ซ่อน" รูปต้องหายจากจอภายในไม่กี่วินาที
- [ ] กดส่งซ้ำทันทีจากมือถือเครื่องเดิม ต้องขึ้นนับถอยหลัง (API ตอบ `429`)

## 6. แก้ปัญหา

| อาการ | สาเหตุที่น่าจะเป็น |
|---|---|
| ส่งรูปแล้วไม่ขึ้นจอ หรือรีเฟรชแล้วรูปหาย | ยังไม่ได้ใส่ `SUPABASE_URL` หรือ `SUPABASE_SERVICE_ROLE_KEY` แอปเลยใช้โหมดหน่วยความจำ ใส่แล้ว Redeploy |
| `500` ตอนส่งรูป แล้ว log มี `401`/`403` จาก supabase.co | key ผิดหรือเป็น anon key ต้องใช้ service_role หรือ secret key |
| `500` ตอนส่งรูป แล้ว log มี `Supabase upload failed` และ `Bucket not found` | ยังไม่ได้สร้าง bucket `hibi-wall` รัน SQL ข้อ 4 |
| QR บนจอชี้ผิดโดเมน | ตั้ง `NEXT_PUBLIC_WALL_DRAW_URL` แล้ว Redeploy |
| หน้าพนักงานขึ้น "รหัสพนักงานไม่ถูกต้อง" | `?key=` ต้องตรงกับ `WALL_ADMIN_KEY` ทุกตัวอักษร |
| แขกหลายคนในร้านโดนบล็อกพร้อมกัน | ทั้งร้านใช้ IP เดียวกัน ให้เพิ่ม `WALL_IP_LIMIT_PER_MIN` |

## ไฟล์สำคัญ

- `src/lib/wall/store.ts`: เชื่อม Supabase (REST/Storage) และมีโหมดหน่วยความจำสำรอง
- `app/api/wall/route.ts`: รับรูป ตรวจไฟล์ PNG จำกัดการส่งถี่ และคัดกรองรูป
- `app/wall/page.tsx`, `src/lib/wall/engine.ts`: หน้าจอใหญ่และระบบฟิสิกส์ให้รูปลอย
- `app/draw/page.tsx`: หน้ามือถือ วาดรูป พิมพ์คำอวยพร และแชร์ IG Story
- `docs/wish-wall.md`: คู่มือฉบับเต็ม
