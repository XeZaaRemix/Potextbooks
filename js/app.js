// ระบบ สมอ. : ส่วนติดต่อผู้ใช้ + เชื่อมต่อ Supabase
const sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY);

let bookCount = 0;
let smo2Cache = [], smo3Cache = [], smo4Cache = [], publishersCache = [], roomsCache = [];
let adminSMO1Cache = [], adminSMO2Cache = [], adminSMO3Cache = [], adminSMO4Cache = [];
let isAdminLoggedIn = false;

const PAPERS = ['ปอนด์', 'ถนอมสายตา', 'อาร์ต'];
const PRINTS = ['1 สี', '2 สี', '4 สี'];
const SIZES = ['8 หน้ายก', 'A4', 'อื่นๆ'];
const PAGE_TITLES = {
  smo1: '<i class="bi bi-file-earmark-text me-2"></i>แบบเสนอรายชื่อหนังสือเรียน (สมอ.1)',
  smo2: '<i class="bi bi-file-earmark-spreadsheet me-2"></i>แบบรายงานการเลือกซื้อ (สมอ.2)',
  smo3: '<i class="bi bi-journal-check me-2"></i>แบบตรวจรับหนังสือ (สมอ.3)',
  smo4: '<i class="bi bi-file-person me-2"></i>รายงานผลการใช้หนังสือเรียน (สมอ.4)',
  admin: '<i class="bi bi-shield-lock me-2"></i>ผู้ดูแลระบบ (Admin)'
};

// ---------- helpers ----------
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function showLoader() { $('#loader').css('display', 'flex'); }
function hideLoader() { $('#loader').css('display', 'none'); }
function fail(err) {
  hideLoader();
  console.error(err);
  Swal.fire('เกิดข้อผิดพลาด', esc(err?.message || err), 'error');
}
function newDocId(prefix) { return `${prefix}-${Date.now()}`; }
function num(v) { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isNaN(n) ? null : n; }
const fmtPrice = v => (v === null || v === undefined ? '' : String(v));
const keyOf = it => `${(it.publisher || '').trim()}|${(it.subj_name || '').trim()}|${(it.author || '').trim()}`;
function dedupe(rows) {
  const seen = new Set();
  return rows.filter(r => { const k = keyOf(r); if (seen.has(k)) return false; seen.add(k); return true; });
}

// ดึงข้อมูลทั้งหมด (Supabase ส่งได้ครั้งละ 1000 แถว)
async function fetchAll(build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

// บันทึกแล้วถามเพื่อพิมพ์ / บันทึก PDF
async function savedThenPrint(message, printFn) {
  hideLoader();
  const r = await Swal.fire({
    icon: 'success', title: 'สำเร็จ', html: esc(message) + '<br><small class="text-muted">ในหน้าต่างพิมพ์ ให้เลือก "บันทึกเป็น PDF" (Save as PDF)</small>',
    confirmButtonText: '<i class="bi bi-printer"></i> พิมพ์ / บันทึก PDF', showCancelButton: true, cancelButtonText: 'ปิด'
  });
  if (r.isConfirmed) await printFn();
}

// ---------- กันบันทึกซ้ำ ----------
// เอกสาร 1 ชุด = หลายแถวที่มี doc_id เดียวกัน ลายเซ็น = เนื้อหาทุกแถวเรียงแล้ว (ไม่ขึ้นกับลำดับ)
const norm = v => (v === null || v === undefined ? '' : typeof v === 'number' ? String(v) : String(v).trim().replace(/\s+/g, ' '));
function docSig(rows, fields) {
  return rows.map(r => fields.map(f => norm(r[f])).join('¦')).sort().join('‖');
}
const fmtDate = ts => new Date(ts).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' });

// คืนค่า { identical, sameKeyCount } โดยดูจากเอกสารที่มี key เดียวกัน
async function findExisting(table, filters, fields, rows) {
  // 1) หาเอกสารที่มีแถวตรง key  2) ดึงทุกแถวของเอกสารเหล่านั้นมาเทียบ (เอกสารเก่าบางชุดมีหลายห้องปนกัน)
  const hits = await fetchAll(() => {
    let q = sb.from(table).select('doc_id').order('id');
    for (const [k, v] of Object.entries(filters)) q = (v === null || v === undefined || v === '') ? q.is(k, null) : q.eq(k, v);
    return q;
  });
  const ids = [...new Set(hits.map(h => h.doc_id).filter(Boolean))];
  const existing = [];
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    existing.push(...await fetchAll(() => sb.from(table).select(['doc_id', 'created_at', ...fields].join(',')).in('doc_id', part).order('id')));
  }
  const docs = {};
  existing.forEach(r => (docs[r.doc_id] ||= []).push(r));
  const mine = docSig(rows, fields);
  const identical = Object.values(docs).find(d => docSig(d, fields) === mine);
  return { identical: identical ? identical[0] : null, sameKeyCount: Object.keys(docs).length };
}

// บันทึกเฉพาะเมื่อยังไม่มีข้อมูลเหมือนกันทุกประการ แล้วจึงถามพิมพ์
// sameKeyWarning: ข้อความเตือนเมื่อมีเอกสาร key เดียวกันแต่เนื้อหาต่าง (ไม่ใส่ = บันทึกเลย)
async function saveUnique({ table, filters, fields, rows, label, sameKeyWarning, printFn }) {
  showLoader();
  let found;
  try { found = await findExisting(table, filters, fields, rows); } catch (e) { return fail(e); }
  hideLoader();
  if (found.identical) {
    const r = await Swal.fire({
      icon: 'info', title: 'ข้อมูลนี้บันทึกไว้แล้ว',
      html: `${esc(label)} ชุดนี้บันทึกไว้แล้วเมื่อ <b>${esc(fmtDate(found.identical.created_at))}</b><br>ระบบจะไม่บันทึกซ้ำ แต่พิมพ์ใหม่ได้`,
      confirmButtonText: '<i class="bi bi-printer"></i> พิมพ์ / บันทึก PDF', showCancelButton: true, cancelButtonText: 'ปิด'
    });
    if (r.isConfirmed) await printFn();
    return 'exists';
  }
  if (found.sameKeyCount && sameKeyWarning) {
    const r = await Swal.fire({
      icon: 'warning', title: 'มีข้อมูลชุดนี้อยู่แล้ว', html: sameKeyWarning(found.sameKeyCount),
      confirmButtonText: 'บันทึกเพิ่ม', showCancelButton: true, cancelButtonText: 'ยกเลิก'
    });
    if (!r.isConfirmed) return 'cancelled';
  }
  showLoader();
  const { error } = await sb.from(table).insert(rows);
  if (error) { fail(error); return 'error'; }
  await savedThenPrint(`บันทึกข้อมูล ${label} เรียบร้อยแล้ว`, printFn);
  return 'saved';
}

// ---------- init ----------
$(document).ready(async function () {
  addBookItem();
  $('.select2-init').select2({ theme: 'bootstrap-5' });
  // เลือกชื่อครูแล้วเติมหัวหน้าแผนกให้อัตโนมัติ (ยังเปลี่ยนเองได้)
  $('#teacher').on('change', () => { autoFillHead('#teacher', '#head'); onSMO1TeacherChange(); });
  $('#smo4Teacher').on('change', () => autoFillHead('#smo4Teacher', '#smo4Head'));
  const { data: { session } } = await sb.auth.getSession();
  // เปิดหน้าใหม่: ถ้าไม่ได้ใช้งานเกิน 5 นาทีตั้งแต่ครั้งล่าสุด ให้ออกจากระบบ ไม่ต้องจำการล็อกอินไว้
  if (session && adminIdleMs() > ADMIN_IDLE_MS) await sb.auth.signOut();
  else if (session && await checkIsAdmin()) { isAdminLoggedIn = true; $('#btnLogoutAdmin').show(); touchAdmin(true); }
  loadDropdowns();
});

function showPage(page) {
  $('.page-section').removeClass('active');
  $('.nav-link-item').removeClass('active');
  $(`#page-${page}`).addClass('active');
  $(`.nav-link-item[data-page="${page}"]`).addClass('active');
  $('#topTitle').html(PAGE_TITLES[page]);
}

// ---------- admin auth ----------
async function checkIsAdmin() {
  const { data, error } = await sb.rpc('is_admin');
  return !error && data === true;
}

function clickAdminMenu() {
  if (isAdminLoggedIn) { showPage('admin'); switchAdminTab('smo1'); }
  else $('#adminLoginModal').modal('show');
}

