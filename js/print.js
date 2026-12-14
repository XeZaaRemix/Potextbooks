// พิมพ์แบบฟอร์ม สมอ.1-4 (บันทึกเป็น PDF ได้จากหน้าต่างพิมพ์ของเบราว์เซอร์)
// วาดเป็นตาราง HTML: ข้อความยาวจะขึ้นบรรทัดใหม่ในช่องเอง และถ้าหน้าล้น จะย่อตัวอักษรของหน้านั้นจนพอดี
(function () {
  const ROWS_PER_PAGE = { smo1: 3, smo2: 13, smo3: 5, smo4: 6 };
  const PAGE = { smo1: 'landscape', smo2: 'portrait', smo3: 'landscape', smo4: 'landscape' };
  const BASE_PT = 16;     // ขนาดตัวอักษรปกติ: TH SarabunPSK 16pt ตามแบบหนังสือราชการ
  const MIN_PT = 10;      // ย่อได้ไม่ต่ำกว่านี้

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = s => String(s ?? '');
  const price = v => (v === null || v === undefined || v === '' ? '' :
    Number(v).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 }));
  const tick = b => (b ? '✓' : '');

  function bangkokParts() {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Bangkok', day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
  }
  const nowStamp = () => { const p = bangkokParts(); return `${p.day}/${p.month}/${+p.year + 543} ${p.hour}:${p.minute} น.`; };
  const today = () => { const p = bangkokParts(); return `${p.day}-${p.month}-${+p.year + 543}`; };

  // ช่องเติมข้อความแบบเส้นประ: กว้างอย่างน้อย min (mm) และขยายตามข้อความ
  const blank = (v, min = 30) => `<span class="f-blank" style="min-width:${min}mm">${esc(v)}</span>`;
  // ป้าย + ช่องเติม: ขึ้นบรรทัดใหม่พร้อมกันทั้งคู่ ป้ายไม่ถูกตัดกลางคำ
  const field = (label, v, min) => `<span class="f-pair">${label} ${blank(v, min)}</span>`;
  // ลายเซ็น: ลงชื่อ.....ตำแหน่ง / (ชื่อ) / ตำแหน่งใต้ชื่อ (ถ้ามี)
  const sign = (name, role, under = '') => `
    <div class="f-sign">
      <div>ลงชื่อ${blank('', 55)}${esc(role)}</div>
      <div>(${blank(name, 55)})</div>
      ${under ? `<div>${esc(under)}</div>` : ''}
    </div>`;

  function chunk(items, n) {
    const out = [];
    for (let i = 0; i < Math.max(items.length, 1); i += n) out.push(items.slice(i, i + n));
    return out;
  }
  // เติมแถวว่างให้ครบจำนวนแถวของแบบฟอร์ม
  const pad = (rows, n) => rows.concat(Array(Math.max(0, n - rows.length)).fill(null));
  const formNo = (label, n) => `<div class="f-no">${label} สมอ.${num(n)}</div>`;
  const stamp = s => `<div class="f-stamp">พิมพ์เมื่อ ${esc(s)}</div>`;
  const termLine = (term, year) => `<div class="f-line c b">${field('ภาคเรียนที่', term, 25)} ${field('ปีการศึกษา', year, 25)}</div>`;
  // คอลัมน์ติ๊ก กระดาษ/รูปแบบการพิมพ์/ขนาดรูปเล่ม
  const SPEC = [['paper', 'ปอนด์'], ['paper', 'ถนอมสายตา'], ['paper', 'อาร์ต'], ['print', '1 สี'], ['print', '2 สี'], ['print', '4 สี'],
    ['size', '8 หน้ายก'], ['size', 'A4'], ['size', 'อื่นๆ']];
  const specCells = it => SPEC.map(([k, v]) => `<td class="c">${tick(it && it[k] === v)}</td>`).join('');
  const SPEC_HEAD1 = '<th colspan="3">กระดาษ</th><th colspan="3">รูปแบบการพิมพ์</th><th colspan="3">ขนาดรูปเล่ม</th>';
  const SPEC_HEAD2 = '<th class="s">ปอนด์</th><th class="s">ถนอม<br>สายตา</th><th class="s">อาร์ต</th>' +
    '<th class="s">1 สี</th><th class="s">2 สี</th><th class="s">4 สี</th>' +
    '<th class="s">8 หน้า<br>ยก</th><th class="s">A4</th><th class="s">อื่น ๆ</th>';
  const cols = widths => `<colgroup>${widths.map(w => `<col style="width:${w}%">`).join('')}</colgroup>`;

  // ---------- แต่ละแบบฟอร์ม: (ข้อมูล, แถวของหน้านี้, เวลาพิมพ์, ลำดับแถวแรกของหน้า) ----------
  const forms = {
    smo1(d, rows, when) {
      const body = rows.map((b, i) => `
        <tr class="f-row">
          <td class="c">${b ? esc(num(b.book_no ?? i + 1)) : ''}</td>
          <td class="c nw">${esc(b?.perm_no)}</td><td class="c nw">${esc(b?.perm_year)}</td>
          <td>${esc(b?.author)}</td><td>${esc(b?.publisher)}</td>
          ${specCells(b)}
          <td class="r nw">${esc(price(b?.price))}</td>
          ${i === 0 ? `<td rowspan="${rows.length}" class="f-reason">${esc(d.reason)}</td>` : ''}
        </tr>`).join('');
      return `
        ${formNo('แบบฟอร์ม', 1)}
        <div class="f-title">แบบเสนอรายชื่อหนังสือเรียนเพื่อประกอบการพิจารณาการจัดซื้อสำหรับครูผู้สอน<br>
          ตามโครงการสนับสนุนค่าใช้จ่ายในการจัดการศึกษาตั้งแต่ระดับอนุบาลจนจบการศึกษาขั้นพื้นฐาน</div>
        ${termLine(d.term, d.year)}
        <div class="f-line c b">${field('รหัสวิชา', d.subj_code, 28)} ${field('ชื่อวิชา', d.subj_name, 50)}
          ${field('ระดับชั้น', 'ปวช. ' + (d.room || ''), 25)} ${field('ครูผู้สอน', d.teacher, 45)}</div>
        <table class="f-table">
          ${cols([6, 8, 6, 15, 12, ...Array(9).fill(3.4), 8.1, 14.3])}
          <thead>
            <tr><th rowspan="2">ลำดับที่</th><th colspan="2">ข้อมูลการอนุญาต</th><th rowspan="2">ชื่อผู้แต่ง</th><th rowspan="2">สำนักพิมพ์</th>
              ${SPEC_HEAD1}<th rowspan="2">ราคา</th><th rowspan="2">เหตุผลที่เลือก</th></tr>
            <tr><th>ลำดับที่</th><th>ปี พ.ศ.</th>${SPEC_HEAD2}</tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
        <div class="f-line f-gap"><u><b>หมายเหตุ</b></u> ลำดับที่เลือกอันดับแรกเป็นหนังสือที่มีความต้องการจัดซื้อ</div>
        <div class="f-line f-flex">กรณีผู้สอนเสนอรายชื่อหนังสือน้อยกว่า 3 เล่ม เนื่องจาก<span class="f-blank f-grow">${esc(d.reason_under3)}</span></div>
        <div class="f-signs">${sign(d.teacher1 || d.teacher, 'ครูผู้สอน')}${sign(d.teacher2, 'ครูผู้สอน')}${sign(d.teacher3, 'ครูผู้สอน')}</div>
        <div class="f-signs">${sign(d.head, 'หัวหน้าแผนกวิชา')}</div>
        ${stamp(when)}`;
    },

    smo2(d, rows, when, start) {
      const first = d.items[0] || {};
      const body = rows.map((it, i) => `
        <tr class="f-row">
          <td class="c">${it ? num(start + i + 1) : ''}</td>
          <td>${esc(it?.subj_name)}</td><td>${esc(it?.author)}</td><td>${esc(it?.publisher)}</td>
          <td class="r nw">${esc(price(it?.price))}</td><td>${esc(it?.teacher)}</td><td></td><td></td>
        </tr>`).join('');
      return `
        ${formNo('แบบ', 2)}
        <div class="f-title">แบบรายงานการเลือกซื้อหนังสือเรียนของสถานศึกษา<br>
          ตามโครงการสนับสนุนค่าใช้จ่ายในการจัดการศึกษาตั้งแต่ระดับอนุบาลจนจบการศึกษาขั้นพื้นฐาน</div>
        ${termLine(first.term, first.year)}
        <div class="f-line c b">${field('แผนกวิชา', d.dept, 50)} ${field('ปวช.ระดับชั้น', first.room, 30)}</div>
        <table class="f-table">
          ${cols([7, 19, 17, 15, 8, 16, 8, 10])}
          <thead>
            <tr><th rowspan="2">วิชาที่</th><th rowspan="2">ชื่อวิชา</th><th rowspan="2">ชื่อผู้แต่ง</th><th rowspan="2">สำนักพิมพ์</th>
              <th rowspan="2">ราคา</th><th rowspan="2">ชื่อครูผู้สอน</th><th colspan="2" class="s">ผลการพิจารณาของ<br>คณะกรรมการ/ภาคี 4 ฝ่าย</th></tr>
            <tr><th class="s">เห็นชอบ</th><th class="s">ไม่เห็นชอบ</th></tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
        <div class="f-line c f-gap">ผู้จัดทำข้อมูล &nbsp;&nbsp; ลงชื่อ${blank('', 55)}หัวหน้าแผนกวิชา</div>
        <div class="f-line c">(${blank(d.head || first.head, 55)})</div>
        <div class="f-line f-flex">ความเห็นคณะกรรมการฯ เพิ่มเติม<span class="f-blank f-grow"></span></div>
        <div class="f-line">ลงชื่อ${blank('', 55)}ประธานกรรมการกลั่นกรองการจัดซื้อหนังสือเรียน</div>
        <div class="f-board">
          <div>(${blank('', 55)})</div>
          <div>กรรมการภาคี 4 ฝ่าย</div>
          <div>${['ผู้แทนชุมชน', 'ผู้แทนครู', 'ผู้แทนผู้ปกครอง', 'ผู้แทนนักเรียน'].map(r => `<div>ลงชื่อ${blank('', 45)}${r}</div>`).join('')}</div>
        </div>
        ${stamp(when)}`;
    },

    smo3(d, rows, when, start) {
      const body = rows.map((it, i) => `
        <tr class="f-row">
          <td class="c">${it ? num(start + i + 1) : ''}</td>
          <td>${esc(it?.subj_name)}</td><td>${esc(it?.author)}</td>
          ${specCells(it)}
          <td class="r nw">${esc(price(it?.price))}</td><td></td><td></td>
        </tr>`).join('');
      return `
        ${formNo('แบบฟอร์ม', 3)}
        <div class="f-title">แบบตรวจรับหนังสือเรียนประจำรายวิชาตามโครงการสนับสนุนค่าใช้จ่ายในการจัดการศึกษาตั้งแต่ระดับอนุบาลจนจบการศึกษาขั้นพื้นฐาน</div>
        ${termLine(d.term, d.year)}
        <div class="f-line c b">${field('สำนักพิมพ์', d.publisher, 110)}</div>
        <table class="f-table">
          ${cols([6, 15, 14, ...Array(9).fill(4.2), 8.2, 9.4, 9.6])}
          <thead>
            <tr><th rowspan="2">ลำดับที่</th><th rowspan="2">ชื่อหนังสือ</th><th rowspan="2">ชื่อผู้แต่ง</th>
              ${SPEC_HEAD1}<th rowspan="2">ราคา</th><th colspan="2">ผลการตรวจรับหนังสือเรียน</th></tr>
            <tr>${SPEC_HEAD2}<th class="n">ตรงตาม<br>คุณสมบัติ</th><th class="n">ไม่ตรงตาม<br>คุณสมบัติ</th></tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
        <div class="f-signs f-right"><div>${sign('', 'ประธาน')}${sign('', 'กรรมการ')}${sign('', 'กรรมการ')}</div></div>
        ${stamp(when)}`;
    },

    smo4(d, rows, when, start) {
      const yn = (it, k) => `<td class="c">${tick(it && it[k] === true)}</td><td class="c">${tick(it && it[k] === false)}</td>`;
      const reasons = [...new Set(d.items.map(it => it.reason).filter(Boolean))].join(' / ');
      const body = rows.map((it, i) => `
        <tr class="f-row">
          <td class="c">${it ? num(start + i + 1) : ''}</td>
          <td>${esc(it?.subj_name)}</td><td>${esc(it?.author)}</td><td>${esc(it?.publisher)}</td>
          <td class="r nw">${esc(price(it?.price))}</td>
          ${yn(it, 'res_match')}${yn(it, 'obj_match')}${yn(it, 'comp_match')}${yn(it, 'cont_match')}
        </tr>`).join('');
      return `
        ${formNo('แบบฟอร์ม', 4)}
        <div class="f-title">แบบรายงานผลการใช้หนังสือเรียนของครูผู้สอน</div>
        ${d.term || d.year ? termLine(d.term, d.year) : ''}
        <table class="f-table">
          ${cols([4, 17, 13, 12, 7, ...Array(8).fill(5.875)])}
          <thead>
            <tr><th rowspan="2">ที่</th><th rowspan="2">ชื่อหนังสือ</th><th rowspan="2">ชื่อผู้แต่ง</th><th rowspan="2">สำนักพิมพ์</th><th rowspan="2">ราคา</th>
              <th colspan="2">ผลลัพธ์การเรียนรู้</th><th colspan="2">จุดประสงค์รายวิชา</th><th colspan="2">สมรรถนะรายวิชา</th>
              <th colspan="2">เนื้อหา สาระสอดคล้องกับคำอธิบายรายวิชา</th></tr>
            <tr>${'<th class="n">ตรง</th><th class="n">ไม่ตรง</th>'.repeat(4)}</tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
        <div class="f-line f-gap">กรณีที่ไม่ตรงให้ระบุ</div>
        <div class="f-line f-flex"><span class="f-blank f-grow">${esc(reasons)}</span></div>
        <div class="f-signs">${sign(d.teacher, '', 'ครูผู้สอน')}${sign(d.head, '', 'หัวหน้าแผนกวิชา')}${sign('', '', 'รองผู้อำนวยการฝ่ายวิชาการ')}</div>
        ${stamp(when)}`;
    }
  };

  function render(type, d, items, fileName) {
    const per = ROWS_PER_PAGE[type];
    const when = nowStamp();
    const pages = chunk(items, per).map((pageItems, p) => forms[type](d, pad(pageItems, per), when, p * per));
    return renderPages(pages, PAGE[type], fileName);
  }

  // วาดหน้า (HTML ของแต่ละหน้า) ย่อตัวอักษรหน้าที่ล้น แล้วเปิดหน้าต่างพิมพ์
  function renderPages(pages, orientation, fileName) {
    const [w, h] = orientation === 'portrait' ? [210, 297] : [297, 210];

    let area = document.getElementById('printArea');
    if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.appendChild(area); }
    let style = document.getElementById('printPageStyle');
    if (!style) { style = document.createElement('style'); style.id = 'printPageStyle'; document.head.appendChild(style); }
    style.textContent = `@page { size: A4 ${orientation}; margin: 0; }`;

    area.innerHTML = pages.map(html => `
      <div class="smo-page" style="width:${w}mm;height:${h}mm;">
        <div class="smo-inner" style="font-size:${BASE_PT}pt;">${html}</div>
      </div>`).join('');

    // วัดขนาดจริงก่อนพิมพ์ (วางไว้นอกจอชั่วคราว) แล้วย่อตัวอักษรของหน้าที่ล้น
    area.classList.add('measuring');
    const imgs = [...area.querySelectorAll('img')].map(img => (img.decode ? img.decode() : Promise.resolve()).catch(() => {}));
    // โหลดฟอนต์ฟอร์ม (ปกติ + หนา) ให้เสร็จก่อนวัดขนาด ไม่งั้นจะวัดจากฟอนต์สำรอง
    const fonts = document.fonts
      ? Promise.all(['400 16pt THSarabunPSK-Form', '700 16pt THSarabunPSK-Form'].map(f => document.fonts.load(f))).then(() => document.fonts.ready).catch(() => {})
      : null;
    const ready = Promise.all([fonts, ...imgs]);
    return ready.then(() => {
      area.querySelectorAll('.smo-page').forEach(page => {
        const inner = page.querySelector('.smo-inner');
        const cs = getComputedStyle(page);
        const room = page.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        for (let pt = BASE_PT; inner.scrollHeight > room && pt > MIN_PT; ) {
          pt -= 0.25;
          inner.style.fontSize = pt + 'pt';
        }
        // ช่องตัวเลข (ราคา/เลขอนุญาต) ไม่ตัดกลางตัวเลข: ถ้ากว้างเกินช่อง ย่อเฉพาะช่องนั้น
        page.querySelectorAll('td.nw').forEach(td => {
          for (let em = 1; td.scrollWidth > td.clientWidth && em > 0.6; ) {
            em -= 0.05;
            td.style.fontSize = em + 'em';
          }
        });
      });
      area.classList.remove('measuring');
      const oldTitle = document.title;
      document.title = fileName;                 // ชื่อไฟล์เริ่มต้นตอน "บันทึกเป็น PDF"
      const done = () => { document.title = oldTitle; area.innerHTML = ''; window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      window.print();
    });
  }

  // ---------- แบบขออนุญาตจัดซื้อ (3 ส่วน: บันทึกข้อความ / บัญชีประมาณการ / แบบขออนุมัติ) ----------
  // จำนวนเงินเป็นตัวอักษร เช่น 1250.5 -> หนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์
  function bahtText(n) {
    const D = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
    const P = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
    const read = s => {   // จำนวนเต็มเป็นข้อความ (รองรับหลักล้านซ้อน)
      s = String(s).replace(/^0+/, '');
      if (!s) return '';
      if (s.length > 6) return read(s.slice(0, -6)) + 'ล้าน' + read(s.slice(-6));
      let out = '';
      [...s].forEach((c, i) => {
        const d = +c, pos = s.length - i - 1;
        if (!d) return;
        if (pos === 0 && d === 1 && s.length > 1) out += 'เอ็ด';
        else if (pos === 1 && d === 2) out += 'ยี่';
        else if (!(pos === 1 && d === 1)) out += D[d];
        out += P[pos];
      });
      return out;
    };
    const v = Math.round((Number(n) || 0) * 100);
    const baht = Math.floor(v / 100), satang = v % 100;
    if (!baht && !satang) return 'ศูนย์บาทถ้วน';
    return (baht ? read(baht) + 'บาท' : '') + (satang ? read(satang) + 'สตางค์' : 'ถ้วน');
  }

  const box = b => (b ? '☑' : '☐');
  const dateLine = () => `<div>วันที่${blank('', 10)}/${blank('', 10)}/${blank('', 12)}</div>`;
  // จุดลงนาม: ลงชื่อ.....(ท้ายบรรทัด) / (ชื่อ) / ตำแหน่ง / วันที่
  const signAt = (name, role, { tail = '', date = true } = {}) => `
    <div class="f-sign">
      <div>ลงชื่อ${blank('', 50)}${esc(tail)}</div>
      <div>(${blank(name, 50)})</div>
      ${role ? `<div>${esc(role)}</div>` : ''}
      ${date ? dateLine() : ''}
    </div>`;
  const COLLEGE = 'วิทยาลัยเกษตรและเทคโนโลยีเพชรบูรณ์';
  const TYPES = ['ซื้อวัสดุ', 'ซื้อครุภัณฑ์', 'จัดจ้าง', 'วัสดุฝึก'];

  const purchasePages = {
    memo(d, s) {
      // ประเภทละบรรทัด มีเส้นให้เขียนรายละเอียด (ตามแบบฟอร์มปรับปรุง 2)
      const typeLine = x => `${box(d.type === x)} ${x === 'วัสดุฝึก' ? 'วัสดุฝึกวิชา' : x}${blank(d.type === x ? d.typeDetail : '', 0)}`;
      return `
        <div style="position:relative;"><img src="assets/garuda.jpg" alt="ตราครุฑ" class="f-garuda"><div class="f-title" style="font-size:1.6em;margin-top:.4em;padding-top:5mm;">บันทึกข้อความ</div></div>
        <div class="c b">(วิธีเฉพาะเจาะจง ข้อ 56 วรรคหนึ่ง (2) (ข) งานซื้อ/จ้าง)</div>
        <div class="f-line"><b>ส่วนราชการ</b> ${COLLEGE}</div>
        <div class="f-line f-flex" style="justify-content:space-between;"><span><b>ที่</b> ${blank(d.docNo, 40)}</span><span><b>วันที่</b> ${blank(d.date, 60)}</span></div>
        <div class="f-line"><b>เรื่อง</b> ขออนุญาตจัดซื้อ/ขอจ้างพัสดุ</div>
        <div class="f-line"><b>เรียน</b> ผู้อำนวยการ${COLLEGE}</div>
        <div class="f-line" style="text-indent:15mm;">${field('ด้วย<b>งาน/แผนกวิชา</b>', d.dept, 50)} ${field('<b>ฝ่าย</b>', d.faction, 40)}</div>
        <div class="f-line f-flex">มีความประสงค์จะขอซื้อ/ขอจ้าง <span class="f-fill">${typeLine('ซื้อวัสดุ')}</span></div>
        <div class="f-line f-flex"><span class="f-fill">${typeLine('ซื้อครุภัณฑ์')}</span></div>
        <div class="f-line f-flex"><span class="f-fill">${typeLine('จัดจ้าง')}</span></div>
        <div class="f-line f-flex"><span class="f-fill">${typeLine('วัสดุฝึก')}</span></div>
        <div class="f-line">ซึ่งได้รับอนุมัติเงินจาก${field('<b>แผนงาน/โครงการ</b>', d.project, 90)}</div>
        <div class="f-line">${field('เพื่อ', d.purpose, 100)} ${field('จำนวน', num(d.items.length), 15)} รายการ</div>
        <div class="f-line">${field('จำนวน', price(d.total), 30)} บาท (${blank(bahtText(d.total), 90)}) รายละเอียดดังแนบ</div>
        <div class="f-line" style="padding-left:25mm;margin-top:.6em;">จึงเรียนมาเพื่อโปรด<br>&nbsp;&nbsp;&nbsp;&nbsp;1. พิจารณาอนุญาต<br>&nbsp;&nbsp;&nbsp;&nbsp;2. ลงนามในใบประมาณการค่าใช้จ่าย/สผ.1</div>
        <div class="f-signs f-right" style="margin-top:1.2em;">${signAt(s.requester, 'ผู้ขออนุญาต/หัวหน้าโครงการ')}</div>
        <div class="f-cols" style="margin-top:1em;">
          <div><div class="b">ความเห็นรองผู้อำนวยการฝ่าย${blank(d.faction, 35)}</div>
            <div class="f-blank" style="width:100%"></div><div class="f-blank" style="width:100%"></div>
            ${signAt(s.vice_dept, '')}</div>
          <div><div class="b">ความเห็นรองผู้อำนวยการฝ่ายยุทธศาสตร์และแผนงาน</div>
            <div class="f-blank" style="width:100%"></div><div class="f-blank" style="width:100%"></div>
            ${signAt(s.vice_plan, '')}</div>
        </div>
        <div style="margin:1em 0 0 35%;">
          <div class="b">ความเห็นผู้อำนวยการ</div>
          <div>☐ ทราบ</div><div>☐ อนุญาต</div><div>☐ มอบงานพัสดุดำเนินการตามระเบียบฯ</div><div>☐ ไม่อนุญาต เพราะ${blank('', 60)}</div>
        </div>
        <div class="f-signs">${signAt(s.director, `ผู้อำนวยการ${COLLEGE}`, { date: false })}</div>`;
    },

    estimate(d, s, rows, start, last) {
      const body = rows.map((it, i) => `
        <tr><td class="c">${it ? num(start + i + 1) : ''}</td><td>${esc(it?.name)}</td>
          <td class="c nw">${it ? num(it.qty) : ''}</td><td class="c">${esc(it?.unit || (it ? 'เล่ม' : ''))}</td><td class="r nw">${esc(price(it?.price))}</td><td class="r nw">${it ? esc(price(it.qty * it.price)) : ''}</td></tr>`).join('');
      return `
        <div class="c b" style="line-height:1.5;">${COLLEGE}<br>บัญชีประมาณการ/ค่าใช้จ่าย<br>รายละเอียดคุณลักษณะพัสดุจะจัดซื้อหรือจ้าง</div>
        <div class="c b">${field('โครงการ', d.project, 80)}</div>
        <table class="f-table f-est" style="margin-top:.5em;">
          ${cols([8, 46, 11, 9, 12, 14])}
          <thead><tr><th>ลำดับที่</th><th>รายการ</th><th>จำนวน</th><th>หน่วย</th><th>ราคา/หน่วย</th><th>รวมเงิน</th></tr></thead>
          <tbody>${body}
            <tr><td></td><td>${last ? `รวมเป็นเงินทั้งสิ้น (${esc(bahtText(d.total))})` : 'ยอดยกไป'}</td><td></td><td></td><td></td>
              <td class="r nw b">${esc(price(last ? d.total : rows.reduce((a, it) => a + (it ? it.qty * it.price : 0), 0)))}</td></tr>
          </tbody>
        </table>
        ${last ? `
        <div class="f-signs" style="margin-top:.8em;">
          ${signAt(s.requester, 'ผู้รับผิดชอบโครงการ')}
          ${signAt(s.vice_dept, `รองผู้อำนวยการฝ่าย${d.faction || '..........'}`)}
          ${signAt(s.supply_head, 'หัวหน้างานพัสดุ')}
        </div>
        <div class="f-signs" style="margin-top:.6em;">
          ${signAt(s.vice_resource, 'รองผู้อำนวยการฝ่ายบริหารทรัพยากร')}
          ${signAt(s.director, `ผู้อำนวยการ${COLLEGE}`, { tail: 'ผู้อนุมัติ' })}
        </div>` : ''}`;
    },

    approve(d, s) {
      const t = TYPES.map(x => `${box(d.type === x)} ${x.replace('ซื้อ', 'จัดซื้อ').replace('จัดจัดซื้อ', 'จัดซื้อ')}`).join(' &nbsp; &nbsp; ');
      const [dd, mm, yy] = (d.date || '').split(' ');
      const dmy = (pre = 'วันที่') => `${pre}${blank(dd, 12)} เดือน${blank(mm, 25)} พ.ศ.${blank(yy, 18)}`;
      const slash = `${blank('', 7)}/${blank('', 7)}/${blank('', 9)}`;
      // (ลงชื่อ).....ตำแหน่ง / (ชื่อ) ../../..
      const sigLine = (no, name, role) => `
        <div class="nw">${no} (ลงชื่อ)${blank('', 32)}${esc(role)}</div>
        <div class="nw" style="padding-left:9mm;">(${blank(name, 40)}) ${slash}</div>`;
      const cm = (n, name, role) => `<div class="nw">${n} ${blank(name, 52)} ${role}</div>`;
      return `
        <div class="f-flex" style="justify-content:space-between;font-size:.8em;align-items:flex-start;">
          <div class="f-box">งานพัสดุ<br>เลขที่${blank('', 25)}<br>วันที่${blank('', 25)}<br>เวลา${blank('', 26)}</div>
          <div class="c b" style="font-size:1.2em;align-self:center;">แบบขออนุมัติเพื่อจัดซื้อ/จัดจ้าง<br>และแบบโครงการฝึกและประมาณการค่าใช้จ่าย/โครงการฝึก</div>
          <div class="f-box c">งานพัฒนายุทธศาสตร์<br>แผนงานและงบประมาณ<br>เลขที่${blank('', 25)}<br>วันที่${blank('', 25)}</div>
        </div>
        <div class="f-line"><b>ส่วนราชการ &nbsp;${COLLEGE}</b></div>
        <div class="f-line f-flex" style="justify-content:space-between;"><span><b>ที่</b> ${blank(d.docNo, 35)}</span><span>${dmy()}</span></div>
        <div class="f-line"><b>เรื่อง &nbsp;ขออนุมัติเพื่อ</b> &nbsp;${t}</div>
        <div class="f-line"><b>เรียน</b> &nbsp;ผู้อำนวยการ${COLLEGE}</div>
        <div class="f-line f-flex" style="padding-left:15mm;">ตามที่วิทยาลัยฯ อนุมัติให้ดำเนินการ/โครงการ<span class="f-fill">${blank(d.project, 0)}</span></div>
        <div class="f-line f-flex">แผนกวิชา/งาน<span class="f-fill">${blank(d.dept, 0)}</span></div>
        <div class="f-line">บัดนี้มีความจำเป็นที่จะต้อง &nbsp;1. ${t}</div>
        <div class="f-line" style="padding-left:43mm;">2. ☐ มีในแผน/โครงการ &nbsp; &nbsp; ☐ ไม่มีในแผน/โครงการ</div>
        <div class="f-line f-flex">${field('ลำดับที่โครงการ', '', 25)} ชื่อโครงการ<span class="f-fill">${blank(d.project, 0)}</span></div>
        <table class="f-table" style="margin:.2em 0;"><thead><tr><th class="n">งบประมาณที่ได้รับจัดสรร</th><th class="n">ใช้จ่ายไปแล้ว</th><th class="n">ใช้จ่ายในครั้งนี้</th><th class="n">งบประมาณคงเหลือ</th></tr></thead>
          <tbody><tr><td>&nbsp;</td><td></td><td class="c nw">${esc(price(d.total))}</td><td></td></tr></tbody></table>
        <div class="f-line">${field('จำนวน', num(d.items.length), 15)} รายการ ${dmy('ในวันที่')} ดังรายละเอียดที่แนบมาพร้อมแล้ว</div>
        <div class="f-line" style="padding-left:25mm;">จึงเรียนมาเพื่อโปรดทราบและพิจารณาสั่งการต่อไป</div>
        <table class="f-grid f-approve">
          <tr><td>
            ${sigLine('<b>(1)</b>', s.requester, 'ผู้รับผิดชอบโครงการ')}
            ${sigLine('<b>(2)</b>', s.dept_supply, 'พัสดุฝ่าย/พัสดุแผนกวิชา')}
            ${sigLine('<b>(3)</b>', s.dept_head, 'หัวหน้างาน/แผนกวิชา')}
            <div class="nw"><b>(4)</b> รองผู้อำนวยการฝ่าย${blank(d.faction, 40)}</div>
            <div class="nw" style="padding-left:9mm;">(ลงชื่อ)${blank('', 40)}</div>
            <div class="nw" style="padding-left:9mm;">(${blank(s.vice_dept, 40)}) ${slash}</div>
          </td><td rowspan="2">
            <div class="b">(7) การพิจารณาของหัวหน้างานพัสดุ</div>
            <div class="f-law">เพื่อโปรดพิจารณาให้ความเห็นชอบตามพระราชบัญญัติการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 ข้อ 56 วรรคหนึ่ง (2) (ข) และระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 ข้อ 22 ข้อ 79 ข้อ 25 (5) และกฎกระทรวงกำหนดวงเงินการจัดซื้อจัดจ้าง โดยวิธีเฉพาะเจาะจง วงเงินการจัดซื้อจัดจ้างที่ไม่ทำข้อตกลงเป็นหนังสือ และวงเงินการจัดซื้อจัดจ้างในการแต่งตั้งผู้ตรวจรับพัสดุ พ.ศ.2560 ข้อ 1 และข้อ 5 จึงรายงานขอจัดซื้อ/จัดจ้าง ดังนี้</div>
            <div class="b">คณะกรรมการจัดซื้อ/จัดจ้าง</div>
            ${cm(1, s.buy_c1, 'ประธานกรรมการ')}${cm(2, s.buy_c2, 'กรรมการ')}${cm(3, s.buy_c3, 'กรรมการ')}
            <div class="b">คณะกรรมการตรวจรับพัสดุ/ตรวจการจ้าง</div>
            ${cm(1, s.chk_c1, 'ประธานกรรมการ')}${cm(2, s.chk_c2, 'กรรมการ')}${cm(3, s.chk_c3, 'กรรมการ')}
            <div class="nw" style="padding-left:12mm;margin-top:.4em;">(ลงชื่อ)${blank('', 40)} หัวหน้างานพัสดุ</div>
            <div class="nw" style="padding-left:20mm;">(${blank(s.supply_head, 40)}) ${slash}</div>
          </td></tr>
          <tr><td rowspan="2">
            <div class="b nw" style="font-size:.93em;">(5) การพิจารณาหัวหน้างานพัฒนายุทธศาสตร์ แผนงานและงบประมาณ</div>
            <div class="nw"><b>สมควรใช้</b> ☐ งบอุดหนุน &nbsp;( ) ปวช. &nbsp;( ) ปวส. &nbsp;( ) โครงการปฏิรูปฯ</div>
            <div class="nw" style="padding-left:15mm;">☐ งบดำเนินงาน &nbsp;( ) ระยะสั้น &nbsp;( )${blank('', 15)}</div>
            <div class="nw" style="padding-left:15mm;">☐ งบรายจ่ายอื่นๆ ( ) ทวิศึกษา</div>
            <div class="nw" style="padding-left:39mm;">( ) โครงการ${blank('', 25)}</div>
            <div class="nw" style="padding-left:15mm;">☐ รายได้สถานศึกษา (บกศ.)</div>
            <div class="f-flex"><b>รหัสงบประมาณ</b><span class="f-fill">${blank('', 0)}</span></div>
            <div class="f-flex"><b>กิจกรรมหลัก</b><span class="f-fill">${blank('', 0)}</span></div>
            <div class="f-flex"><b>แหล่งของเงิน</b><span class="f-fill">${blank('', 0)}</span></div>
            <div class="nw" style="padding-left:6mm;margin-top:.3em;">(ลงชื่อ)${blank('', 30)}หัวหน้างานพัฒนายุทธศาสตร์</div>
            <div class="nw" style="padding-left:9mm;">(${blank(s.plan_head, 34)}) แผนงานและงบประมาณ</div>
            <div class="nw" style="padding-left:24mm;">วันที่ ${slash}</div>
          </td></tr>
          <tr><td>
            <div class="b">(8) ความเห็นรองผู้อำนวยการฝ่ายบริหารทรัพยากร</div>
            <div class="nw">( ) เห็นควรอนุมัติ &nbsp;( ) อื่นๆ (ระบุ)${blank('', 40)}</div>
            <div class="nw" style="padding-left:25mm;margin-top:.3em;">(ลงชื่อ)${blank('', 45)}</div>
            <div class="nw" style="padding-left:30mm;">(${blank(s.vice_resource, 36)}) ${slash}</div>
          </td></tr>
          <tr><td>
            <div class="b">(6) ความเห็นรองผู้อำนวยการฝ่ายยุทธศาสตร์และแผนงาน</div>
            <div class="nw">( ) เห็นควรอนุมัติ &nbsp;( ) อื่นๆ (ระบุ)${blank('', 40)}</div>
            <div class="f-blank" style="width:100%"></div>
            <div class="c" style="margin-top:.6em;">(ลงชื่อ)${blank('', 45)}</div>
            <div class="c">(${blank(s.vice_plan, 45)})</div>
            <div class="c">${slash}</div>
          </td><td>
            <div class="b">(9) ความเห็นผู้อำนวยการ${COLLEGE}</div>
            <div class="nw">( ) อนุมัติ &nbsp;( ) ไม่อนุมัติ เพราะ${blank('', 45)}</div>
            <div class="c" style="margin-top:.6em;">(ลงชื่อ)${blank('', 45)}</div>
            <div class="c">(${blank(s.director, 45)})</div>
            <div class="c">ผู้อำนวยการ${COLLEGE}</div>
            <div class="c">${slash}</div>
          </td></tr>
          <tr><td colspan="2" style="height:1.2em;"></td></tr>
        </table>`;
    }
  };

  const EST_ROWS = 25;   // แถวรายการต่อหน้าในบัญชีประมาณการ
  function printPurchase(d) {
    const s = d.signers || {};
    const parts = chunk(d.items, EST_ROWS);
    const pages = [
      purchasePages.memo(d, s),
      ...parts.map((rows, p) => purchasePages.estimate(d, s, pad(rows, EST_ROWS), p * EST_ROWS, p === parts.length - 1)),
      purchasePages.approve(d, s)
    ];
    const when = nowStamp();
    const foot = '<div class="f-foot">งานพัสดุ วิทยาลัยเกษตรและเทคโนโลยีเพชรบูรณ์</div>' +
      `<div class="f-printed">พิมพ์จากระบบจัดการหนังสือเรียน เมื่อ ${esc(when)}</div>`;
    return renderPages(pages.map(h => h + foot), 'portrait', `ขออนุญาตจัดซื้อ_${d.publisher || d.project || 'หนังสือเรียน'}_${today()}`);
  }

  window.SMOPrint = {
    purchase: printPurchase,
    bahtText,
    smo1: d => render('smo1', d, d.books, `สมอ.1_${d.subj_code || ''}_${d.subj_name}_${d.teacher}_${today()}`),
    smo2: d => render('smo2', d, d.items, `สมอ.2_${d.dept}_${today()}`),
    smo3: d => render('smo3', d, d.items, `สมอ.3_${d.publisher || 'รายงาน'}_${today()}`),
    smo4: d => render('smo4', { ...d, term: d.term ?? d.items[0]?.term, year: d.year ?? d.items[0]?.year },
      d.items, `สมอ.4_${d.teacher}_${today()}`)
  };
})();
