# ธีมระบบ (Design Theme) — ระบบจัดการหนังสือเรียน วษท.เพชรบูรณ์

ไฟล์นี้สรุปหน้าตาของระบบ สมอ.1–4 ให้ระบบใหม่ทำออกมาเข้าชุดกัน เปิดลิงก์ไปมาแล้วรู้สึกเป็นระบบเดียวกัน

- เว็บจริง: https://xezaaremix.github.io/Potextbooks/
- โค้ดต้นฉบับของธีม: `index.html` (อยู่ในแท็ก `<style>` ส่วนบน)

---

## 1. แนวคิด

- **โทนเขียว–เหลือง:** สีเขียวเป็นสีหลักของวิทยาลัยเกษตร สีเหลืองใช้กับปุ่มที่ทำงานสำคัญ เช่น ออกเอกสาร หรือบันทึก
- **พื้นหลังเขียวอ่อน การ์ดสีขาว:** การ์ดมุมโค้ง 16px และมีเงาสีเขียวจาง ๆ
- **โครงหน้า:** เมนูอยู่ด้านซ้ายตลอด แถบหัวอยู่ด้านบน เนื้อหาเป็นการ์ด (panel) ซ้อนลงมา
- **ภาษาไทยทั้งระบบ:** ใช้ฟอนต์ Sarabun ตัวหนังสือขนาดฐาน 15px

## 2. สี (CSS Variables)

```css
:root {
  --green-50:  #f0fdf4;  /* พื้นหลังทั้งหน้า */
  --green-100: #dcfce7;  /* เส้นคั่น, hover เมนู */
  --green-200: #bbf7d0;  /* ขอบช่องกรอก, ขอบ sidebar */
  --green-300: #86efac;
  --green-400: #4ade80;
  --green-500: #22c55e;  /* สีหลัก (ปุ่ม, เมนูที่เลือก) */
  --green-600: #16a34a;
  --green-700: #15803d;  /* หัวข้อ, label, ตัวหนังสือเน้น */

  --yellow-50:  #fefce8; /* ไล่สีหัวการ์ด */
  --yellow-300: #fde047;
  --yellow-400: #facc15; /* ปุ่มเหลือง */
  --yellow-500: #eab308;

  --sidebar-w: 270px;
  --radius: 16px;
  --shadow: 0 4px 24px rgba(34,197,94,.10);
  --font: 'Sarabun', sans-serif;
}
```

| ใช้กับ | สี |
|---|---|
| ตัวหนังสือปกติ | `#1a2e1a` (เขียวเข้มเกือบดำ) |
| ตัวหนังสือรอง | `#374151`, `#666` |
| หัวข้อกลุ่มเมนู | `#aaa` |
| ปุ่มอันตราย (ลบ) | `#dc3545` (Bootstrap danger) |

## 3. ฟอนต์

| ส่วน | ฟอนต์ | น้ำหนัก |
|---|---|---|
| ทั้งระบบ | **Sarabun** (Google Fonts) | 300–700 |
| ชื่อระบบบนโลโก้ | **Noto Serif Thai** | 600–700 |
| เอกสารที่พิมพ์ (บันทึกข้อความ/แบบฟอร์มราชการ) | **TH SarabunPSK** 16pt (ฝังไฟล์ไว้ใน `assets/fonts/`) | 400, 700 |

```html
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700&family=Noto+Serif+Thai:wght@600;700&display=swap" rel="stylesheet" />
```

## 4. ไลบรารีที่ใช้ (CDN)

```html
<!-- CSS -->
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />
<link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" rel="stylesheet" />
<link href="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/css/select2.min.css" rel="stylesheet" />
<link href="https://cdn.jsdelivr.net/npm/select2-bootstrap-5-theme@1.3.0/dist/select2-bootstrap-5-theme.min.css" rel="stylesheet" />

<!-- JS (ท้าย body) -->
<script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/js/select2.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
```

- ไอคอนใช้ **Bootstrap Icons** (`<i class="bi bi-..."></i>`)
- dropdown ที่ค้นหาได้ใช้ **select2** ธีม `bootstrap-5`: `$('.select2-init').select2({ theme: 'bootstrap-5' })`
- กล่องแจ้งเตือนหรือยืนยันใช้ **SweetAlert2** ข้อความปุ่มเป็นภาษาไทย ("บันทึก", "ยกเลิก") ปุ่มลบใช้สี `#dc3545`

## 5. โครงหน้า (Layout)

```
┌───────────┬──────────────────────────────────────┐
│           │  #topbar  (สูง 64px, ขาว, ชื่อหน้า)   │
│ #sidebar  ├──────────────────────────────────────┤
│  270px    │  #main-content                        │
│  โลโก้     │   ┌ .panel ──────────────────────┐   │
│  เมนู      │   │ .panel-header (ไล่เขียว→เหลือง) │   │
│           │   │ .panel-body                   │   │
│           │   └───────────────────────────────┘   │
├───────────┴──────────────────────────────────────┤
│  #footer (ไล่สีเขียวเข้ม, ตัวหนังสือขาว)            │
└──────────────────────────────────────────────────┘
```

