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

Supabase Dashboard → **Table Editor**
- ตาราง `options`: `kind` เป็นหนึ่งใน `term`, `year`, `teacher`, `head`, `dept`, `publisher` ส่วน `sort` คือลำดับที่แสดง
- ตาราง `rooms`: ชื่อห้อง, จำนวนนักเรียน, ลำดับที่แสดง

## นำขึ้น GitHub Pages

1. สร้าง repository ใหม่บน github.com
2. อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์ `web` (ลากวางในหน้า *Add file → Upload files* หรือใช้ GitHub Desktop)
3. repository → **Settings → Pages → Source: Deploy from a branch → `main` / `(root)`**
4. รอสักครู่ เว็บจะเปิดได้ที่ `https://<ชื่อผู้ใช้>.github.io/<ชื่อ repo>/`
