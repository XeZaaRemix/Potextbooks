-- 008: รายชื่องาน (ใช้ในช่อง งาน/แผนกวิชา ของแบบขออนุญาตจัดซื้อ) + รองผู้อำนวยการฝ่ายวิชาการ / ฝ่ายกิจการนักเรียน นักศึกษา
alter table public.options drop constraint options_kind_check;
alter table public.options add constraint options_kind_check
  check (kind = any (array['term', 'year', 'teacher', 'head', 'dept', 'publisher', 'staff', 'unit']));

-- เปลี่ยนชื่องาน: แก้เฉพาะรายชื่อ (ยังไม่มีตาราง สมอ. ใช้ชื่องาน)
create or replace function public.rename_unit(o text, n text) returns void
language sql security definer set search_path = '' as $$
  update public.options set value = n where kind = 'unit' and value = o
    and not exists (select 1 from public.options x where x.kind = 'unit' and x.value = n);
  delete from public.options where kind = 'unit' and value = o;
$$;
revoke execute on function public.rename_unit(text, text) from public, anon, authenticated;

do $$
declare src text;
begin
  -- เพิ่มสาขา 'unit' ใน rename_everywhere โดยแทรกก่อน else สุดท้าย
  select pg_get_functiondef('public.rename_everywhere'::regproc) into src;
  if position('rename_unit' in src) = 0 then
    src := replace(src, E'  else\n    raise exception', E'  elsif p_kind = ''unit'' then\n    perform public.rename_unit(o, n);\n  else\n    raise exception');
    execute src;
  end if;
end $$;

insert into public.options (kind, value, sort)
select 'unit', v, ord from unnest(array[
  'งานบริหารงานทั่วไป', 'งานบริหารและพัฒนาทรัพยากรบุคคล', 'งานการเงิน', 'งานการบัญชี', 'งานพัสดุ', 'งานอาคารสถานที่', 'งานทะเบียน',
  'งานพัฒนายุทธศาสตร์ แผนงานและงบประมาณ', 'งานมาตรฐานและการประกันคุณภาพการศึกษา', 'งานศูนย์ดิจิทัลและสื่อสารองค์กร',
  'งานส่งเสริมการวิจัย นวัตกรรม และสิ่งประดิษฐ์', 'งานส่งเสริมธุรกิจและการเป็นผู้ประกอบการ', 'งานติดตามและประเมินผลการอาชีวศึกษา',
  'งานกิจกรรมนักเรียน นักศึกษา', 'งานครูที่ปรึกษาและการแนะแนว', 'งานปกครองและความปลอดภัยนักเรียน นักศึกษา', 'งานสวัสดิการนักเรียน นักศึกษา',
  'งานโครงการพิเศษและการบริการสังคม', 'งานพัฒนาหลักสูตรและการจัดการเรียนรู้', 'งานวัดผลและประเมินผล',
  'งานอาชีวศึกษาระบบทวิภาคีและความร่วมมือ', 'งานวิทยบริการและเทคโนโลยีการศึกษา', 'งานการศึกษาพิเศษและความเสมอภาคทางการศึกษา',
  'งานพัฒนาหลักสูตรสายเทคโนโลยีหรือสายปฏิบัติการ'
]) with ordinality as t(v, ord)
on conflict (kind, value) do nothing;

update public.app_settings
   set value = value || jsonb_build_object('vice_academic', 'นางสาวศศิธร ศรีพรม', 'vice_student', 'นางพัชรินทร์ อนรรฆพันธ์')
 where key = 'signer_positions';