จอเล็กกว่า 992px: sidebar ย้ายไปอยู่ด้านบน เต็มความกว้าง และเนื้อหาไม่มีระยะเว้นด้านซ้าย

### โครง HTML

```html
<div class="loading-overlay" id="loader"><div class="spinner-ring"></div></div>

<nav id="sidebar">
  <div class="sidebar-logo">
    <img src="assets/logo.png" alt="Logo" />
    <div>
      <div class="title-main">ชื่อระบบ</div>
      <div style="font-size:11px;color:#666;">วษท.เพชรบูรณ์</div>
    </div>
  </div>
  <div class="nav-section-label">เมนูหลัก</div>
  <button class="nav-link-item active" onclick="showPage('home')"><i class="bi bi-house"></i> หน้าแรก</button>
  <div class="nav-section-label">ผู้ดูแลระบบ</div>
  <button class="nav-link-item" onclick="showPage('admin')"><i class="bi bi-shield-lock"></i> จัดการระบบ (Admin)</button>
</nav>

<header id="topbar">
  <div class="fw-bold" style="color:var(--green-700);font-size:18px;" id="topTitle">
    <i class="bi bi-house me-2"></i>หน้าแรก
  </div>
</header>

<main id="main-content">
  <section id="page-home" class="page-section active">
    <div class="panel">
      <div class="panel-header">หัวข้อการ์ด</div>
      <div class="panel-body">
        <label class="form-label">ชื่อช่อง <span class="text-danger">*</span></label>
        <input class="form-control">
        <button class="btn-green mt-3"><i class="bi bi-search me-1"></i> ค้นหา</button>
        <button class="btn-yellow mt-3"><i class="bi bi-file-earmark-pdf"></i> บันทึกและสร้างเอกสาร</button>
      </div>
    </div>
  </section>
</main>

<footer id="footer">ชื่อระบบ งานวิทยบริการและเทคโนโลยีการศึกษา | Copyright &copy; 2026 Develop By นายอริย์ธัช วศินโรจนโภคิน (9C)</footer>
```

## 6. CSS ของคอมโพเนนต์ (คัดลอกไปใช้ได้ทันที)

```css
body { font-family: var(--font); background: var(--green-50); color: #1a2e1a; min-height: 100vh; font-size: 15px; }

/* Sidebar */
#sidebar { position: fixed; top: 0; left: 0; width: var(--sidebar-w); height: 100vh; background: linear-gradient(160deg, #fff 0%, var(--green-50) 100%); border-right: 2px solid var(--green-200); z-index: 1040; display: flex; flex-direction: column; overflow-y: auto; transition: transform .3s; }
.sidebar-logo { padding: 20px; border-bottom: 2px solid var(--green-100); display: flex; align-items: center; gap: 12px; }
.sidebar-logo img { width: 52px; height: 52px; border-radius: 14px; box-shadow: 0 2px 12px rgba(34,197,94,.2); background: white; padding: 4px; object-fit: contain; }
.sidebar-logo .title-main { font-family: 'Noto Serif Thai', serif; font-size: 14px; font-weight: 700; color: var(--green-700); }
.nav-section-label { font-size: 11px; font-weight: 700; color: #aaa; text-transform: uppercase; padding: 16px 20px 6px; }
.nav-link-item { display: flex; align-items: center; gap: 10px; padding: 10px 20px; border-radius: 12px; margin: 2px 10px; color: #374151; font-weight: 500; cursor: pointer; border: none; background: none; width: calc(100% - 20px); text-align: left; text-decoration: none; }
.nav-link-item:hover { background: var(--green-100); color: var(--green-700); }
.nav-link-item.active { background: linear-gradient(135deg, var(--green-500), var(--green-600)); color: white; box-shadow: 0 4px 16px rgba(34,197,94,.35); }

/* Topbar / เนื้อหา */
#topbar { position: fixed; top: 0; left: var(--sidebar-w); right: 0; height: 64px; background: white; border-bottom: 2px solid var(--green-100); display: flex; align-items: center; justify-content: space-between; padding: 0 24px; z-index: 1030; }
#main-content { margin-left: var(--sidebar-w); padding: 80px 28px 28px; }
.page-section { display: none; }
.page-section.active { display: block; }

/* การ์ด */
.panel { background: white; border-radius: var(--radius); box-shadow: var(--shadow); margin-bottom: 24px; }
.panel-header { padding: 18px 24px; background: linear-gradient(90deg, var(--green-50), var(--yellow-50)); border-bottom: 2px solid var(--green-100); font-weight: 700; color: var(--green-700); }
.panel-body { padding: 24px; }

/* ฟอร์ม */
.form-label { font-weight: 600; font-size: 14px; color: var(--green-700); }
.form-control, .form-select { border-radius: 10px; border: 2px solid var(--green-200); padding: 9px 14px; }

/* ปุ่ม */
.btn-green { background: linear-gradient(135deg, var(--green-500), var(--green-600)); color: white; border: none; border-radius: 10px; font-weight: 600; padding: 9px 22px; transition: all .2s; }
.btn-green:hover { background: linear-gradient(135deg, var(--green-600), var(--green-700)); color: white; transform: translateY(-1px); }
.btn-yellow { background: linear-gradient(135deg, var(--yellow-400), var(--yellow-500)); color: #1a2e1a; border: none; border-radius: 10px; font-weight: 700; padding: 9px 22px; }

/* Loading */
.loading-overlay { position: fixed; inset: 0; background: rgba(255,255,255,.8); display: flex; align-items: center; justify-content: center; z-index: 9999; }
.spinner-ring { width: 48px; height: 48px; border: 5px solid var(--green-200); border-top-color: var(--green-500); border-radius: 50%; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* Footer */
#footer { background: linear-gradient(135deg, var(--green-700), var(--green-600)); color: white; text-align: center; padding: 14px; margin-left: var(--sidebar-w); font-size: 13px; }

/* มือถือ / แท็บเล็ต */
@media (max-width: 991px) {
  #sidebar { position: static; width: 100%; height: auto; }
  #topbar { position: static; left: 0; height: auto; padding: 12px 16px; }
  #main-content, #footer { margin-left: 0; }
  #main-content { padding: 16px; }
}
```

