// ---------- Admin: แบบขออนุญาตจัดซื้อ ----------
// รายการจัดซื้อ = หนังสือที่ห้องต่าง ๆ เลือกใน สมอ.2 (รวมเล่มเดียวกันเข้าด้วยกัน จำนวน = นักเรียนรวมของห้องที่เลือก)
// ผู้ลงนามแต่ละจุด + รายละเอียดเอกสาร บันทึกเป็นค่าเริ่มต้นไว้ในตาราง app_settings (key = purchase_defaults)

const BUY_SETTINGS_KEY = 'purchase_defaults';
// ผู้ดำรงตำแหน่ง (ตั้งในแท็บ "ผู้บริหาร / ผู้ลงนาม" เก็บใน app_settings key = signer_positions): [key, ตำแหน่ง, ค่าเริ่มต้น]
const POS_KEY = 'signer_positions';
const POSITIONS = [   // เรียงตามลำดับ: หัวหน้างาน > รองผู้อำนวยการ > ผู้อำนวยการ
  ['plan_head', 'หัวหน้างานพัฒนายุทธศาสตร์ แผนงานและงบประมาณ', 'นายณัฐดนัย กองฝ่าย', 'หัวหน้างาน'],
  ['supply_head', 'หัวหน้างานพัสดุ', 'นางสาวเจนจิรา ต๊ะมา', 'หัวหน้างาน'],
  ['finance_head', 'หัวหน้างานการเงิน', 'นางสาวธนภรณ์ ชายเดชกุล', 'หัวหน้างาน'],
  ['vice_academic', 'รองผู้อำนวยการฝ่ายวิชาการ', 'นางสาวศศิธร ศรีพรม', 'รองผู้อำนวยการ'],
  ['vice_plan', 'รองผู้อำนวยการฝ่ายยุทธศาสตร์และแผนงาน', 'นางมณีกาญจน์ ภักดีสรเดช', 'รองผู้อำนวยการ'],
  ['vice_resource', 'รองผู้อำนวยการฝ่ายบริหารทรัพยากร', 'นายอภิชาติ ชนประชา', 'รองผู้อำนวยการ'],
  ['vice_student', 'รองผู้อำนวยการฝ่ายกิจการนักเรียน นักศึกษา', 'นางพัชรินทร์ อนรรฆพันธ์', 'รองผู้อำนวยการ'],
  ['director', 'ผู้อำนวยการ', 'นายอภิชาติ ชนประชา', 'ผู้อำนวยการ']
];
// ฝ่าย -> ตำแหน่งรองผู้อำนวยการ (ใช้เติมผู้ลงนาม "รองผู้อำนวยการฝ่าย" ให้อัตโนมัติ)
const FACTION_VICE = { 'วิชาการ': 'vice_academic', 'บริหารทรัพยากร': 'vice_resource', 'ยุทธศาสตร์และแผนงาน': 'vice_plan', 'กิจการนักเรียน นักศึกษา': 'vice_student' };
// จุดลงนามที่เปลี่ยนไปตามเรื่อง (เลือกในหน้าจัดซื้อ): [key, ชื่อจุด, ค่าเริ่มต้น, กลุ่ม]
const BUY_SIGNERS = [
  ['requester', 'ผู้ขออนุญาต / ผู้รับผิดชอบโครงการ', '', 'main'],
  ['dept_supply', 'พัสดุฝ่าย / พัสดุแผนกวิชา', '', 'main'],
  ['dept_head', 'หัวหน้าของงาน/แผนกที่เลือก (เติมให้อัตโนมัติ)', '', 'main'],
  ['vice_dept', 'รองผู้อำนวยการฝ่ายที่เลือก (เติมให้อัตโนมัติ)', '', 'main'],
  ['buy_c1', '1. ประธานกรรมการ', 'นางสาวเจนจิรา ต๊ะมา', 'buy'],
  ['buy_c2', '2. กรรมการ', '', 'buy'],
  ['buy_c3', '3. กรรมการ', '', 'buy'],
  ['chk_c1', '1. ประธานกรรมการ', '', 'chk'],
  ['chk_c2', '2. กรรมการ', '', 'chk'],
  ['chk_c3', '3. กรรมการ', '', 'chk']
];
// กล่องในหน้าจอ: [กลุ่ม, หัวข้อ, ไอคอน, ความกว้างกล่อง, ความกว้างช่องในกล่อง]
const BUY_GROUPS = [
  ['main', 'ผู้ลงนามของเรื่องนี้', 'bi-pen', 'col-12', 'col-md-3'],
  ['buy', 'คณะกรรมการจัดซื้อ/จัดจ้าง', 'bi-cart', 'col-md-6', 'col-12'],
  ['chk', 'คณะกรรมการตรวจรับพัสดุ/ตรวจการจ้าง', 'bi-clipboard-check', 'col-md-6', 'col-12']
];
// ฝ่ายของวิทยาลัย (เลือกได้ หรือพิมพ์เพิ่มเองได้)
const FACTIONS = ['วิชาการ', 'บริหารทรัพยากร', 'ยุทธศาสตร์และแผนงาน', 'กิจการนักเรียน นักศึกษา'];
const BUY_FIELD_DEFAULTS = { dept: '', faction: 'วิชาการ', type: 'ซื้อวัสดุ', typeDetail: 'หนังสือเรียน', project: '', purpose: 'จัดซื้อหนังสือเรียนสำหรับนักเรียน' };

