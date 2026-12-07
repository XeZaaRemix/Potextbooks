# ระบบเสนอหนังสือเรียน สมอ.1–4 (วษท.เพชรบูรณ์)

เว็บแบบ static (HTML/JS) วางบน **GitHub Pages** และเก็บข้อมูลใน **Supabase**
แบบฟอร์ม สมอ.1–4 สร้างเป็น PDF ในเบราว์เซอร์: กดปุ่มพิมพ์ แล้วเลือก "บันทึกเป็น PDF"

## โครงสร้าง

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html` | หน้าเว็บหลัก |
| `js/app.js` | การทำงานของหน้าเว็บ และการเชื่อมต่อ Supabase |
| `js/print.js` | วาดแบบฟอร์มสำหรับพิมพ์/PDF |
| `js/templates.js` | ตำแหน่งช่องข้อความของแบบฟอร์ม (ดึงมาจากไฟล์ pptx เดิม) |
| `js/config.js` | URL และ publishable key ของ Supabase |
| `assets/smo1-4.jpg` | ภาพพื้นหลังแบบฟอร์ม |
| `supabase/schema.sql` | โครงสร้างตารางและสิทธิ์ (Row Level Security) |

## สิทธิ์การใช้งาน

- **ทุกคน**: อ่านข้อมูล และบันทึกแบบฟอร์ม สมอ.1–4 ใหม่ได้ (เหมือนระบบเดิม)
- **Admin**: แก้ไขข้อมูล และเพิ่ม/แก้ตัวเลือก dropdown ได้ ต้องล็อกอินด้วยอีเมลที่อยู่ในตาราง `admins`

## ตั้งค่า Admin (ทำครั้งเดียว)

1. Supabase Dashboard → **Authentication → Users → Add user → Create new user**
   ใส่อีเมลและรหัสผ่านของ Admin แล้วติ๊ก *Auto Confirm User*
2. Supabase Dashboard → **SQL Editor** แล้วรัน:
   ```sql
   insert into public.admins (email) values ('อีเมล-admin@example.com');
   ```
3. แนะนำให้ปิดการสมัครสมาชิกเอง: **Authentication → Sign In / Providers → Allow new users to sign up = ปิด**

## เพิ่ม/แก้ไขรายชื่อครู ห้อง สำนักพิมพ์ ฯลฯ

หน้าเว็บ → **จัดการระบบ (Admin) → แท็บ "รายชื่อ / ตัวเลือก"**
- **เพิ่ม**: ใส่ชื่อแล้วกดเพิ่ม (ห้องเรียนใส่จำนวนนักเรียนได้)
- **เปลี่ยนชื่อ**: แก้ชื่อในข้อมูล สมอ.1–4 ที่บันทึกไว้แล้วทั้งหมดด้วย ชื่อคนจะเปลี่ยนทั้งในรายชื่อครูและหัวหน้าแผนก
- **ลบ**: เอาออกจาก dropdown เท่านั้น ข้อมูลเดิมไม่หาย
- **ลำดับ**: ลำดับที่แสดงใน dropdown

ระบบตัดช่องว่างซ้ำในทุกช่องข้อความให้อัตโนมัติ (เช่น `นาย  ก` → `นาย ก`) เพื่อให้ค้นหาชื่อตรงกันเสมอ

## ลบข้อมูล สมอ.

หน้า Admin มีปุ่มลบในแต่ละแท็บ ข้อมูลที่ลบจะย้ายไปเก็บใน `archive.deleted_rows` (พร้อมอีเมลผู้ลบและเวลา)
กู้คืนได้จาก Supabase Dashboard → SQL Editor

## งานอัตโนมัติ (GitHub Actions)

| งาน | เวลา | หน้าที่ |
|---|---|---|
| `Supabase keep-alive` | ทุก 3 วัน 08:00 น. | เรียก Supabase เพื่อไม่ให้โปรเจกต์ฟรีหยุดเอง (หยุดเมื่อไม่มีการใช้งาน 7 วัน) |
| `Supabase backup` | ทุกวันอาทิตย์ 03:00 น. | ส่งออกตาราง `options`, `rooms`, `smo1`–`smo4` เป็น JSON เก็บไว้ 90 วัน |

- ดาวน์โหลดไฟล์สำรอง: แท็บ **Actions → Supabase backup →** เลือกรอบ **→ Artifacts**
- สั่งรันเองได้ทุกเมื่อ: เลือก workflow แล้วกด **Run workflow**
- ถ้างานล้มเหลว GitHub จะส่งอีเมลแจ้งเจ้าของ repo ถ้า keep-alive ล้มเหลวแปลว่าโปรเจกต์อาจหยุดแล้ว ให้เข้า Supabase Dashboard แล้วกด **Restore**
- ข้อมูลซ้ำเดิมที่ล้างออก (ธ.ค. 2026) เก็บอยู่ใน `archive.smo2_duplicates` และ `archive.smo3_duplicates`

## นำขึ้น GitHub Pages

1. สร้าง repository ใหม่บน github.com
2. อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์ `web` (ลากวางในหน้า *Add file → Upload files* หรือใช้ GitHub Desktop)
3. repository → **Settings → Pages → Source: Deploy from a branch → `main` / `(root)`**
4. รอสักครู่ เว็บจะเปิดได้ที่ `https://<ชื่อผู้ใช้>.github.io/<ชื่อ repo>/`