## 7. ใช้คลาส Bootstrap แบบไหนบ้าง

| ใช้กับ | คลาส |
|---|---|
| แท็บย่อยในหน้า Admin | `nav nav-pills` (แท็บที่เลือก = สีเขียว) |
| ตาราง | `table table-bordered table-hover align-middle` หัวตารางใช้ `table-success` |
| หัวข้อย่อยในการ์ด | `h6 fw-bold text-success` + ไอคอน เช่น `bi-1-circle` |
| กล่องตัวกรอง | `row g-2 mb-3 bg-light p-3 border rounded align-items-end` |
| สถานะ | `badge bg-success` (ส่งแล้ว / มีข้อมูล), `text-muted` (ยังไม่มี) |
| ปุ่มรอง | `btn btn-outline-success`, ปุ่มลบ `btn btn-outline-danger` |
| แถวที่แก้ค่าแล้วแต่ยังไม่บันทึก | `bg-warning-subtle` |

## 8. แบบฟอร์มที่พิมพ์ (A4)

- ใช้ HTML พิมพ์ผ่าน `window.print()` บันทึกเป็น PDF ได้ ตั้ง `document.title` ไว้เป็นชื่อไฟล์
- กระดาษ A4 ตัวหนังสือสีดำบนพื้นขาว ฟอนต์ TH SarabunPSK 16pt ระยะบรรทัด 1.15
- ช่องกรอกเป็นเส้นจุด (`border-bottom: 1px dotted #000`)
- หัวบันทึกข้อความมีตราครุฑ (`assets/garuda.jpg`) สูง 20mm อยู่ทางซ้าย
- ถ้าเนื้อหาล้นหน้า ระบบจะย่อตัวหนังสือเอง แต่ไม่ต่ำกว่า 10pt
- ท้ายหน้า: มุมซ้ายล่างพิมพ์ "พิมพ์จากระบบ... เมื่อ วัน/เดือน/ปี เวลา" (8pt สีเทา) มุมขวาล่างพิมพ์ชื่อหน่วยงาน
- ตัวเลขใช้เลขอารบิก ปีใช้ พ.ศ.

## 9. สิ่งที่ควรทำเหมือนกันเพื่อให้เข้าชุด

1. ใช้ `logo.png` ตัวเดียวกันที่ sidebar และ favicon
2. ข้อความ footer รูปแบบเดียวกัน: "ชื่อระบบ งานวิทยบริการและเทคโนโลยีการศึกษา | Copyright © ปี Develop By นายอริย์ธัช วศินโรจนโภคิน (9C)"
3. ลิงก์ข้ามระบบ: เพิ่มปุ่มในกลุ่มเมนูใหม่ เช่น `<div class="nav-section-label">ระบบอื่น</div>` แล้วใช้ `<a class="nav-link-item" href="https://xezaaremix.github.io/Potextbooks/"><i class="bi bi-book"></i> ระบบหนังสือเรียน</a>`
4. แอดมิน: ล็อกอินด้วย Supabase Auth และให้ออกจากระบบอัตโนมัติเมื่อไม่ได้ใช้งาน 5 นาที
5. ไฟล์ JS ใส่ `?v=วันที่` ท้ายชื่อไฟล์ เพื่อให้เบราว์เซอร์โหลดไฟล์ใหม่ทุกครั้งที่อัปเดต
