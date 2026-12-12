-- 005: ให้ครูแก้ไขแบบเสนอ สมอ.1 ของตัวเองได้ (ครูไม่มีบัญชีล็อกอิน จึงแก้ผ่านฟังก์ชันนี้เท่านั้น)
-- แทนที่ทั้งชุดเอกสาร (doc_id เดิม): เก็บของเดิมไว้ใน archive.deleted_rows ก่อน แล้วบันทึกชุดใหม่
-- แถวใหม่ผ่าน trigger กันสแปมตามปกติ (ตรวจค่าในรายชื่อ + จำกัดจำนวนต่อ IP)

create or replace function public.replace_smo1_doc(p_doc_id text, p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_teacher text;
  n int := jsonb_array_length(p_rows);
  cnt int;
begin
  select teacher into v_teacher from public.smo1 where doc_id = p_doc_id limit 1;
  if v_teacher is null then raise exception 'ไม่พบเอกสาร %', p_doc_id; end if;
  if n < 1 or n > 10 then raise exception 'จำนวนหนังสือต้องอยู่ระหว่าง 1–10 เล่ม'; end if;
  -- ครูแก้ได้เฉพาะเอกสารของตัวเอง และเปลี่ยนเจ้าของเอกสารไม่ได้
  if exists (select 1 from jsonb_array_elements(p_rows) r where public.squish(r ->> 'teacher') is distinct from v_teacher) then
    raise exception 'แก้ไขได้เฉพาะเอกสารของครูผู้สอนคนเดิม';
  end if;

  with d as (delete from public.smo1 where doc_id = p_doc_id returning *)
  insert into archive.deleted_rows (table_name, row_data, deleted_by)
  select 'smo1', to_jsonb(d), 'แก้ไขโดยครู: ' || v_teacher from d;

  insert into public.smo1 (doc_id, term, year, subj_code, subj_name, level, room, teacher, book_no, perm_no, perm_year,
    author, publisher, paper, print, size, price, student_count, reason, reason_under3, teacher1, teacher2, teacher3, head)
  select p_doc_id, r.term, r.year, r.subj_code, r.subj_name, coalesce(r.level, 'ปวช.'), r.room, r.teacher, r.book_no, r.perm_no, r.perm_year,
    r.author, r.publisher, r.paper, r.print, r.size, r.price, r.student_count, r.reason, r.reason_under3, r.teacher1, r.teacher2, r.teacher3, r.head
  from jsonb_populate_recordset(null::public.smo1, p_rows) r;
  get diagnostics cnt = row_count;
  return cnt;
end $$;

revoke execute on function public.replace_smo1_doc(text, jsonb) from public;
grant execute on function public.replace_smo1_doc(text, jsonb) to anon, authenticated;
