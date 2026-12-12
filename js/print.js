// พิมพ์แบบฟอร์ม สมอ.1-4 (บันทึกเป็น PDF ได้จากหน้าต่างพิมพ์ของเบราว์เซอร์)
// วาดเป็นตาราง HTML: ข้อความยาวจะขึ้นบรรทัดใหม่ในช่องเอง และถ้าหน้าล้น จะย่อตัวอักษรของหน้านั้นจนพอดี
(function () {
  const ROWS_PER_PAGE = { smo1: 3, smo2: 13, smo3: 5, smo4: 6 };
  const PAGE = { smo1: 'landscape', smo2: 'portrait', smo3: 'landscape', smo4: 'landscape' };
  const BASE_PT = 12.5;   // ขนาดตัวอักษรปกติ (Sarabun 12.5pt ≈ TH SarabunPSK 16pt)
  const MIN_PT = 8;       // ย่อได้ไม่ต่ำกว่านี้

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const thaiNum = s => String(s ?? '').replace(/\d/g, d => '๐๑๒๓๔๕๖๗๘๙'[d]);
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
  const formNo = (label, n) => `<div class="f-no">${label} สมอ.${thaiNum(n)}</div>`;
  const stamp = s => `<div class="f-stamp">พิมพ์เมื่อ ${esc(s)}</div>`;
  const termLine = (term, year) => `<div class="f-line c b">${field('ภาคเรียนที่', term, 25)} ${field('ปีการศึกษา', year, 25)}</div>`;
  // คอลัมน์ติ๊ก กระดาษ/รูปแบบการพิมพ์/ขนาดรูปเล่ม
  const SPEC = [['paper', 'ปอนด์'], ['paper', 'ถนอมสายตา'], ['paper', 'อาร์ต'], ['print', '1 สี'], ['print', '2 สี'], ['print', '4 สี'],
    ['size', '8 หน้ายก'], ['size', 'A4'], ['size', 'อื่นๆ']];
  const specCells = it => SPEC.map(([k, v]) => `<td class="c">${tick(it && it[k] === v)}</td>`).join('');
  const SPEC_HEAD1 = '<th colspan="3">กระดาษ</th><th colspan="3">รูปแบบการพิมพ์</th><th colspan="3">ขนาดรูปเล่ม</th>';
  const SPEC_HEAD2 = '<th class="s">ปอนด์</th><th class="s">ถนอม<br>สายตา</th><th class="s">อาร์ต</th>' +
    '<th class="s">๑ สี</th><th class="s">๒ สี</th><th class="s">๔ สี</th>' +
    '<th class="s">๘ หน้า<br>ยก</th><th class="s">A๔</th><th class="s">อื่น ๆ</th>';
  const cols = widths => `<colgroup>${widths.map(w => `<col style="width:${w}%">`).join('')}</colgroup>`;

  // ---------- แต่ละแบบฟอร์ม: (ข้อมูล, แถวของหน้านี้, เวลาพิมพ์, ลำดับแถวแรกของหน้า) ----------
  const forms = {
    smo1(d, rows, when) {
      const body = rows.map((b, i) => `
        <tr class="f-row">
          <td class="c">${b ? esc(thaiNum(b.book_no ?? i + 1)) : ''}</td>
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
        <div class="f-line f-flex">กรณีผู้สอนเสนอรายชื่อหนังสือน้อยกว่า ๓ เล่ม เนื่องจาก<span class="f-blank f-grow">${esc(d.reason_under3)}</span></div>
        <div class="f-signs">${sign(d.teacher1 || d.teacher, 'ครูผู้สอน')}${sign(d.teacher2, 'ครูผู้สอน')}${sign(d.teacher3, 'ครูผู้สอน')}</div>
        <div class="f-signs">${sign(d.head, 'หัวหน้าแผนกวิชา')}</div>
        ${stamp(when)}`;
    },

    smo2(d, rows, when, start) {
      const first = d.items[0] || {};
      const body = rows.map((it, i) => `
        <tr class="f-row">
          <td class="c">${it ? thaiNum(start + i + 1) : ''}</td>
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
              <th rowspan="2">ราคา</th><th rowspan="2">ชื่อครูผู้สอน</th><th colspan="2" class="s">ผลการพิจารณาของ<br>คณะกรรมการ/ภาคี ๔ ฝ่าย</th></tr>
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
          <div>กรรมการภาคี ๔ ฝ่าย</div>
          <div>${['ผู้แทนชุมชน', 'ผู้แทนครู', 'ผู้แทนผู้ปกครอง', 'ผู้แทนนักเรียน'].map(r => `<div>ลงชื่อ${blank('', 45)}${r}</div>`).join('')}</div>
        </div>
        ${stamp(when)}`;
    },

    smo3(d, rows, when, start) {
      const body = rows.map((it, i) => `
        <tr class="f-row">
          <td class="c">${it ? thaiNum(start + i + 1) : ''}</td>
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
          <td class="c">${it ? thaiNum(start + i + 1) : ''}</td>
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
    const [w, h] = PAGE[type] === 'portrait' ? [210, 297] : [297, 210];
    const when = nowStamp();

    let area = document.getElementById('printArea');
    if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.appendChild(area); }
    let style = document.getElementById('printPageStyle');
    if (!style) { style = document.createElement('style'); style.id = 'printPageStyle'; document.head.appendChild(style); }
    style.textContent = `@page { size: A4 ${PAGE[type]}; margin: 0; }`;

    area.innerHTML = chunk(items, per).map((pageItems, p) => `
      <div class="smo-page" style="width:${w}mm;height:${h}mm;">
        <div class="smo-inner" style="font-size:${BASE_PT}pt;">${forms[type](d, pad(pageItems, per), when, p * per)}</div>
      </div>`).join('');

    // วัดขนาดจริงก่อนพิมพ์ (วางไว้นอกจอชั่วคราว) แล้วย่อตัวอักษรของหน้าที่ล้น
    area.classList.add('measuring');
    const ready = document.fonts ? document.fonts.ready : Promise.resolve();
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

  window.SMOPrint = {
    smo1: d => render('smo1', d, d.books, `สมอ.1_${d.subj_code || ''}_${d.subj_name}_${d.teacher}_${today()}`),
    smo2: d => render('smo2', d, d.items, `สมอ.2_${d.dept}_${today()}`),
    smo3: d => render('smo3', d, d.items, `สมอ.3_${d.publisher || 'รายงาน'}_${today()}`),
    smo4: d => render('smo4', { ...d, term: d.term ?? d.items[0]?.term, year: d.year ?? d.items[0]?.year },
      d.items, `สมอ.4_${d.teacher}_${today()}`)
  };
})();