let buyItems = [], buySaved = null, buyInited = false;
const buyKey = r => [r.subj_name, r.author, r.publisher, r.price].map(v => String(v ?? '').trim()).join('|');
const fmtBaht = v => Number(v || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function loadPurchase() {
  if (!buyInited) {
    buyInited = true;
    const years = [...new Set([...$('#year option')].map(o => o.value).filter(Boolean))];
    const terms = [...new Set([...$('#term option')].map(o => o.value).filter(Boolean))];
    $('#buyYear').html(years.map(v => `<option>${esc(v)}</option>`).join(''));
    $('#buyTerm').html(terms.map(v => `<option>${esc(v)}</option>`).join(''));
    $('#buyYear, #buyTerm').on('change', loadBuyItems);
    $('#buyPublisher').on('change', renderBuyItems);
    $('#buySearch').on('input', renderBuyItems);
    $('#buyAll').on('change', function () {
      const on = this.checked;
      buyVisible().forEach(it => { it.checked = on; });
      renderBuyItems();
    });
    $('#buyTableBody').on('change input', 'input', function () {
      const it = buyItems[+$(this).closest('tr').data('i')];
      if (this.type === 'checkbox') it.checked = this.checked;
      else it[this.dataset.f] = Math.max(0, num(this.value) ?? 0);
      $(this).closest('tr').find('.buy-sum').text(fmtBaht(it.qty * it.price));
      updateBuySummary();
    });
    // งาน/แผนกวิชา: รายชื่อแผนกวิชาจากระบบ, ฝ่าย: รายการคงที่ ทั้งสองช่องพิมพ์ค่าใหม่เองได้
    const depts = [...$('#exportDept option')].map(o => o.value).filter(Boolean);
    const group = (label, arr) => $('<optgroup>', { label }).append(arr.map(v => new Option(v, v)));
    $('#buyDept').append(group('แผนกวิชา', depts), group('งาน', unitsCache));
    $('#buyFaction').append(FACTIONS.map(f => new Option(f, f)));
    $('.buy-pick').select2({ theme: 'bootstrap-5', tags: true, allowClear: true, placeholder: '- เลือกหรือพิมพ์ -', width: '100%' });
    // เลือกแผนกแล้ว เติมชื่อหัวหน้าแผนกนั้นให้ (จากแท็บ ผู้บริหาร / ผู้ลงนาม > หัวหน้าแผนกวิชา)
    // งานที่มีหัวหน้าอยู่ในผู้ดำรงตำแหน่ง ก็เติมให้เช่นกัน
    const UNIT_HEAD = { 'งานพัสดุ': 'supply_head', 'งานการเงิน': 'finance_head', 'งานพัฒนายุทธศาสตร์ แผนงานและงบประมาณ': 'plan_head' };
    $('#buyDept').on('change', function () {
      const v = $(this).val();
      const head = headOfDept[v] || (UNIT_HEAD[v] && positions?.[UNIT_HEAD[v]]);
      if (head) setSelectValue('.buy-signer[data-key=dept_head]', head);
    });
    // เลือกฝ่ายแล้ว เติมรองผู้อำนวยการฝ่ายนั้นให้ (จากผู้ดำรงตำแหน่ง)
    $('#buyFaction').on('change', function () {
      const vice = positions?.[FACTION_VICE[$(this).val()]];
      if (vice) setSelectValue('.buy-signer[data-key=vice_dept]', vice);
    });
    renderBuySigners();
    await fetchPositions();
    await loadBuyDefaults();   // ตั้งค่าฝ่าย/แผนก แล้วเติมผู้ลงนามตามตำแหน่งต่อ
    renderBuyPosLine();
    // ค่าเริ่มต้นภาคเรียน: ภาคล่าสุดที่มีข้อมูล สมอ.2
    const { data } = await sb.from('smo2').select('term,year').order('id', { ascending: false }).limit(1);
    if (data?.[0]) { $('#buyYear').val(data[0].year); $('#buyTerm').val(data[0].term); }
  }
  await loadBuyItems();
}

async function loadBuyItems() {
  const year = $('#buyYear').val(), term = $('#buyTerm').val();
  $('#buyTableBody').html('<tr><td colspan="8" class="text-center text-muted py-3">กำลังโหลด...</td></tr>');
  try {
    const rows = await fetchAll(() => sb.from('smo2').select('subj_name,author,publisher,price,room').eq('year', year).eq('term', term).order('id'));
    const students = Object.fromEntries(roomsCache.map(r => [r.name, r.student_count || 0]));
    const map = new Map();
    rows.forEach(r => {
      const k = buyKey(r);
      if (!map.has(k)) map.set(k, { subj_name: r.subj_name, author: r.author, publisher: r.publisher, price: Number(r.price) || 0, rooms: new Set() });
      map.get(k).rooms.add(r.room);
    });
    buyItems = [...map.values()]
      .map(it => ({ ...it, rooms: [...it.rooms], qty: [...it.rooms].reduce((a, rm) => a + (students[rm] || 0), 0), checked: false }))
      .sort((a, b) => (a.publisher || '').localeCompare(b.publisher || '', 'th') || (a.subj_name || '').localeCompare(b.subj_name || '', 'th'));
    const pubs = [...new Set(buyItems.map(it => it.publisher).filter(Boolean))];
    const cur = $('#buyPublisher').val();
    $('#buyPublisher').html('<option value="">- ทุกสำนักพิมพ์ -</option>' + pubs.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join(''));
    if (pubs.includes(cur)) $('#buyPublisher').val(cur);
    renderBuyItems();
  } catch (e) { fail(e); }
}

// ยอดนักเรียนของห้อง (จากแท็บ ยอดนักเรียน)
const studentsOf = rm => roomsCache.find(r => r.name === rm)?.student_count || 0;

function buyVisible() {
  const pub = $('#buyPublisher').val(), q = ($('#buySearch').val() || '').trim().toLowerCase();
  return buyItems.filter(it => (!pub || it.publisher === pub) &&
    (!q || `${it.subj_name} ${it.author}`.toLowerCase().includes(q)));
}

function renderBuyItems() {
  const vis = buyVisible();
  if (!vis.length) {
    $('#buyTableBody').html('<tr><td colspan="8" class="text-center text-muted py-3">ไม่พบรายการ สมอ.2 ในภาคเรียนนี้</td></tr>');
  } else {
    $('#buyTableBody').html(vis.map(it => {
      const i = buyItems.indexOf(it);
      return `<tr data-i="${i}">
        <td class="text-center"><input type="checkbox" class="form-check-input"${it.checked ? ' checked' : ''}></td>
        <td>${esc(it.subj_name)}</td><td>${esc(it.author)}</td><td>${esc(it.publisher)}</td>
        <td class="small text-muted" title="จำนวนเล่ม = ยอดนักเรียนของห้องที่เลือกเล่มนี้">${it.rooms.map(rm => `${esc(rm)} (${studentsOf(rm)})`).join('<br>')}</td>
        <td><input type="number" min="0" class="form-control form-control-sm" data-f="qty" value="${it.qty}"></td>
        <td><input type="number" min="0" step="0.01" class="form-control form-control-sm" data-f="price" value="${it.price}"></td>
        <td class="text-end buy-sum">${fmtBaht(it.qty * it.price)}</td></tr>`;
    }).join(''));
  }
  updateBuySummary();
}

function updateBuySummary() {
  const vis = buyVisible();
  $('#buyAll').prop('checked', vis.length > 0 && vis.every(it => it.checked));
  $('#buyTableBody tr[data-i]').each(function () { $(this).toggleClass('table-warning', buyItems[+$(this).data('i')].checked); });
  const sel = buyItems.filter(it => it.checked);
  const total = sel.reduce((a, it) => a + it.qty * it.price, 0);
  $('#buySummary').html(sel.length
    ? `เลือกแล้ว <b>${sel.length}</b> รายการ รวม <b>${fmtBaht(total)}</b> บาท <span class="text-muted">(${esc(SMOPrint.bahtText(total))})</span>`
    : '<span class="text-muted">ยังไม่ได้เลือกรายการ ติ๊กช่องหน้ารายการที่จะจัดซื้อ</span>');
}

// --- ผู้ลงนาม: เลือกจากรายชื่อครู/หัวหน้าแผนก หรือพิมพ์ชื่อใหม่ ---
function renderBuySigners() {
  const names = signerNames();
  const opts = names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
  $('#buySigners').html(BUY_GROUPS.map(([g, title, icon, boxCol, fieldCol]) => `
    <div class="${boxCol}">
      <div class="border rounded p-2 h-100 bg-light">
        <div class="fw-bold small text-success mb-1"><i class="bi ${icon} me-1"></i>${title}</div>
        <div class="row g-2">${BUY_SIGNERS.filter(x => x[3] === g).map(([k, label]) => `
          <div class="${fieldCol}">
            <label class="form-label small mb-0">${esc(label)}</label>
            <select class="form-select form-select-sm buy-signer" data-key="${k}"><option value=""></option>${opts}</select>
          </div>`).join('')}</div>
      </div>
    </div>`).join(''));
  $('.buy-signer').select2({ theme: 'bootstrap-5', tags: true, allowClear: true, placeholder: '- เลือกหรือพิมพ์ชื่อ -', width: '100%' });
}

function setSelectValue(el, v) {
  const $el = $(el);
  if (v && !$el.find('option').filter((_, o) => o.value === v).length) $el.append(new Option(v, v));   // ชื่อที่พิมพ์เอง
  $el.val(v || '').trigger('change');
}

function applyBuyDefaults(saved) {
  const sig = { ...Object.fromEntries(BUY_SIGNERS.map(([k, , def]) => [k, def])), ...(saved?.signers || {}) };
  const fields = { ...BUY_FIELD_DEFAULTS, ...(saved?.fields || {}) };
  $('.buy-signer').each(function () { setSelectValue(this, sig[this.dataset.key]); });
  $('.buy-def').each(function () {
    const v = fields[this.dataset.key] ?? '';
    if ($(this).hasClass('buy-pick')) setSelectValue(this, v); else $(this).val(v);
  });
}

async function loadBuyDefaults() {
  const { data, error } = await sb.from('app_settings').select('value').eq('key', BUY_SETTINGS_KEY).maybeSingle();
  if (error) console.warn('load purchase defaults', error);
  buySaved = data?.value || null;
  applyBuyDefaults(buySaved);
}

const resetBuyDefaults = () => applyBuyDefaults(buySaved);

function readBuyForm() {
  const pick = sel => Object.fromEntries($(sel).map(function () { return [[this.dataset.key, ($(this).val() || '').trim()]]; }).get());
  return { signers: pick('.buy-signer'), fields: pick('.buy-def') };
}

async function saveBuyDefaults() {
  const value = readBuyForm();
  showLoader();
  const { error } = await sb.from('app_settings').upsert({ key: BUY_SETTINGS_KEY, value, updated_at: new Date().toISOString() });
  if (error) return fail(error);
  hideLoader();
  buySaved = value;
  Swal.fire({ icon: 'success', title: 'บันทึกค่าเริ่มต้นแล้ว', text: 'ครั้งต่อไปจะเติมชื่อผู้ลงนามและรายละเอียดเหล่านี้ให้อัตโนมัติ', timer: 2000, showConfirmButton: false });
}

// วันที่จากปฏิทิน (yyyy-mm-dd) -> แบบไทย เช่น 12 ธันวาคม 2569
const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
function thaiDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${+m[3]} ${TH_MONTHS[+m[2] - 1]} ${+m[1] + 543}` : '';
}

function printPurchase() {
  const sel = buyItems.filter(it => it.checked && it.qty > 0);
  if (!sel.length) return Swal.fire({ icon: 'warning', title: 'ยังไม่ได้เลือกรายการ', text: 'ติ๊กเลือกรายการหนังสือที่จะจัดซื้ออย่างน้อย 1 รายการ' });
  const { signers: picked, fields } = readBuyForm();
  const signers = { ...positions, ...picked };
  const pubs = [...new Set(sel.map(it => it.publisher))];
  const items = sel.map(it => ({
    name: `หนังสือ${it.subj_name}${it.author ? ` (${it.author})` : ''}${pubs.length > 1 ? ` สำนักพิมพ์${it.publisher}` : ''}`,
    qty: it.qty, price: it.price
  }));
  return SMOPrint.purchase({
    ...fields, signers, items,
    docNo: $('#buyDocNo').val().trim(), date: thaiDate($('#buyDate').val()),
    publisher: pubs.length === 1 ? pubs[0] : '',
    total: Math.round(sel.reduce((a, it) => a + it.qty * it.price, 0) * 100) / 100
  });
}

// --- ผู้ดำรงตำแหน่ง (แท็บ "ผู้บริหาร / ผู้ลงนาม") ---
let positions = null;
const signerNames = () => [...new Set([...[...$('#teacher option'), ...$('#head option')].map(o => o.value), ...staffCache].filter(Boolean))]
  .sort((a, b) => a.localeCompare(b, 'th'));

async function fetchPositions() {
  const { data, error } = await sb.from('app_settings').select('value').eq('key', POS_KEY).maybeSingle();
  if (error) console.warn('load positions', error);
  positions = { ...Object.fromEntries(POSITIONS.map(([k, , def]) => [k, def])), ...(data?.value || {}) };
  return positions;
}

async function loadPositions() {
  if (!$('#posGrid').children().length) {
    const names = signerNames();
    $('#posGrid').html(POSITIONS.map(([k, label, , group], i) => (i === 0 || POSITIONS[i - 1][3] !== group ? `<div class="col-12 small fw-bold text-secondary mt-2">${group}</div>` : '') + `
      <div class="col-md-4">
        <label class="form-label small mb-0">${esc(label)}</label>
        <select class="form-select form-select-sm pos-signer" data-key="${k}"><option value=""></option>
          ${names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select>
      </div>`).join(''));
    $('.pos-signer').select2({ theme: 'bootstrap-5', tags: true, allowClear: true, placeholder: '- เลือกหรือพิมพ์ชื่อ -', width: '100%' });
  }
  await fetchPositions();
  $('.pos-signer').each(function () { setSelectValue(this, positions[this.dataset.key]); });
}

async function savePositions() {
  const value = Object.fromEntries($('.pos-signer').map(function () { return [[this.dataset.key, ($(this).val() || '').trim()]]; }).get());
  showLoader();
  const { error } = await sb.from('app_settings').upsert({ key: POS_KEY, value, updated_at: new Date().toISOString() });
  if (error) return fail(error);
  hideLoader();
  positions = value;
  renderBuyPosLine();
  Swal.fire({ icon: 'success', title: 'บันทึกผู้ดำรงตำแหน่งแล้ว', timer: 1500, showConfirmButton: false });
}

function renderBuyPosLine() {
  if (!positions) return;
  $('#buyPosLine').html(`<i class="bi bi-award me-1"></i><b>ผู้ลงนามตามตำแหน่ง</b> (ใส่ให้อัตโนมัติ แก้ได้ที่แท็บ "ผู้บริหาร / ผู้ลงนาม"): ` +
    POSITIONS.map(([k, label]) => `${esc(label)} <b>${esc(positions[k] || '-')}</b>`).join(' · '));
}

// เติมชื่อที่เพิ่มใหม่ลงใน dropdown ผู้ลงนามที่สร้างไว้แล้ว (คงค่าที่เลือกอยู่)
function refreshSignerOptions() {
  const names = signerNames();
  $('.pos-signer, .buy-signer').each(function () {
    const have = new Set([...this.options].map(o => o.value));
    names.filter(n => !have.has(n)).forEach(n => this.appendChild(new Option(n, n)));
  });
}

// เพิ่มชื่อบุคลากรอื่น / ผู้บริหาร (ไม่ใช่ครูผู้สอน) จากแท็บ "ผู้บริหาร / ผู้ลงนาม"
async function addStaffName() {
  const { value: name } = await Swal.fire({
    title: 'เพิ่มชื่อใหม่', input: 'text', inputPlaceholder: 'เช่น นายสมชาย ใจดี',
    html: '<small class="text-muted">ใส่คำนำหน้าชื่อด้วย ชื่อนี้จะเลือกได้ในทุกจุดลงนาม</small>',
    showCancelButton: true, confirmButtonText: 'เพิ่ม', cancelButtonText: 'ยกเลิก',
    inputValidator: v => (!v.trim() ? 'กรุณาใส่ชื่อ' : signerNames().includes(v.trim().replace(/\s+/g, ' ')) ? 'มีชื่อนี้ในรายชื่อแล้ว' : undefined)
  });
  if (!name) return;
  const value = name.trim().replace(/\s+/g, ' ');
  showLoader();
  const { error } = await sb.from('options').insert({ kind: 'staff', value, sort: staffCache.length + 1 });
  if (error) return fail(error);
  staffCache = [...staffCache, value];
  refreshSignerOptions();
  hideLoader();
  Swal.fire({ icon: 'success', title: 'เพิ่มชื่อแล้ว', text: 'เลือกชื่อนี้ในตำแหน่งที่ต้องการ แล้วกด "บันทึกผู้ดำรงตำแหน่ง"', timer: 2200, showConfirmButton: false });
}
