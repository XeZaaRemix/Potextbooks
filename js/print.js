// พิมพ์แบบฟอร์ม สมอ.1-4 เป็น PDF ในเบราว์เซอร์
// ใช้ภาพพื้นหลังและตำแหน่งช่องข้อความเดียวกับไฟล์ pptx เดิม (js/templates.js)
(function () {
  const ROWS_PER_PAGE = { smo1: 3, smo2: 13, smo3: 5, smo4: 6 };

  // แบบเดิมใช้ TH SarabunPSK ซึ่งตัวเล็กกว่า Sarabun (เว็บฟอนต์) ราว 25%
  // ใช้ Sarabun เสมอเพื่อให้ทุกเครื่องพิมพ์ออกมาเหมือนกัน แล้วย่อขนาดตามสัดส่วน
  function fontScale() {
    return { family: "'Sarabun'", scale: 0.74 };
  }

  function nowStamp() {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Bangkok', day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
    return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`;
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fill(text, values) {
    return text.replace(/\{\{([^}]+)\}\}/g, (_, k) => {
      const v = values[k];
      return v === undefined || v === null ? '' : String(v);
    });
  }

  function chunk(items, n) {
    const out = [];
    for (let i = 0; i < Math.max(items.length, 1); i += n) out.push(items.slice(i, i + n));
    return out;
  }

  // header: ค่าที่ใช้ทุกหน้า, rowValues(item, globalIndex) => { 'วิชา': ..., } (ไม่ต้องใส่ _n)
  function buildPages(type, header, items, rowValues) {
    const per = ROWS_PER_PAGE[type];
    const stamp = nowStamp();
    return chunk(items, per).map((pageItems, p) => {
      const v = Object.assign({ 'วันเวลาที่พิมพ์': stamp }, header);
      pageItems.forEach((item, i) => {
        const row = rowValues(item, p * per + i);
        for (const k in row) v[`${k}_${i + 1}`] = row[k];
      });
      return v;
    });
  }

  function render(type, pages, fileName) {
    const tpl = window.SMO_TEMPLATES[type];
    const { family, scale } = fontScale();
    let area = document.getElementById('printArea');
    if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.appendChild(area); }
    let style = document.getElementById('printPageStyle');
    if (!style) { style = document.createElement('style'); style.id = 'printPageStyle'; document.head.appendChild(style); }
    style.textContent = `@page { size: ${tpl.w}mm ${tpl.h}mm; margin: 0; }`;

    area.innerHTML = pages.map(values => `
      <div class="smo-page" style="width:${tpl.w}mm;height:${tpl.h}mm;font-family:${family},'Sarabun',sans-serif;">
        <img class="smo-bg" src="${tpl.bg}" alt="">
        ${tpl.fields.map(f => {
          if (f.fill) return `<div style="position:absolute;left:${f.x}mm;top:${f.y}mm;width:${f.w}mm;height:${f.h}mm;background:${f.fill};"></div>`;
          const txt = fill(f.t, values);
          if (!txt.trim()) return '';
          return `<div class="smo-field" style="left:${f.x}mm;top:${f.y}mm;width:${f.w}mm;min-height:${f.h}mm;font-size:${(f.sz * scale).toFixed(2)}pt;text-align:${f.al};">${esc(txt)}</div>`;
        }).join('')}
      </div>`).join('');

    const imgs = [...area.querySelectorAll('img')];
    const ready = Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })))
      .then(() => document.fonts ? document.fonts.ready : 0);
    return ready.then(() => {
      const oldTitle = document.title;
      document.title = fileName;               // ชื่อไฟล์เริ่มต้นตอน "บันทึกเป็น PDF"
      const done = () => { document.title = oldTitle; area.innerHTML = ''; window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      window.print();
    });
  }

  const mark = b => (b ? '/' : '');
  const today = () => nowStamp().slice(0, 10).replace(/\//g, '-');

  window.SMOPrint = {
    smo1(d) {
      const pages = buildPages('smo1', {
        'ภาคเรียน': d.term, 'ปีการศึกษา': d.year, 'รหัสวิชา': d.subj_code, 'ชื่อวิชา': d.subj_name,
        'ห้อง': d.room, 'ครูผู้สอน': d.teacher, 'จำนวน': d.student_count, 'เหตุผล': d.reason,
        'เหตุผลน้อยกว่า3': d.reason_under3, 'ครูผู้สอน1': d.teacher1 || d.teacher, 'ครูผู้สอน2': d.teacher2,
        'ครูผู้สอน3': d.teacher3, 'หัวหน้าแผนก': d.head
      }, d.books, b => ({
        'ลำดับที่': b.book_no, 'เลขอนุญาต': b.perm_no, 'ปีอนุญาต': b.perm_year, 'ผู้แต่ง': b.author,
        'สำนักพิมพ์': b.publisher, 'ราคา': b.price,
        'ปอนด์': mark(b.paper === 'ปอนด์'), 'ถนอมสายตา': mark(b.paper === 'ถนอมสายตา'), 'อาร์ต': mark(b.paper === 'อาร์ต'),
        '1สี': mark(b.print === '1 สี'), '2สี': mark(b.print === '2 สี'), '4สี': mark(b.print === '4 สี'),
        '8หน้ายก': mark(b.size === '8 หน้ายก'), 'A4': mark(b.size === 'A4'), 'อื่นๆ': mark(b.size === 'อื่นๆ')
      }));
      return render('smo1', pages, `สมอ.1_${d.subj_name}_${d.teacher}_${today()}`);
    },
    smo2(d) {
      const first = d.items[0] || {};
      const pages = buildPages('smo2', {
        'ภาคเรียน': first.term, 'ปีการศึกษา': first.year, 'แผนก': d.dept, 'ห้อง': first.room,
        'หัวหน้าแผนกวิชา': d.head || first.head
      }, d.items, (it, i) => ({
        'ลำดับ': i + 1, 'วิชา': it.subj_name, 'ผู้แต่ง': it.author, 'พิมพ์': it.publisher,
        'ราคา': it.price, 'ชื่อครูผู้สอน': it.teacher
      }));
      return render('smo2', pages, `สมอ.2_${d.dept}_${today()}`);
    },
    smo3(d) {
      const pages = buildPages('smo3', {
        'ภาคเรียน': d.term, 'ปีการศึกษา': d.year, 'สำนักพิมพ์': d.publisher
      }, d.items, (it, i) => ({
        'ลำดับ': i + 1, 'วิชา': it.subj_name, 'ผู้แต่ง': it.author, 'ราคา': it.price,
        'ปอนด์': mark(it.paper === 'ปอนด์'), 'ถนอมสายตา': mark(it.paper === 'ถนอมสายตา'), 'อาร์ต': mark(it.paper === 'อาร์ต'),
        '1สี': mark(it.print === '1 สี'), '2สี': mark(it.print === '2 สี'), '4สี': mark(it.print === '4 สี'),
        '8หน้ายก': mark(it.size === '8 หน้ายก'), 'A4': mark(it.size === 'A4'), 'อื่นๆ': mark(it.size === 'อื่นๆ')
      }));
      return render('smo3', pages, `สมอ.3_${d.publisher || 'รายงาน'}_${today()}`);
    },
    smo4(d) {
      const pages = buildPages('smo4', {
        'ครูผู้สอน': d.teacher, 'หัวหน้าแผนก': d.head, 'เหตุผล': d.items[0]?.reason
      }, d.items, (it, i) => ({
        'ลำดับ': i + 1, 'วิชา': it.subj_name, 'ผู้แต่ง': it.author, 'สำนักพิมพ์': it.publisher, 'ราคา': it.price,
        'ผลลัพธ์ตรง': mark(it.res_match), 'ผลลัพธ์ไม่ตรง': mark(!it.res_match),
        'จุดประสงค์ตรง': mark(it.obj_match), 'จุดประสงค์ไม่ตรง': mark(!it.obj_match),
        'สมรรถนะตรง': mark(it.comp_match), 'สมรรถนะไม่ตรง': mark(!it.comp_match),
        'เนื้อหาตรง': mark(it.cont_match), 'เนื้อหาไม่ตรง': mark(!it.cont_match)
      }));
      return render('smo4', pages, `สมอ.4_${d.teacher}_${today()}`);
    }
  };
})();