async function submitAdminLogin() {
  const email = $('#adminUser').val().trim();
  const password = $('#adminPass').val();
  showLoader();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) { hideLoader(); return Swal.fire('ข้อผิดพลาด', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง', 'error'); }
  if (!await checkIsAdmin()) {
    await sb.auth.signOut(); hideLoader();
    return Swal.fire('ไม่มีสิทธิ์', 'บัญชีนี้ไม่ได้รับสิทธิ์ผู้ดูแลระบบ', 'error');
  }
  hideLoader();
  isAdminLoggedIn = true;
  touchAdmin(true);
  $('#adminPass').val('');
  $('#adminLoginModal').modal('hide');
  $('#btnLogoutAdmin').show();
  showPage('admin');
  switchAdminTab('smo1');
  Swal.fire({ icon: 'success', title: 'เข้าสู่ระบบสำเร็จ', timer: 1200, showConfirmButton: false });
}

async function adminLogout(auto) {
  await sb.auth.signOut();
  isAdminLoggedIn = false;
  localStorage.removeItem(ADMIN_ACTIVE_KEY);
  $('#btnLogoutAdmin').hide();
  showPage('smo1');
  Swal.fire(auto === true
    ? { icon: 'info', title: 'ออกจากระบบอัตโนมัติ', text: 'ไม่ได้ใช้งานเกิน 5 นาที กรุณาเข้าสู่ระบบใหม่' }
    : { icon: 'info', title: 'ออกจากระบบแล้ว', timer: 1200, showConfirmButton: false });
}

// --- ออกจากระบบ Admin อัตโนมัติเมื่อไม่ได้ใช้งาน 5 นาที (เตือนก่อน 30 วินาที) ---
// เวลาใช้งานล่าสุดเก็บใน localStorage จึงใช้ร่วมกันทุกแท็บของเบราว์เซอร์
const ADMIN_IDLE_MS = 5 * 60 * 1000, ADMIN_WARN_MS = 30 * 1000, ADMIN_ACTIVE_KEY = 'adminLastActive';
let adminWarned = false, lastTouch = 0;
const adminIdleMs = () => Date.now() - (+localStorage.getItem(ADMIN_ACTIVE_KEY) || 0);
function touchAdmin(force) {
  if (!isAdminLoggedIn || (!force && Date.now() - lastTouch < 5000)) return;   // บันทึกไม่เกินทุก 5 วินาที
  lastTouch = Date.now();
  localStorage.setItem(ADMIN_ACTIVE_KEY, lastTouch);
}
['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'].forEach(ev =>
  document.addEventListener(ev, () => touchAdmin(), { passive: true, capture: true }));
setInterval(() => {
  if (!isAdminLoggedIn) return;
  const idle = adminIdleMs();
  if (idle >= ADMIN_IDLE_MS) { adminWarned = false; adminLogout(true); return; }
  if (idle >= ADMIN_IDLE_MS - ADMIN_WARN_MS && !adminWarned) {
    adminWarned = true;
    Swal.fire({ icon: 'warning', title: 'จะออกจากระบบใน 30 วินาที', text: 'เพราะไม่ได้ใช้งานมาเกือบ 5 นาที',
      confirmButtonText: 'ใช้งานต่อ' }).then(() => touchAdmin(true));
  } else if (idle < ADMIN_IDLE_MS - ADMIN_WARN_MS && adminWarned) {
    adminWarned = false;   // มีการใช้งานแล้ว (แท็บนี้หรือแท็บอื่น)
    if (Swal.isVisible() && Swal.getTitle()?.textContent.startsWith('จะออกจากระบบ')) Swal.close();
  }
}, 5000);

// ---------- dropdowns ----------
const loadDropdowns = () => loadDropdownsFor(null);

// only: โหลดเฉพาะประเภทนี้ (null = ทั้งหมด) ตัวเลือก select ที่เกี่ยวข้องดูใน OPT_SELECTS
async function loadDropdownsFor(only) {
  try {
    const [{ data: opts, error: e1 }, { data: rooms, error: e2 }] = await Promise.all([
      sb.from('options').select('kind,value,sort,dept').order('kind').order('sort').order('value'),
      sb.from('rooms').select('name,student_count,sort').order('sort').order('name')
    ]);
    if (e1 || e2) throw e1 || e2;
    // ชื่อเดียวกันอาจมีหลายแถว (คนละแผนก) -> ใน dropdown แสดงครั้งเดียว
    const by = k => [...new Set(opts.filter(o => o.kind === k).map(o => o.value))];
    roomsCache = rooms;
    publishersCache = by('publisher');
    staffCache = by('staff');
    unitsCache = by('unit');
    teacherDept = {};   // ครู -> [แผนกที่สังกัด] (สอนได้หลายแผนก)
    opts.filter(o => o.kind === 'teacher' && o.dept).forEach(o => (teacherDept[o.value] ||= []).push(o.dept));
    headOfDept = Object.fromEntries(opts.filter(o => o.kind === 'head' && o.dept).map(o => [o.dept, o.value]));
    for (const kind of Object.keys(OPT_SELECTS)) {
      if (only && kind !== only) continue;
      const vals = kind === 'room' ? rooms.map(r => r.name) : by(kind);
      OPT_SELECTS[kind].forEach(id => populateSelect(id, vals));
    }
    updatePublisherDropdowns();
    if (!only) applyLatestTerm();
    if (typeof refreshSignerOptions === 'function') refreshSignerOptions();
    hideLoader();
  } catch (e) { fail(e); }
}

let teacherDept = {}, headOfDept = {}, staffCache = [], unitsCache = [];
function autoFillHead(teacherSel, headSel) {
  // เติมให้เฉพาะเมื่อแผนกของครูมีหัวหน้าคนเดียว ถ้าหลายคนให้เลือกเอง
  const heads = [...new Set((teacherDept[$(teacherSel).val()] || []).map(d => headOfDept[d]).filter(Boolean))];
  const head = heads.length === 1 ? heads[0] : null;
  if (head && $(headSel).val() !== head) $(headSel).val(head).trigger('change');
}

function publisherOptions() {
  return '<option value="">- สำนักพิมพ์ -</option>' + publishersCache.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('');
}
function updatePublisherDropdowns() {
  $('.bk-pub').each(function () {
    const cur = $(this).val();
    $(this).html(publisherOptions());
    if (cur) $(this).val(cur);
  });
}
function populateSelect(id, arr) {
  const sel = $(`#${id}`);
  (arr || []).forEach(v => sel.append(`<option value="${esc(v)}">${esc(v)}</option>`));
}
const opts = (arr, ph) => `<option value="">${ph}</option>` + arr.map(v => `<option value="${v}">${v}</option>`).join('');

// ---------- สมอ.1 ----------
function addBookItem() {
  bookCount++;
  $('#bookListContainer').append(`
    <div class="border rounded p-3 mb-3 bg-light book-item" id="book_${bookCount}">
      <div class="d-flex justify-content-between mb-2">
        <strong class="text-success book-title"><i class="bi bi-book"></i> ลำดับที่</strong>
        <button type="button" class="btn btn-sm btn-danger btn-delete-book" onclick="$(this).closest('.book-item').remove(); updateBookNumbers();"><i class="bi bi-trash"></i></button>
      </div>
      <div class="row g-2">
        <div class="col-md-2"><input type="text" class="form-control bk-no" placeholder="ลำดับอนุญาต" required></div>
        <div class="col-md-2"><input type="text" class="form-control bk-year" placeholder="ปี พ.ศ." required></div>
        <div class="col-md-4"><input type="text" class="form-control bk-author" placeholder="ชื่อผู้แต่ง" required></div>
        <div class="col-md-4"><select class="form-select bk-pub" required>${publisherOptions()}</select></div>
        <div class="col-md-3"><select class="form-select bk-paper" required>${opts(PAPERS, '- กระดาษ -')}</select></div>
        <div class="col-md-3"><select class="form-select bk-print" required>${opts(PRINTS, '- รูปแบบพิมพ์ -')}</select></div>
        <div class="col-md-3"><select class="form-select bk-size" required>${opts(SIZES, '- ขนาด -')}</select></div>
        <div class="col-md-3"><input type="number" step="0.01" min="0" class="form-control bk-price" placeholder="ราคา (บาท)" required></div>
      </div>
    </div>`);
  updateBookNumbers();
}

function updateBookNumbers() {
  const items = $('.book-item');
  items.each(function (i) {
    $(this).find('.book-title').html(`<i class="bi bi-book"></i> ลำดับที่ ${i + 1}`);
    $(this).find('.btn-delete-book').toggle(items.length > 1);
  });
  checkBookCount();
}

function checkBookCount() {
  // ระบบเดิม: น้อยกว่า 3 เล่มใส่เหตุผลมาตรฐานให้อัตโนมัติ
  $('#divReasonUnder3').hide();
  $('#reasonUnder3').removeAttr('required').val($('.book-item').length < 3
    ? 'ไม่มีหนังสือตามสำนักมาตรฐานการอาชีวศึกษาและวิชาชีพรับรองจากสำนักพิมพ์อื่นๆ' : '');
}

// --- เลือกครูก่อน: แสดงเอกสาร สมอ.1 เดิมของครูคนนั้น ให้แก้ไขหรือใช้เป็นต้นแบบได้ ---
let mySMO1Docs = [], editingSMO1 = null;

async function onSMO1TeacherChange() {
  const teacher = $('#teacher').val();
  if (editingSMO1 && editingSMO1.teacher !== teacher) { cancelEditSMO1(true); autoFillHead('#teacher', '#head'); }
  $('#smo1Body').toggle(!!teacher);
  if (!teacher) { $('#smo1MyDocs').hide().empty(); return; }
  $('#smo1MyDocs').show().html('<div class="text-muted small">กำลังโหลดเอกสารเดิม...</div>');
  try {
    const rows = await fetchAll(() => sb.from('smo1').select('*').eq('teacher', teacher).order('id', { ascending: false }));
    if ($('#teacher').val() !== teacher) return;   // เปลี่ยนชื่อไปแล้วระหว่างโหลด
    const byDoc = new Map();
    rows.forEach(r => { if (!byDoc.has(r.doc_id)) byDoc.set(r.doc_id, []); byDoc.get(r.doc_id).push(r); });
    mySMO1Docs = [...byDoc.values()].map(books => books.sort((a, b) => (a.book_no ?? 0) - (b.book_no ?? 0)));
    renderMySMO1Docs();
  } catch (e) { $('#smo1MyDocs').html(`<div class="text-danger small">โหลดเอกสารเดิมไม่สำเร็จ: ${esc(e.message || e)}</div>`); }
}

function renderMySMO1Docs() {
  if (!mySMO1Docs.length) {
    return $('#smo1MyDocs').html('<div class="alert alert-light border py-2 small mb-0"><i class="bi bi-info-circle me-1"></i>ยังไม่มีแบบเสนอที่เคยบันทึกไว้ กรอกแบบเสนอใหม่ด้านล่างได้เลย</div>');
  }
  $('#smo1MyDocs').html(`
    <div class="fw-bold mb-2">แบบเสนอที่เคยบันทึกไว้ (${mySMO1Docs.length} ชุด) <span class="fw-normal text-muted small">กด "แก้ไข" เพื่อแก้ชุดเดิม หรือ "ใช้ซ้ำ" เพื่อสร้างชุดใหม่จากข้อมูลเดิม เช่น วิชาเดิมแต่คนละห้องหรือคนละภาคเรียน</span></div>
    <div class="table-responsive" style="max-height:280px;overflow:auto;">
      <table class="table table-sm table-bordered table-hover align-middle mb-0" style="font-size:13px;">
        <thead class="table-success text-center"><tr><th>ภาค/ปี</th><th>วิชา</th><th>ห้อง</th><th>เล่ม</th><th>บันทึกเมื่อ</th><th style="min-width:230px;">จัดการ</th></tr></thead>
        <tbody>${mySMO1Docs.map((books, i) => { const r = books[0]; return `
          <tr${editingSMO1?.doc_id === r.doc_id ? ' class="table-warning"' : ''}>
            <td class="text-center">${esc(r.term)}/${esc(r.year)}</td>
            <td>${esc(r.subj_code)} ${esc(r.subj_name)}</td><td>${esc(r.room)}</td>
            <td class="text-center">${books.length}</td><td class="text-nowrap">${esc(fmtDate(r.created_at))}</td>
            <td class="text-center text-nowrap">
              <button type="button" class="btn btn-sm btn-warning" onclick="loadSMO1Doc(${i}, 'edit')"><i class="bi bi-pencil-square"></i> แก้ไข</button>
              <button type="button" class="btn btn-sm btn-outline-success" onclick="loadSMO1Doc(${i}, 'copy')"><i class="bi bi-files"></i> ใช้ซ้ำ</button>
              <button type="button" class="btn btn-sm btn-outline-danger" onclick="SMOPrint.smo1({ ...mySMO1Docs[${i}][0], books: mySMO1Docs[${i}] })"><i class="bi bi-file-earmark-pdf"></i></button>
            </td>
          </tr>`; }).join('')}</tbody>
      </table>
    </div>`);
}

function loadSMO1Doc(i, mode) {
  const books = mySMO1Docs[i], r = books[0];
  $('#term').val(r.term); $('#year').val(r.year);
  $('#subjCode').val(r.subj_code); $('#subjName').val(r.subj_name);
  $('#room').val(r.room).trigger('change');
  $('#reason').val(r.reason || '');
  $('#teacher2').val(r.teacher2 || ''); $('#teacher3').val(r.teacher3 || '');
  $('#bookListContainer').empty(); bookCount = 0;
  books.forEach(b => {
    addBookItem();
    const el = $('.book-item').last();
    el.find('.bk-no').val(b.perm_no || ''); el.find('.bk-year').val(b.perm_year || '');
    el.find('.bk-author').val(b.author || ''); el.find('.bk-pub').val(b.publisher || '');
    el.find('.bk-paper').val(b.paper || ''); el.find('.bk-print').val(b.print || ''); el.find('.bk-size').val(b.size || '');
    el.find('.bk-price').val(b.price ?? '');
  });
  if (r.reason_under3) $('#reasonUnder3').val(r.reason_under3);
  $('#head').val(r.head || '').trigger('change');
  editingSMO1 = mode === 'edit' ? { doc_id: r.doc_id, teacher: r.teacher } : null;
  $('#smo1EditBanner').toggleClass('d-none', !editingSMO1);
  $('#smo1EditLabel').text(editingSMO1 ? `${r.subj_code} ${r.subj_name} (${r.room}) ภาค ${r.term}/${r.year}` : '');
  $('#btnSubmitSMO1').html(editingSMO1
    ? '<i class="bi bi-save me-1"></i> บันทึกการแก้ไขและสร้าง สมอ.1'
    : '<i class="bi bi-save me-1"></i> บันทึกข้อมูลและสร้าง สมอ.1');
  renderMySMO1Docs();
  if (mode === 'copy') Swal.fire({ icon: 'info', title: 'คัดลอกข้อมูลแล้ว', text: 'แก้ไขส่วนที่ต่าง (เช่น ห้อง ภาคเรียน) แล้วกดบันทึกเป็นชุดใหม่', timer: 2500, showConfirmButton: false });
  document.getElementById('smo1Body').scrollIntoView({ behavior: 'smooth' });
}

// ล้างฟอร์ม (คงชื่อครูและปี/ภาคเรียนไว้ จะได้ทำชุดต่อไปได้ทันที)
function resetSMO1Form() {
  const teacher = $('#teacher').val(), year = $('#year').val(), term = $('#term').val();
  document.getElementById('formSMO1').reset();
  $('#room, #head').val('').trigger('change');
  $('#teacher').val(teacher).trigger('change.select2');
  $('#year').val(year); $('#term').val(term);   // คงปี/ภาคเรียนไว้ (ค่าเริ่มต้น = ภาคเรียนล่าสุด)
  $('#bookListContainer').empty();
  bookCount = 0;
  addBookItem();
  editingSMO1 = null;
  $('#smo1EditBanner').addClass('d-none');
  $('#btnSubmitSMO1').html('<i class="bi bi-save me-1"></i> บันทึกข้อมูลและสร้าง สมอ.1');
}

function cancelEditSMO1(silent) {
  resetSMO1Form();
  if (!silent) renderMySMO1Docs();
}

async function submitSMO1() {
  const room = $('#room').val();
  const head = {
    doc_id: editingSMO1 ? editingSMO1.doc_id : newDocId('SMO1'), term: $('#term').val(), year: $('#year').val(), subj_code: $('#subjCode').val().trim(),
    subj_name: $('#subjName').val().trim(), level: 'ปวช.', room, teacher: $('#teacher').val(),
    student_count: roomsCache.find(r => r.name === room)?.student_count ?? null,
    reason: $('#reason').val().trim(), reason_under3: $('#reasonUnder3').val() || null,
    teacher1: $('#teacher').val(), teacher2: $('#teacher2').val().trim() || null, teacher3: $('#teacher3').val().trim() || null,
    head: $('#head').val()
  };
  const books = $('.book-item').map(function (i) {
    return {
      book_no: i + 1, perm_no: $(this).find('.bk-no').val().trim(), perm_year: $(this).find('.bk-year').val().trim(),
      author: $(this).find('.bk-author').val().trim(), publisher: $(this).find('.bk-pub').val(),
      paper: $(this).find('.bk-paper').val(), print: $(this).find('.bk-print').val(), size: $(this).find('.bk-size').val(),
      price: num($(this).find('.bk-price').val())
    };
  }).get();
  if (editingSMO1) {
    const ok = await Swal.fire({
      icon: 'question', title: 'บันทึกการแก้ไข?', html: 'ข้อมูลชุดเดิมจะถูกแทนที่ด้วยข้อมูลนี้<br><small class="text-muted">ระบบเก็บชุดเดิมไว้สำรอง Admin กู้คืนได้</small>',
      showCancelButton: true, confirmButtonText: 'บันทึก', cancelButtonText: 'ยกเลิก'
    });
    if (!ok.isConfirmed) return;
    showLoader();
    const { error } = await sb.rpc('replace_smo1_doc', { p_doc_id: head.doc_id, p_rows: books.map(b => ({ ...head, ...b })) });
    if (error) return fail(error);
    hideLoader();
    await savedThenPrint('บันทึกการแก้ไข สมอ.1 เรียบร้อยแล้ว', () => SMOPrint.smo1({ ...head, books }));
    resetSMO1Form();
    onSMO1TeacherChange();
    return;
  }
  const status = await saveUnique({
    table: 'smo1', label: 'สมอ.1',
    filters: { term: head.term, year: head.year, subj_code: head.subj_code, room: head.room },
    fields: ['teacher', 'head', 'reason', 'teacher2', 'teacher3', 'book_no', 'perm_no', 'perm_year', 'author', 'publisher', 'paper', 'print', 'size', 'price'],
    rows: books.map(b => ({ ...head, ...b })),
    sameKeyWarning: n => `วิชา <b>${esc(head.subj_code)} ${esc(head.subj_name)}</b> ห้อง <b>${esc(room)}</b> ภาคเรียน ${esc(head.term)}/${esc(head.year)}<br>มีแบบเสนอแล้ว ${n} ชุด (เนื้อหาต่างจากชุดนี้)<br>ต้องการบันทึกเพิ่มอีกชุดหรือไม่?`,
    printFn: () => SMOPrint.smo1({ ...head, books })
  });
  if (status !== 'saved' && status !== 'exists') return;
  resetSMO1Form();
  onSMO1TeacherChange();
}

// ---------- สมอ.2 ----------
// ค่าเริ่มต้นของปี/ภาคเรียนทุกหน้า: ภาคเรียนล่าสุดที่มีข้อมูล สมอ.1 (ช่องที่ผู้ใช้เลือกไว้แล้วไม่ถูกเปลี่ยน)
const TERM_PAIRS = [['term', 'year'], ['smo2Term', 'smo2Year'], ['smo3Term', 'smo3Year'], ['smo4Term', 'smo4Year'],
  ['adminFilterSMO3Term', 'adminFilterSMO3Year'], ['trackTerm', 'trackYear']];
let latestTerm = null;
async function applyLatestTerm() {
  if (!latestTerm) {
    const { data } = await sb.from('smo1').select('term,year').order('id', { ascending: false }).limit(1);
    if (!data?.[0]) return;
    latestTerm = data[0];
  }
  TERM_PAIRS.forEach(([t, y]) => {
    if ($('#' + t).val() || $('#' + y).val()) return;
    $('#' + y).val(String(latestTerm.year)).trigger('change.select2');
    $('#' + t).val(String(latestTerm.term)).trigger('change.select2');
  });
}

async function loadSMO2Data() {
  const room = $('#filterRoom').val(), term = $('#smo2Term').val(), year = $('#smo2Year').val();
  if (!term || !year) return Swal.fire('แจ้งเตือน', 'กรุณาเลือกปีการศึกษาและภาคเรียน', 'warning');
  showLoader();
  try {
    const rows = await fetchAll(() => {
      let q = sb.from('smo1').select('doc_id,term,year,room,subj_code,subj_name,author,publisher,price,teacher,head')
        .eq('book_no', 1).eq('term', term).eq('year', year).order('id');
      return room ? q.eq('room', room) : q;
    });
    const seen = new Set();
    smo2Cache = rows.filter(r => !seen.has(r.doc_id) && seen.add(r.doc_id));
    hideLoader();
    const tbody = $('#smo2TableBody').empty();
    if (!smo2Cache.length) {
      tbody.html('<tr><td colspan="7" class="text-center text-muted">ไม่พบข้อมูล</td></tr>');
      return $('#btnExportSMO2').hide();
    }
    smo2Cache.forEach((it, i) => tbody.append(`<tr>
      <td class="text-center"><input class="form-check-input smo2-check" type="checkbox" value="${i}" checked></td>
      <td>${esc(it.subj_code)}</td><td>${esc(it.subj_name)}</td><td>${esc(it.author)}</td><td>${esc(it.publisher)}</td><td>${esc(fmtPrice(it.price))}</td><td>${esc(it.teacher)}</td>
    </tr>`));
    $('#checkAllSMO2').prop('checked', true);
    $('#btnExportSMO2').show();
  } catch (e) { fail(e); }
}

async function saveAndPrintSMO2(dept, items) {
  const doc_id = newDocId('SMO2');
  const first = items[0];
  await saveUnique({
    table: 'smo2', label: 'สมอ.2',
    filters: { term: first.term, year: first.year, room: first.room, dept },
    fields: ['room', 'subj_name', 'author', 'publisher', 'price', 'teacher', 'head'],
    rows: items.map((it, i) => ({
      doc_id, term: it.term, year: it.year, dept, level: 'ปวช.', room: it.room, seq: i + 1,
      subj_name: it.subj_name, author: it.author, publisher: it.publisher, price: it.price, teacher: it.teacher, head: it.head
    })),
    printFn: () => SMOPrint.smo2({ dept, items })
  });
}

function exportSMO2() {
  const dept = $('#exportDept').val();
  if (!dept) return Swal.fire('แจ้งเตือน', 'กรุณาระบุแผนกก่อนออกเอกสาร', 'warning');
  const items = $('.smo2-check:checked').map(function () { return smo2Cache[$(this).val()]; }).get();
  if (!items.length) return Swal.fire('แจ้งเตือน', 'กรุณาเลือกรายวิชาอย่างน้อย 1 รายการ', 'warning');
  saveAndPrintSMO2(dept, items);
}

// ---------- สมอ.3 ----------
const printDetail = it => `
  <div style="font-size: 12px; white-space: nowrap;">
    <span class="text-muted">กระดาษ:</span> <span class="fw-bold text-dark me-2">${esc(it.paper || '-')}</span>
    <span class="text-muted">| พิมพ์:</span> <span class="fw-bold text-dark me-2">${esc(it.print || '-')}</span>
    <span class="text-muted">| ขนาด:</span> <span class="fw-bold text-dark">${esc(it.size || '-')}</span>
  </div>`;

async function loadSMO3Data() {
  const term = $('#smo3Term').val(), year = $('#smo3Year').val(), publisher = $('#smo3Publisher').val();
  if (!term || !year || !publisher) return Swal.fire('แจ้งเตือน', 'กรุณาเลือก ปีการศึกษา, ภาคเรียน และ สำนักพิมพ์ ให้ครบถ้วน', 'warning');
  showLoader();
  try {
    const rows = await fetchAll(() => sb.from('smo1').select('doc_id,subj_name,author,publisher,paper,print,size,price')
      .eq('term', term).eq('year', year).eq('publisher', publisher).order('id'));
    smo3Cache = dedupe(rows);
    hideLoader();
    const tbody = $('#smo3TableBody').empty();
    if (!smo3Cache.length) {
      tbody.html('<tr><td colspan="5" class="text-center text-muted">ไม่พบข้อมูล</td></tr>');
      return $('#btnExportSMO3').hide();
    }
    smo3Cache.forEach((it, i) => tbody.append(`<tr>
      <td class="text-center align-middle"><input class="form-check-input smo3-check" type="checkbox" value="${i}" checked></td>
      <td class="align-middle">${esc(it.subj_name)}</td><td class="align-middle">${esc(it.author)}</td>
      <td class="align-middle">${printDetail(it)}</td><td class="align-middle">${esc(fmtPrice(it.price))}</td>
    </tr>`));
    $('#checkAllSMO3').prop('checked', true);
    $('#btnExportSMO3').show();
  } catch (e) { fail(e); }
}

async function saveAndPrintSMO3(term, year, publisher, items) {
  const doc_id = newDocId('SMO3');
  await saveUnique({
    table: 'smo3', label: 'สมอ.3',
    filters: { term, year, publisher },
    fields: ['subj_name', 'author', 'paper', 'print', 'size', 'price'],
    rows: items.map(it => ({
      doc_id, term, year, publisher, subj_name: it.subj_name, author: it.author,
      paper: it.paper, print: it.print, size: it.size, price: it.price
    })),
    printFn: () => SMOPrint.smo3({ term, year, publisher, items })
  });
}

function exportSMO3() {
  const items = $('.smo3-check:checked').map(function () { return smo3Cache[$(this).val()]; }).get();
  if (!items.length) return Swal.fire('แจ้งเตือน', 'กรุณาเลือกรายวิชาอย่างน้อย 1 รายการ', 'warning');
  saveAndPrintSMO3($('#smo3Term').val(), $('#smo3Year').val(), $('#smo3Publisher').val(), items);
}

// ---------- สมอ.4 ----------
function checkReasonSMO4() {
  const anyNo = $('#smo4TableBody input[type="radio"][value="0"]:checked').length > 0;
  $('#smo4ReasonAll').prop('disabled', !anyNo);
  if (!anyNo) $('#smo4ReasonAll').val('');
}

async function loadSMO4Data() {
  const term = $('#smo4Term').val(), year = $('#smo4Year').val(), teacher = $('#smo4Teacher').val();
  if (!term || !year || !teacher) return Swal.fire('แจ้งเตือน', 'กรุณาเลือก ปีการศึกษา, ภาคเรียน และ ครูผู้สอน ให้ครบถ้วน', 'warning');
  showLoader();
  try {
    const rows = await fetchAll(() => sb.from('smo1').select('subj_name,author,publisher,price')
      .eq('term', term).eq('year', year).eq('teacher', teacher).order('id'));
    smo4Cache = dedupe(rows);
    hideLoader();
    const tbody = $('#smo4TableBody').empty();
    if (!smo4Cache.length) {
      tbody.html('<tr><td colspan="6" class="text-center text-muted">ไม่พบข้อมูล</td></tr>');
      return $('#smo4Footer').hide();
    }
    const radios = (name) => `
      <label><input type="radio" name="${name}" value="1" onchange="checkReasonSMO4()" checked> ตรง</label><br>
      <label><input type="radio" name="${name}" value="0" onchange="checkReasonSMO4()"> ไม่ตรง</label>`;
    smo4Cache.forEach((it, i) => tbody.append(`<tr>
      <td class="fw-bold text-success">${esc(it.subj_name)}<br><span class="text-muted fw-normal" style="font-size:11px;">${esc(it.author)}</span></td>
      <td>${esc(it.publisher)}</td>
      <td>${radios('res_' + i)}</td><td>${radios('obj_' + i)}</td><td>${radios('comp_' + i)}</td><td>${radios('cont_' + i)}</td>
    </tr>`));
    $('#smo4ReasonAll').prop('disabled', true).val('');
    $('#smo4Footer').show();
  } catch (e) { fail(e); }
}

async function saveAndPrintSMO4(teacher, head, term, year, items) {
  const doc_id = newDocId('SMO4');
  await saveUnique({
    table: 'smo4', label: 'สมอ.4',
    filters: { teacher, term, year },
    fields: ['subj_name', 'author', 'publisher', 'price', 'res_match', 'obj_match', 'comp_match', 'cont_match', 'head', 'reason'],
    rows: items.map(it => ({
      doc_id, term, year, subj_name: it.subj_name, author: it.author, publisher: it.publisher, price: it.price,
      res_match: it.res_match, obj_match: it.obj_match, comp_match: it.comp_match, cont_match: it.cont_match,
      teacher, head, reason: it.reason || null
    })),
    sameKeyWarning: n => `ครู <b>${esc(teacher)}</b> ภาคเรียน ${esc(term)}/${esc(year)} มีรายงาน สมอ.4 แล้ว ${n} ชุด (ผลประเมินต่างจากชุดนี้)<br>ต้องการบันทึกเพิ่มอีกชุดหรือไม่?`,
    printFn: () => SMOPrint.smo4({ teacher, head, items })
  });
}

function exportSMO4() {
  const teacher = $('#smo4Teacher').val(), head = $('#smo4Head').val();
  if (!head) return Swal.fire('แจ้งเตือน', 'กรุณาเลือก หัวหน้าแผนก ก่อนบันทึกข้อมูล', 'warning');
  const reason = $('#smo4ReasonAll').val().trim();
  const anyNo = $('#smo4TableBody input[type="radio"][value="0"]:checked').length > 0;
  if (anyNo && !reason) return Swal.fire('ข้อมูลไม่ครบถ้วน', 'เนื่องจากมีรายการที่เลือก "ไม่ตรง" กรุณาระบุ "เหตุผลรวม" ในช่องด้านล่างก่อนบันทึก', 'warning');
  const yes = (n, i) => $(`input[name="${n}_${i}"]:checked`).val() === '1';
  const items = smo4Cache.map((it, i) => ({
    ...it, res_match: yes('res', i), obj_match: yes('obj', i), comp_match: yes('comp', i), cont_match: yes('cont', i), reason
  }));
  saveAndPrintSMO4(teacher, head, $('#smo4Term').val(), $('#smo4Year').val(), items);
}

// ==================== ADMIN ====================
function switchAdminTab(tab) {
  $('#adminTabs .nav-link').removeClass('active');
  $(`#adminTabs .nav-link[data-tab="${tab}"]`).addClass('active');
  $('.admin-sub-page').hide();
  // แท็บ "หัวหน้าแผนก" ใช้หน้าจัดการรายชื่อเดียวกัน แต่ล็อกประเภทไว้ที่หัวหน้าแผนก
  if (tab === 'heads' || tab === 'opts') {
    $('#optKindWrap').toggle(tab === 'opts');
    $('#posCard, #headListTitle').toggle(tab === 'heads');
    if (tab === 'heads') { $('#optKind').val('head'); loadPositions(); }
    tab = 'opts';
  }
  $(`#admin-sub-${tab}`).show();
  ({ smo1: loadAdminSMO1All, smo2: loadAdminSMO2All, smo3: loadAdminSMO3All, smo4: loadAdminSMO4All, opts: loadOptionsAdmin, track: loadTracking, buy: loadPurchase, students: loadStudentCounts })[tab]();
}

// --- ติดตามการส่ง สมอ.1 (และ สมอ.4) ต่อภาคเรียน ---
let trackData = null, trackView = 'teacher';

async function loadTracking() {
  // ค่าเริ่มต้น: ภาคเรียน/ปีล่าสุดที่มีข้อมูล สมอ.1
  if (!$('#trackTerm').val() || !$('#trackYear').val()) {
    const { data } = await sb.from('smo1').select('term,year').order('id', { ascending: false }).limit(1);
    if (data?.[0]) { $('#trackTerm').val(data[0].term); $('#trackYear').val(data[0].year); }
  }
  const term = $('#trackTerm').val(), year = $('#trackYear').val();
  if (!term || !year) return;
  showLoader();
  try {
    const [smo1, smo4, teachers] = await Promise.all([
      fetchAll(() => sb.from('smo1').select('doc_id,subj_code,room,teacher').eq('term', term).eq('year', year).order('id')),
      fetchAll(() => sb.from('smo4').select('doc_id,teacher').eq('term', term).eq('year', year).order('id')),
      sb.from('options').select('value').eq('kind', 'teacher').order('sort').order('value')
    ]);
    if (teachers.error) throw teachers.error;
    trackData = { term, year, smo1, smo4, teachers: [...new Set(teachers.data.map(t => t.value))] };
    hideLoader();
    renderTracking();
  } catch (e) { fail(e); }
}

function setTrackView(v) {
  trackView = v;
  $('#trackViewTeacher').toggleClass('active', v === 'teacher');
  $('#trackViewRoom').toggleClass('active', v === 'room');
  renderTracking();
}

function renderTracking() {
  if (!trackData) return;
  const { smo1, smo4, teachers } = trackData;
  const uniq = arr => new Set(arr.filter(Boolean)).size;
  const byTeacher = {};
  const t = name => byTeacher[name] ??= { docs: new Set(), subj: new Set(), rooms: new Set(), smo4: 0 };
  smo1.forEach(r => { const x = t(r.teacher); x.docs.add(r.doc_id); x.subj.add(r.subj_code); x.rooms.add(r.room); });
  smo4.forEach(r => t(r.teacher).smo4++);
  // ครูในรายชื่อ + ครูที่มีข้อมูลแต่ไม่อยู่ในรายชื่อแล้ว
  const names = [...teachers, ...Object.keys(byTeacher).filter(n => n !== 'undefined' && n !== 'null' && !teachers.includes(n))];
  const sent = names.filter(n => byTeacher[n]?.docs.size);
  const roomsWith = new Set(smo1.map(r => r.room));
  const roomsMissing = roomsCache.filter(r => !roomsWith.has(r.name));

  $('#trackSummary').html(`
    <div class="row g-2 text-center">
      <div class="col-md-3"><div class="border rounded p-2 bg-white"><div class="fs-4 fw-bold text-success">${sent.length} / ${names.length}</div><small>ครูที่ส่ง สมอ.1 แล้ว</small></div></div>
      <div class="col-md-3"><div class="border rounded p-2 bg-white"><div class="fs-4 fw-bold text-danger">${names.length - sent.length}</div><small>ครูที่ยังไม่ส่ง</small></div></div>
      <div class="col-md-3"><div class="border rounded p-2 bg-white"><div class="fs-4 fw-bold">${roomsWith.size} / ${roomsCache.length}</div><small>ห้องที่มีข้อมูล สมอ.1</small></div></div>
      <div class="col-md-3"><div class="border rounded p-2 bg-white"><div class="fs-4 fw-bold">${uniq(smo1.map(r => r.subj_code))}</div><small>รายวิชาที่เสนอ</small></div></div>
    </div>`);

  if (trackView === 'teacher') {
    $('#trackHead').html('<tr><th>#</th><th>ครูผู้สอน</th><th>สถานะ</th><th>เอกสาร สมอ.1</th><th>วิชา</th><th>ห้อง</th><th>สมอ.4 (เล่ม)</th></tr>');
    const sorted = [...names].sort((a, b) => (byTeacher[a]?.docs.size ? 1 : 0) - (byTeacher[b]?.docs.size ? 1 : 0));
    $('#trackBody').html(sorted.map((n, i) => {
      const x = byTeacher[n], ok = x?.docs.size;
      return `<tr class="${ok ? '' : 'table-danger'}">
        <td class="text-center">${i + 1}</td>
        <td>${esc(n)}${teachers.includes(n) ? '' : ' <span class="badge bg-secondary">ไม่อยู่ในรายชื่อ</span>'}</td>
        <td class="text-center">${ok ? '<span class="badge bg-success">ส่งแล้ว</span>' : '<span class="badge bg-danger">ยังไม่ส่ง</span>'}</td>
        <td class="text-center">${x?.docs.size || '-'}</td><td class="text-center">${x?.subj.size || '-'}</td>
        <td>${x ? esc([...x.rooms].filter(Boolean).join(', ')) : ''}</td>
        <td class="text-center">${x?.smo4 || '-'}</td></tr>`;
    }).join(''));
  } else {
    $('#trackHead').html('<tr><th>#</th><th>ห้อง</th><th>สถานะ</th><th>วิชา</th><th>ครูผู้สอน</th></tr>');
    const sorted = [...roomsMissing, ...roomsCache.filter(r => roomsWith.has(r.name))];
    $('#trackBody').html(sorted.map((r, i) => {
      const rows = smo1.filter(x => x.room === r.name), ok = rows.length;
      return `<tr class="${ok ? '' : 'table-danger'}">
        <td class="text-center">${i + 1}</td><td>${esc(r.name)}</td>
        <td class="text-center">${ok ? '<span class="badge bg-success">มีข้อมูล</span>' : '<span class="badge bg-danger">ยังไม่มี</span>'}</td>
        <td class="text-center">${uniq(rows.map(x => x.subj_code)) || '-'}</td>
        <td>${esc([...new Set(rows.map(x => x.teacher).filter(Boolean))].join(', '))}</td></tr>`;
    }).join(''));
  }
}

// --- ลบข้อมูล (ย้ายไปเก็บสำรองใน archive.deleted_rows) ---
async function deleteRows(table, ids, what) {
  const r = await Swal.fire({
    icon: 'warning', title: 'ยืนยันการลบ', html: `ลบ ${esc(what)} ใช่หรือไม่?<br><small class="text-muted">ข้อมูลจะถูกย้ายไปเก็บสำรอง กู้คืนได้จาก Supabase Dashboard</small>`,
    confirmButtonText: 'ลบ', confirmButtonColor: '#dc3545', showCancelButton: true, cancelButtonText: 'ยกเลิก'
  });
  if (!r.isConfirmed) return false;
  showLoader();
  const { data, error } = await sb.rpc('admin_delete_rows', { p_table: table, p_ids: ids });
  if (error) { fail(error); return false; }
  hideLoader();
  Swal.fire({ icon: 'success', title: `ลบแล้ว ${data} แถว`, timer: 1300, showConfirmButton: false });
  return true;
}

function deleteSMO1Row(id) {
  const r = adminSMO1Cache.find(x => x.id === id);
  if (!r) return;
  deleteRows('smo1', [id], `หนังสือลำดับ ${r.book_no ?? ''} ของวิชา ${r.subj_code} ${r.subj_name} (${r.room})`)
    .then(ok => ok && loadAdminSMO1All());
}

function deleteAdminSelected(table) {
  const cache = { smo2: adminSMO2Cache, smo3: adminSMO3Cache, smo4: adminSMO4Cache }[table];
  const ids = $(`.adm-${table}-chk:checked`).map(function () { return cache[$(this).val()]?.id; }).get().filter(Boolean);
  if (!ids.length) return Swal.fire('แจ้งเตือน', 'กรุณาติ๊กเลือกอย่างน้อย 1 รายการ', 'warning');
  deleteRows(table, ids, `${ids.length} รายการที่เลือก`).then(ok => ok && switchAdminTab(table));
}

// --- จัดการรายชื่อ / ตัวเลือก dropdown ---
let optCache = [], optUsage = {}, deptList = [];
const OPT_SELECTS = {
  term: ['term', 'smo2Term', 'smo3Term', 'smo4Term', 'adminFilterSMO2Term', 'adminFilterSMO3Term', 'trackTerm'],
  year: ['year', 'smo2Year', 'smo3Year', 'smo4Year', 'adminFilterSMO2Year', 'adminFilterSMO3Year', 'trackYear'],
  room: ['room', 'filterRoom', 'adminFilterRoom'],
  teacher: ['teacher', 'smo4Teacher', 'adminFilterTeacher'],
  head: ['head', 'smo4Head'],
  dept: ['exportDept', 'adminFilterSMO2Dept'],
  publisher: ['smo3Publisher', 'adminFilterSMO3Publisher']
};

async function loadOptionsAdmin() {
  const kind = $('#optKind').val();
  showLoader();
  try {
    const isRoom = kind === 'room';
    const q = isRoom ? sb.from('rooms').select('name,student_count,sort').order('sort').order('name')
                     : sb.from('options').select('id,value,sort,dept').eq('kind', kind).order('sort').order('value');
    const [{ data, error }, { data: usage, error: e2 }, { data: depts, error: e3 }] = await Promise.all([
      q, sb.rpc('option_usage', { p_kind: kind }),
      sb.from('options').select('value').eq('kind', 'dept').order('sort').order('value')
    ]);
    if (error || e2 || e3) throw error || e2 || e3;
    deptList = depts.map(d => d.value);
    optCache = isRoom ? data.map(r => ({ id: r.name, value: r.name, sort: r.sort, student_count: r.student_count })) : data;
    optUsage = Object.fromEntries(usage.map(u => [u.value, u.uses]));
    hideLoader();
    renderOptionsTable(false);
  } catch (e) { fail(e); }
}

function renderOptionsTable(reload = true) {
  if (reload) return loadOptionsAdmin();
  const kind = $('#optKind').val(), isRoom = kind === 'room';
  // ครู: แผนกที่สังกัด / หัวหน้าแผนก: แผนกที่ดูแล -> ใช้เติมหัวหน้าแผนกอัตโนมัติในฟอร์ม
  const hasDept = kind === 'teacher' || kind === 'head';
  $('#optNewCountWrap, #optCountHead').toggle(isRoom);
  $('#optDeptHead').toggle(hasDept).text(kind === 'head' ? 'เป็นหัวหน้าแผนก' : 'สังกัดแผนก');
  const tbody = $('#optTableBody');
  if (!optCache.length) return tbody.html('<tr><td colspan="6" class="text-center text-muted">ยังไม่มีรายการ</td></tr>');
  const deptSelect = (o, i) => `<select class="form-select form-select-sm" onchange="setOptionField(${i}, 'dept', this.value)">
      <option value="">-</option>${deptList.map(d => `<option value="${esc(d)}"${d === o.dept ? ' selected' : ''}>${esc(d)}</option>`).join('')}
    </select>`;
  tbody.html(optCache.map((o, i) => `
    <tr>
      <td><input type="number" class="form-control form-control-sm text-center" value="${esc(o.sort)}" onchange="setOptionField(${i}, 'sort', this.value)"></td>
      <td>${esc(o.value)}</td>
      ${hasDept ? `<td>${deptSelect(o, i)}</td>` : ''}
      ${isRoom ? `<td><input type="number" min="0" class="form-control form-control-sm text-center" value="${esc(o.student_count ?? '')}" onchange="setOptionField(${i}, 'student_count', this.value)"></td>` : ''}
      <td class="text-center">${optUsage[o.value] ? `<span class="badge bg-success">${optUsage[o.value]} แถว</span>` : '<span class="text-muted">-</span>'}</td>
      <td class="text-center">
        ${hasDept ? `<button class="btn btn-sm btn-outline-success me-1" title="เพิ่มอีกแผนกให้คนนี้" onclick="addOptionDept(${i})"><i class="bi bi-plus-lg"></i> แผนก</button>` : ''}
        <button class="btn btn-sm btn-warning me-1" onclick="renameOption(${i})"><i class="bi bi-pencil-square"></i> เปลี่ยนชื่อ</button>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteOption(${i})"><i class="bi bi-trash"></i> ลบ</button>
      </td>
    </tr>`).join(''));
}

function optTable(kind) { return kind === 'room' ? ['rooms', 'name'] : ['options', 'id']; }

async function setOptionField(i, field, val) {
  const kind = $('#optKind').val(), o = optCache[i];
  const [table, key] = optTable(kind);
  const v = val === '' ? null : field === 'dept' ? val : parseInt(val, 10);
  if (field === 'dept' && optCache.some(x => x !== o && x.value === o.value && (x.dept || '') === (v || ''))) {
    renderOptionsTable(false);
    return Swal.fire('แจ้งเตือน', `${o.value} มี ${v || "แถวที่ไม่ระบุแผนก"} อยู่แล้ว`, 'warning');
  }
  if (field === 'dept' && kind === 'head' && v) {
    const other = optCache.find(x => x !== o && x.dept === v && x.value !== o.value);
    if (other) Swal.fire('แจ้งเตือน', `${other.value} เป็นหัวหน้า${v}อยู่แล้ว ระบบจะใช้ชื่อที่ตั้งล่าสุด กรุณาเปลี่ยนแผนกของ ${other.value} ด้วย`, 'warning');
  }
  const { data, error } = await sb.from(table).update({ [field]: v }).eq(key, o.id).select(key);
  if (error) return fail(error);
  if (!data.length) return fail('ไม่สามารถแก้ไขได้ (ไม่มีสิทธิ์ Admin)');
  o[field] = v;
  refreshDropdowns(kind);
}

async function addOption() {
  const kind = $('#optKind').val();
  const value = $('#optNewValue').val().trim().replace(/\s+/g, ' ');
  if (!value) return Swal.fire('แจ้งเตือน', 'กรุณาพิมพ์ชื่อที่จะเพิ่ม', 'warning');
  if (optCache.some(o => o.value === value)) {
    if (kind !== 'teacher' && kind !== 'head') return Swal.fire('แจ้งเตือน', 'มีรายการนี้อยู่แล้ว', 'warning');
    return addOptionDept(optCache.findIndex(o => o.value === value));
  }
  const sort = Math.max(0, ...optCache.map(o => o.sort || 0)) + 1;
  const row = kind === 'room'
    ? { name: value, sort, student_count: $('#optNewCount').val() === '' ? null : parseInt($('#optNewCount').val(), 10) }
    : { kind, value, sort };
  showLoader();
  const { error } = await sb.from(optTable(kind)[0]).insert(row);
  if (error) return fail(error);
  $('#optNewValue, #optNewCount').val('');
  await loadOptionsAdmin();
  refreshDropdowns(kind);
}

// เพิ่มอีกแถวของชื่อเดิม ให้คนเดียวกันสังกัด/เป็นหัวหน้าได้หลายแผนก
async function addOptionDept(i) {
  const kind = $('#optKind').val(), o = optCache[i];
  const have = optCache.filter(x => x.value === o.value).map(x => x.dept || '');
  const free = deptList.filter(d => !have.includes(d));
  if (!free.length) return Swal.fire('แจ้งเตือน', `${o.value} มีครบทุกแผนกแล้ว`, 'info');
  const { value: dept } = await Swal.fire({
    title: kind === 'head' ? 'เป็นหัวหน้าแผนกเพิ่ม' : 'สังกัดแผนกเพิ่ม',
    html: `<b>${esc(o.value)}</b>`, input: 'select',
    inputOptions: Object.fromEntries(free.map(d => [d, d])), inputPlaceholder: '- เลือกแผนก -',
    showCancelButton: true, confirmButtonText: 'เพิ่ม', cancelButtonText: 'ยกเลิก',
    inputValidator: v => (!v ? 'กรุณาเลือกแผนก' : undefined)
  });
  if (!dept) return;
  if (kind === 'head') {
    const other = optCache.find(x => x.dept === dept && x.value !== o.value);
    if (other) Swal.fire('แจ้งเตือน', `${other.value} เป็นหัวหน้า${dept}อยู่แล้ว กรุณาเปลี่ยนแผนกของ ${other.value} ด้วย`, 'warning');
  }
  showLoader();
  const { error } = await sb.from('options').insert({ kind, value: o.value, sort: o.sort, dept });
  if (error) return fail(error);
  $('#optNewValue').val('');
  await loadOptionsAdmin();
  refreshDropdowns(kind);
}

async function renameOption(i) {
  const kind = $('#optKind').val(), o = optCache[i];
  const uses = optUsage[o.value] || 0;
  const { value: nv } = await Swal.fire({
    title: 'เปลี่ยนชื่อ', input: 'text', inputValue: o.value,
    html: uses ? `จะแก้ชื่อในข้อมูลที่บันทึกไว้แล้ว <b>${uses}</b> แถวด้วย` : '',
    showCancelButton: true, confirmButtonText: 'บันทึก', cancelButtonText: 'ยกเลิก',
    inputValidator: v => (!v.trim() ? 'กรุณาใส่ชื่อ' : undefined)
  });
  if (!nv || nv.trim() === o.value) return;
  showLoader();
  const { error } = await sb.rpc('rename_everywhere', { p_kind: kind, p_old: o.value, p_new: nv });
  if (error) return fail(error);
  hideLoader();
  Swal.fire({ icon: 'success', title: 'เปลี่ยนชื่อแล้ว', timer: 1300, showConfirmButton: false });
  await loadOptionsAdmin();
  // ชื่อคนเปลี่ยนทั้งในรายชื่อครูและหัวหน้าแผนก
  (kind === 'teacher' || kind === 'head' || kind === 'staff' ? ['teacher', 'head', 'staff'] : [kind]).forEach(refreshDropdowns);
}

async function deleteOption(i) {
  const kind = $('#optKind').val(), o = optCache[i];
  const many = optCache.filter(x => x.value === o.value).length > 1;
  const r = await Swal.fire({
    icon: 'warning', title: many ? 'ลบแผนกนี้ของชื่อนี้' : 'ลบออกจาก dropdown', html: many ? `ลบ <b>${esc(o.value)}</b> ออกจาก <b>${esc(o.dept || '(ไม่ระบุแผนก)')}</b> เท่านั้น<br><small class="text-muted">แผนกอื่นของชื่อนี้ยังอยู่</small>` : `ลบ <b>${esc(o.value)}</b> ออกจากรายการให้เลือก?<br><small class="text-muted">ข้อมูล สมอ. ที่บันทึกไว้แล้วจะไม่ถูกลบ</small>`,
    confirmButtonText: 'ลบ', confirmButtonColor: '#dc3545', showCancelButton: true, cancelButtonText: 'ยกเลิก'
  });
  if (!r.isConfirmed) return;
  const [table, key] = optTable(kind);
  showLoader();
  const { error } = await sb.from(table).delete().eq(key, o.id);
  if (error) return fail(error);
  await loadOptionsAdmin();
  refreshDropdowns(kind);
}

// โหลดตัวเลือกใหม่ให้ dropdown ในหน้าฟอร์ม (หลัง Admin แก้ไข)
function refreshDropdowns(kind) {
  (OPT_SELECTS[kind] || []).forEach(id => $(`#${id}`).find('option:not(:first)').remove());
  if (kind === 'publisher') publishersCache = [];
  loadDropdownsFor(kind);
}

// --- แก้ไขข้อมูล สมอ.1-4 (ฟอร์มเดียวใช้ได้ทุกตาราง) ---
// [ชื่อคอลัมน์, ป้าย, ความกว้าง (จาก 12), ตัวเลือก, ชนิด int|num|bool]
const MATCH = [['true', 'ตรง'], ['false', 'ไม่ตรง']];
const EDIT_FIELDS = {
  smo1: [
    ['term', 'ภาคเรียน', 3], ['year', 'ปีการศึกษา', 3], ['subj_code', 'รหัสวิชา', 3], ['level', 'ระดับชั้น', 3],
    ['subj_name', 'ชื่อวิชา', 6], ['room', 'ห้อง', 3], ['teacher', 'ครูผู้สอน', 3],
    ['book_no', 'ลำดับที่', 2, null, 'int'], ['perm_no', 'ลำดับอนุญาต', 2], ['perm_year', 'ปี พ.ศ. อนุญาต', 2], ['author', 'ชื่อผู้แต่ง', 3], ['publisher', 'สำนักพิมพ์', 3],
    ['paper', 'กระดาษ', 3, PAPERS], ['print', 'รูปแบบการพิมพ์', 3, PRINTS], ['size', 'ขนาด', 3, SIZES], ['price', 'ราคา', 3, null, 'num'],
    ['student_count', 'จำนวน (นร.)', 2, null, 'int'], ['reason', 'เหตุผลที่เลือก', 5], ['reason_under3', 'น้อยกว่า 3 เล่ม เนื่องจาก', 5],
    ['teacher1', 'ครูผู้สอน 1', 3], ['teacher2', 'ครูผู้สอน 2', 3], ['teacher3', 'ครูผู้สอน 3', 3], ['head', 'หัวหน้าแผนกวิชา', 3]
  ],
  smo2: [
    ['term', 'ภาคเรียน', 3], ['year', 'ปีการศึกษา', 3], ['dept', 'แผนก', 6], ['room', 'ห้อง', 4], ['seq', 'วิชาที่', 2, null, 'int'],
    ['subj_name', 'ชื่อวิชา', 6], ['author', 'ผู้แต่ง', 4], ['publisher', 'สำนักพิมพ์', 4], ['price', 'ราคา', 4, null, 'num'],
    ['teacher', 'ครูผู้สอน', 6], ['head', 'หัวหน้าแผนกวิชา', 6]
  ],
  smo3: [
    ['term', 'ภาคเรียน', 3], ['year', 'ปีการศึกษา', 3], ['publisher', 'สำนักพิมพ์', 6],
    ['subj_name', 'ชื่อหนังสือ', 6], ['author', 'ผู้แต่ง', 6],
    ['paper', 'กระดาษ', 3, PAPERS], ['print', 'รูปแบบการพิมพ์', 3, PRINTS], ['size', 'ขนาด', 3, SIZES], ['price', 'ราคา', 3, null, 'num']
  ],
  smo4: [
    ['term', 'ภาคเรียน', 3], ['year', 'ปีการศึกษา', 3], ['teacher', 'ครูผู้สอน', 3], ['head', 'หัวหน้าแผนก', 3],
    ['subj_name', 'ชื่อหนังสือ', 6], ['author', 'ผู้แต่ง', 3], ['publisher', 'สำนักพิมพ์', 3], ['price', 'ราคา', 3, null, 'num'],
    ['res_match', 'ผลลัพธ์การเรียนรู้', 3, MATCH, 'bool'], ['obj_match', 'จุดประสงค์รายวิชา', 3, MATCH, 'bool'],
    ['comp_match', 'สมรรถนะรายวิชา', 3, MATCH, 'bool'], ['cont_match', 'เนื้อหาสาระ', 3, MATCH, 'bool'],
    ['reason', 'เหตุผล (กรณีไม่ตรง)', 12]
  ]
};
const adminCache = t => ({ smo1: adminSMO1Cache, smo2: adminSMO2Cache, smo3: adminSMO3Cache, smo4: adminSMO4Cache })[t];
const choiceOpts = list => '<option value="">-</option>' + list.map(c => {
  const [v, l] = Array.isArray(c) ? c : [c, c];
  return `<option value="${esc(v)}">${esc(l)}</option>`;
}).join('');
const editBtn = (table, id) => `<button class="btn btn-sm btn-warning" onclick="openEditModal('${table}', ${id})"><i class="bi bi-pencil-square"></i> แก้ไข</button>`;

function openEditModal(table, id) {
  const r = adminCache(table).find(x => x.id === id);
  if (!r) return;
  $('#mTable').val(table);
  $('#mId').val(id);
  $('#mTitle').text(table.replace('smo', 'สมอ.'));
  $('#mDocId').text(r.doc_id || '-');
  $('#editFields').html(EDIT_FIELDS[table].map(([k, label, col, choices]) => `
    <div class="col-md-${col}"><label class="form-label">${label}</label>
      ${choices ? `<select id="m_${k}" class="form-select">${choiceOpts(choices)}</select>`
                : `<input type="text" id="m_${k}" class="form-control">`}
    </div>`).join(''));
  EDIT_FIELDS[table].forEach(([k]) => $(`#m_${k}`).val(r[k] === null || r[k] === undefined ? '' : String(r[k])));
  $('#editModal').modal('show');
}

async function saveEditModal() {
  const table = $('#mTable').val(), id = parseInt($('#mId').val(), 10);
  const patch = {};
  for (const [k, , , , type] of EDIT_FIELDS[table]) {
    const v = String($(`#m_${k}`).val() ?? '').trim();
    patch[k] = v === '' ? null
      : type === 'int' ? parseInt(v, 10)
      : type === 'num' ? num(v)
      : type === 'bool' ? v === 'true'
      : v;
  }
  showLoader();
  const { data, error } = await sb.from(table).update(patch).eq('id', id).select('id');
  if (error) return fail(error);
  if (!data.length) return fail('ไม่สามารถแก้ไขได้ (ไม่มีสิทธิ์ Admin หรือไม่พบข้อมูล)');
  hideLoader();
  $('#editModal').modal('hide');
  Swal.fire({ icon: 'success', title: 'บันทึกการแก้ไขแล้ว', timer: 1300, showConfirmButton: false });
  switchAdminTab(table);
}

// --- Admin สมอ.1 ---

async function loadAdminSMO1All() {
  showLoader();
  try {
    adminSMO1Cache = await fetchAll(() => sb.from('smo1').select('*').order('id'));
    hideLoader();
    renderAdminSMO1Table();
  } catch (e) { adminSMO1Cache = []; renderAdminSMO1Table(); fail(e); }
}

function renderAdminSMO1Table() {
  const fT = $('#adminFilterTeacher').val(), fR = $('#adminFilterRoom').val();
  const rows = adminSMO1Cache.filter(r => (!fT || r.teacher === fT) && (!fR || r.room === fR));
  const tbody = $('#adminSMO1TableBody').empty();
  if (!rows.length) return tbody.html('<tr><td colspan="9" class="text-center text-muted">ไม่พบข้อมูล</td></tr>');
  tbody.html(rows.map((r, i) => `
    <tr>
      <td class="text-center">${i + 1}</td>
      <td>${esc(r.doc_id)}</td>
      <td>${esc(r.term)}/${esc(r.year)}</td>
      <td><b>${esc(r.subj_code)}</b><br>${esc(r.subj_name)}</td>
      <td>${esc(r.room)}</td>
      <td>${esc(r.teacher)}</td>
      <td>${esc(r.author)}<br><small class="text-muted">${esc(r.publisher)}</small></td>
      <td class="text-end">${esc(fmtPrice(r.price))}</td>
      <td class="text-center">
        ${editBtn('smo1', r.id)}
        <button class="btn btn-sm btn-danger me-1" onclick="printSingleSMO1(${r.id})"><i class="bi bi-file-earmark-pdf"></i> PDF</button>
        <button class="btn btn-sm btn-outline-danger" title="ลบ" onclick="deleteSMO1Row(${r.id})"><i class="bi bi-trash"></i></button>
      </td>
    </tr>`).join(''));
}

function printSingleSMO1(id) {
  const r = adminSMO1Cache.find(x => x.id === id);
  if (!r) return;
  // พิมพ์ทั้งชุดเอกสาร (ทุกเล่มที่เสนอในครั้งเดียวกัน) ไม่ใช่แค่แถวที่กด
  const books = adminSMO1Cache.filter(x => x.doc_id === r.doc_id).sort((a, b) => (a.book_no ?? 0) - (b.book_no ?? 0));
  SMOPrint.smo1({ ...r, books });
}

// --- Admin สมอ.2 ---
async function loadAdminSMO2All() {
  showLoader();
  try {
    adminSMO2Cache = await fetchAll(() => sb.from('smo2').select('*').order('id'));
    hideLoader();
    // ครั้งแรก: เลือกภาคเรียนล่าสุดที่มีข้อมูล สมอ.2 ให้
    if (!adminSMO2Filtered && adminSMO2Cache.length) {
      const last = adminSMO2Cache[adminSMO2Cache.length - 1];
      $('#adminFilterSMO2Year').val(last.year).trigger('change.select2');
      $('#adminFilterSMO2Term').val(last.term).trigger('change.select2');
      adminSMO2Filtered = true;
    }
    renderAdminSMO2Table();
  } catch (e) { adminSMO2Cache = []; fail(e); }
}

let adminSMO2Filtered = false;
$(document).on('change', '.adm-smo2-filter', () => renderAdminSMO2Table());
function renderAdminSMO2Table() {
  const fY = $('#adminFilterSMO2Year').val(), fT = $('#adminFilterSMO2Term').val(), fD = $('#adminFilterSMO2Dept').val();
  const tbody = $('#adminSMO2TableBody').empty();
  $('#checkAllAdminSMO2').prop('checked', false);
  const rows = adminSMO2Cache.map((it, i) => [it, i])
    .filter(([it]) => (!fY || String(it.year) === fY) && (!fT || String(it.term) === fT) && (!fD || it.dept === fD));
  if (!rows.length) return tbody.html('<tr><td colspan="11" class="text-center text-muted">ไม่พบข้อมูล สมอ.2</td></tr>');
  {
    tbody.html(rows.map(([it, i]) => `
      <tr>
        <td class="text-center"><input class="form-check-input adm-smo2-chk" type="checkbox" value="${i}"></td>
        <td>${esc(it.doc_id)}</td><td>${esc(it.term)}/${esc(it.year)}</td><td>${esc(it.dept)}</td><td>${esc(it.room)}</td>
        <td>${esc(it.subj_name)}</td><td>${esc(it.author)}</td><td>${esc(it.publisher)}</td>
        <td class="text-end">${esc(fmtPrice(it.price))}</td><td>${esc(it.teacher)}</td>
        <td class="text-center">${editBtn('smo2', it.id)}</td>
      </tr>`).join(''));
  }
}

function exportAdminSMO2Selected() {
  const items = $('.adm-smo2-chk:checked').map(function () { return adminSMO2Cache[$(this).val()]; }).get();
  if (!items.length) return Swal.fire('แจ้งเตือน', 'กรุณาติ๊กเลือกอย่างน้อย 1 รายการ', 'warning');
  SMOPrint.smo2({ dept: items[0].dept || 'แผนกวิชา', items });
}

// --- Admin สมอ.3 ---
async function loadAdminSMO3All() {
  showLoader();
  try {
    adminSMO3Cache = dedupe(await fetchAll(() => sb.from('smo3').select('*').order('id')));
    hideLoader();
    renderAdminSMO3Table();
  } catch (e) { adminSMO3Cache = []; renderAdminSMO3Table(); fail(e); }
}

function renderAdminSMO3Table() {
  const fY = $('#adminFilterSMO3Year').val(), fT = $('#adminFilterSMO3Term').val(), fP = $('#adminFilterSMO3Publisher').val();
  const tbody = $('#adminSMO3TableBody').empty();
  const rows = adminSMO3Cache.map((it, i) => [it, i])
    .filter(([it]) => (!fY || it.year === fY) && (!fT || it.term === fT) && (!fP || it.publisher === fP));
  if (!rows.length) return tbody.html('<tr><td colspan="9"class="text-center text-muted">ไม่พบข้อมูล</td></tr>');
  tbody.html(rows.map(([it, i]) => `
    <tr>
      <td class="text-center"><input class="form-check-input adm-smo3-chk" type="checkbox" value="${i}"></td>
      <td>${esc(it.doc_id || '-')}</td><td>${esc(it.term)}/${esc(it.year)}</td><td>${esc(it.publisher)}</td>
      <td><b>${esc(it.subj_name)}</b></td><td>${esc(it.author)}</td><td>${printDetail(it)}</td>
      <td class="text-end">${esc(fmtPrice(it.price))}</td>
      <td class="text-center">${editBtn('smo3', it.id)}</td>
    </tr>`).join(''));
}

function exportAdminSMO3Selected() {
  const items = $('.adm-smo3-chk:checked').map(function () { return adminSMO3Cache[$(this).val()]; }).get();
  if (!items.length) return Swal.fire('แจ้งเตือน', 'กรุณาติ๊กเลือกอย่างน้อย 1 รายการ', 'warning');
  SMOPrint.smo3({ term: items[0].term, year: items[0].year, publisher: items[0].publisher, items });
}

// --- Admin สมอ.4 ---
async function loadAdminSMO4All() {
  showLoader();
  try {
    adminSMO4Cache = await fetchAll(() => sb.from('smo4').select('*').order('id'));
    hideLoader();
    const tbody = $('#adminSMO4TableBody').empty();
    if (!adminSMO4Cache.length) return tbody.html('<tr><td colspan="9" class="text-center text-muted">ไม่พบข้อมูล สมอ.4</td></tr>');
    tbody.html(adminSMO4Cache.map((it, i) => `
      <tr>
        <td class="text-center"><input class="form-check-input adm-smo4-chk" type="checkbox" value="${i}"></td>
        <td>${esc(it.subj_name)}</td><td>${esc(it.author)}</td><td>${esc(it.publisher)}</td>
        <td class="text-end">${esc(fmtPrice(it.price))}</td><td>${esc(it.teacher)}</td><td>${esc(it.head)}</td><td>${esc(it.reason)}</td>
        <td class="text-center">${editBtn('smo4', it.id)}</td>
      </tr>`).join(''));
  } catch (e) { adminSMO4Cache = []; fail(e); }
}

function exportAdminSMO4Selected() {
  const items = $('.adm-smo4-chk:checked').map(function () { return adminSMO4Cache[$(this).val()]; }).get();
  if (!items.length) return Swal.fire('แจ้งเตือน', 'กรุณาติ๊กเลือกอย่างน้อย 1 รายการ', 'warning');
  SMOPrint.smo4({ teacher: items[0].teacher, head: items[0].head, items });
}

// --- ยอดนักเรียน นักศึกษา ต่อห้อง (แท็บ Admin "ยอดนักเรียน") ---
let studentRooms = [];
const roomLevel = name => (String(name).match(/^(\d+)\//) || [])[1] || 'อื่นๆ';
const roomCode = name => String(name).split(/\s+/)[0];

async function loadStudentCounts() {
  showLoader();
  const { data, error } = await sb.from('rooms').select('name,student_count,sort').order('sort').order('name');
  if (error) return fail(error);
  hideLoader();
  studentRooms = data.map(r => ({ ...r, edit: r.student_count }));
  renderStudentCounts();
}

function renderStudentCounts() {
  const levels = [...new Set(studentRooms.map(r => roomLevel(r.name)))];
  $('#studentGroups').html(levels.map(lv => {
    const rows = studentRooms.map((r, i) => ({ r, i })).filter(x => roomLevel(x.r.name) === lv);
    return `<div class="col-lg-4">
      <div class="border rounded">
        <div class="bg-success-subtle px-2 py-1 fw-bold d-flex justify-content-between">
          <span>${lv === 'อื่นๆ' ? 'อื่นๆ' : `ปวช. ${esc(lv)}`}</span><span class="stu-sum" data-lv="${esc(lv)}"></span></div>
        <table class="table table-sm mb-0 align-middle" style="font-size:13px;"><tbody>
          ${rows.map(({ r, i }) => `<tr><td>${esc(r.name)}</td>
            <td style="width:90px;"><input type="number" min="0" class="form-control form-control-sm text-center stu-input" data-i="${i}" value="${r.edit ?? ''}"></td></tr>`).join('')}
        </tbody></table>
      </div></div>`;
  }).join('') || '<div class="text-muted">ยังไม่มีห้องเรียน เพิ่มได้ที่แท็บ รายชื่อ / ตัวเลือก &gt; ห้องเรียน</div>');
  $('.stu-input').on('input', function () {
    const r = studentRooms[+this.dataset.i];
    r.edit = this.value === '' ? null : Math.max(0, parseInt(this.value, 10) || 0);
    updateStudentTotals();
  });
  updateStudentTotals();
}

function updateStudentTotals() {
  const sum = rs => rs.reduce((a, r) => a + (r.edit || 0), 0);
  $('.stu-sum').each(function () { $(this).text(`${sum(studentRooms.filter(r => roomLevel(r.name) === this.dataset.lv))} คน`); });
  $('.stu-input').each(function () {
    const r = studentRooms[+this.dataset.i];
    $(this).toggleClass('bg-warning-subtle', (r.edit ?? null) !== (r.student_count ?? null));
  });
  const changed = studentRooms.filter(r => (r.edit ?? null) !== (r.student_count ?? null)).length;
  $('#studentTotal').html(`รวมทั้งหมด ${sum(studentRooms)} คน · ${studentRooms.length} ห้อง` + (changed ? ` <span class="text-warning-emphasis">(แก้ไขแล้ว ${changed} ห้อง ยังไม่ได้บันทึก)</span>` : ''));
}

// วางข้อมูลที่คัดลอกจาก Excel: แต่ละบรรทัดต้องมีชื่อห้องหรือรหัสห้อง (เช่น 1/1) และตัวเลขยอดนักเรียนในคอลัมน์สุดท้าย
async function pasteStudentCounts() {
  const { value: text } = await Swal.fire({
    title: 'วางข้อมูลจาก Excel', input: 'textarea', inputAttributes: { rows: 10 },
    html: '<small class="text-muted">คัดลอกคอลัมน์ <b>ห้อง</b> (หรือชื่อห้อง) และ <b>ยอดนักเรียน</b> จาก Excel แล้ววางที่นี่</small>',
    inputPlaceholder: '1/1\t1/1 เกษตรศาสตร์\t6\n1/2\t1/2 ประมง\t3',
    showCancelButton: true, confirmButtonText: 'นำเข้า', cancelButtonText: 'ยกเลิก'
  });
  if (!text) return;
  let matched = 0; const unknown = [];
  text.split(/\r?\n/).forEach(line => {
    const cells = line.split('\t').map(c => c.trim()).filter(Boolean);
    if (cells.length < 2) return;
    const n = parseInt(String(cells[cells.length - 1]).replace(/,/g, ''), 10);
    if (isNaN(n)) return;   // หัวตาราง หรือแถวที่ไม่มียอด
    const keys = cells.slice(0, -1);
    const r = studentRooms.find(x => keys.includes(x.name)) || studentRooms.find(x => keys.includes(roomCode(x.name)));
    if (r) { r.edit = n; matched++; } else unknown.push(keys.join(' '));
  });
  renderStudentCounts();
  Swal.fire({
    icon: matched ? 'success' : 'warning', title: `อัปเดต ${matched} ห้อง`,
    html: (unknown.length ? `ไม่พบห้อง: ${unknown.map(esc).join(', ')}<br>` : '') + 'ตรวจตัวเลขแล้วกด <b>บันทึก</b>'
  });
}

async function saveStudentCounts() {
  const changed = studentRooms.filter(r => (r.edit ?? null) !== (r.student_count ?? null));
  if (!changed.length) return Swal.fire({ icon: 'info', title: 'ไม่มีอะไรเปลี่ยน', timer: 1200, showConfirmButton: false });
  showLoader();
  for (const r of changed) {
    const { data, error } = await sb.from('rooms').update({ student_count: r.edit }).eq('name', r.name).select('name');
    if (error) return fail(error);
    if (!data.length) return fail('ไม่สามารถบันทึกได้ (ไม่มีสิทธิ์ Admin)');
    r.student_count = r.edit;
  }
  hideLoader();
  updateStudentTotals();
  await loadDropdownsFor('room-counts');   // โหลดยอดใหม่ให้หน้าอื่น (สมอ.1 / จัดซื้อ: จำนวนเล่ม = ยอดนักเรียน)
  Swal.fire({ icon: 'success', title: `บันทึก ${changed.length} ห้องแล้ว`, timer: 1500, showConfirmButton: false });
}
