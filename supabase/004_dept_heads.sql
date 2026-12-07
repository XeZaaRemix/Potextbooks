-- 004: ครูแต่ละคนอยู่แผนกไหน และหัวหน้าแผนกแต่ละคนดูแลแผนกไหน
-- ใช้เติมชื่อหัวหน้าแผนกให้อัตโนมัติเมื่อครูเลือกชื่อตัวเองในฟอร์ม สมอ.1 และ สมอ.4
-- options.dept: แถว kind='teacher' = แผนกที่ครูสังกัด, แถว kind='head' = แผนกที่เป็นหัวหน้า

alter table public.options add column if not exists dept text;

-- ข้อมูลตั้งต้นจากชีต "รายชื่อ" ในไฟล์ Excel เดิม (คอลัมน์ B/D และ N/O)
update public.options o set dept = v.dept from (values
  ('นายเอกพล พรหมชีหมุน', 'แผนกวิชาพืชศาสตร์'),
  ('นางสาววิภาวี โพธิ์เกตุ', 'แผนกวิชาพืชศาสตร์'),
  ('นางสาวดอกไม้ ชุมสุข', 'แผนกวิชาพืชศาสตร์'),
  ('นางสาวสมฤดี คูหาทอง', 'แผนกวิชาพืชศาสตร์'),
  ('นางสาวสกุลรัตน์ โสภัณ', 'แผนกวิชาพืชศาสตร์'),
  ('นายชัยสิทธิ์ บูรณะ', 'แผนกวิชาพืชศาสตร์'),
  ('นางสาวปัทมพร ย่อยไธสง', 'แผนกวิชาพืชศาสตร์'),
  ('นายอนุชา หน่อแก้วมูล', 'แผนกวิชาพืชศาสตร์'),
  ('นางเนตรชนก เคลือบคณโท', 'แผนกวิชาสัตวศาสตร์'),
  ('นางสาวอรวรรณ เห็มกอง', 'แผนกวิชาสัตวศาสตร์'),
  ('นายต่อเนื่อง จันทร์น้อย', 'แผนกวิชาสัตวศาสตร์'),
  ('นายอิทธิพล สักลอ', 'แผนกวิชาสัตวศาสตร์'),
  ('นางสาวอุษา จันมา', 'แผนกวิชาสัตวศาสตร์'),
  ('นางสาวสุภาริณีย์ สัมฤทธิ์', 'แผนกวิชาสัตวศาสตร์'),
  ('นายนพรัตน์ ทองเฟื่อง', 'แผนกวิชาประมง'),
  ('นางสาวอนุสรา เสนานุช', 'แผนกวิชาประมง'),
  ('นายอรรถพล อุทัยรัตน์', 'แผนกวิชาประมง'),
  ('นายศักดิ์โสธร ประดับศรี', 'แผนกวิชาช่างกลเกษตร'),
  ('นายนคร ยืนนาน', 'แผนกวิชาช่างกลเกษตร'),
  ('นายอริย์ธัช วศินโรจนโภคิน', 'แผนกวิชาช่างกลเกษตร'),
  ('นายรัชพล ทองมี', 'แผนกวิชาช่างกลเกษตร'),
  ('นายธนากร คณาจันทร์', 'แผนกวิชาช่างกลเกษตร'),
  ('นางสาวเจนจิรา ต๊ะมา', 'แผนกวิชาช่างกลเกษตร'),
  ('นางนุชนาถ ยอดสุรินทร์', 'แผนกวิชาสามัญสัมพันธ์'),
  ('นางสาวญาราภรณ์ คำมา', 'แผนกวิชาสามัญสัมพันธ์'),
  ('นางสาวมัลลิกา สิงห์ปรีชา', 'แผนกวิชาสามัญสัมพันธ์'),
  ('นางสาวธนภรณ์ ชายเดชกุล', 'แผนกวิชาสามัญสัมพันธ์'),
  ('นางสาวศศิธร ศรีพรม', 'แผนกวิชาสามัญสัมพันธ์'),
  ('นายธนา มายนอก', 'แผนกวิชาสามัญสัมพันธ์'),
  ('นายสุชาติ ลาเกิด', 'แผนกวิชาสามัญสัมพันธ์'),
  ('นางมณีกาญจน์ ภักดีสรเดช', 'แผนกวิชาบริหารธุรกิจ'),
  ('นายศักดิ์สิทธิ์ ศรีพล', 'แผนกวิชาบริหารธุรกิจ'),
  ('นายณัฐดนัย กองฝ่าย', 'แผนกวิชาบริหารธุรกิจ'),
  ('นางพัชรินทร์ อนรรฆพันธ์', 'แผนกวิชาบริหารธุรกิจ'),
  ('นายปรเมศวร์ น้อยหมอ', 'แผนกวิชาบริหารธุรกิจ'),
  ('นายทวีศักดิ์ สีทะ', 'แผนกวิชาบริหารธุรกิจ'),
  ('นางสาวพัชรี สันกว๊าน', 'แผนกวิชาบริหารธุรกิจ'),
  ('นางสาวอนัญญา กันหา', 'แผนกวิชาบริหารธุรกิจ'),
  ('นางสาวชัญญ์รยา บุตรเชื้อ', 'แผนกวิชาอุตสาหกรรมเกษตร'),
  ('นางสาวคณิตา นิลนนท์', 'แผนกวิชาอุตสาหกรรมเกษตร'),
  ('นายคณิชสิรชาต ช้างน้อย', 'แผนกวิชาอุตสาหกรรมเกษตร'),
  ('นางสาวพรทิพย์ ทะสวัสดิ์', 'แผนกวิชาอุตสาหกรรมเกษตร')
) as v(name, dept) where o.kind = 'teacher' and o.value = v.name and o.dept is null;

update public.options o set dept = v.dept from (values
  ('นางนุชนาถ ยอดสุรินทร์', 'แผนกวิชาสามัญสัมพันธ์'),
  ('นายเอกพล พรหมชีหมุน', 'แผนกวิชาพืชศาสตร์'),
  ('นางเนตรชนก เคลือบคณโท', 'แผนกวิชาสัตวศาสตร์'),
  ('นายศักดิ์โสธร ประดับศรี', 'แผนกวิชาช่างกลเกษตร'),
  ('นางมณีกาญจน์ ภักดีสรเดช', 'แผนกวิชาบริหารธุรกิจ'),
  ('นายนพรัตน์ ทองเฟื่อง', 'แผนกวิชาประมง'),
  ('นางสาวคณิตา นิลนนท์', 'แผนกวิชาอุตสาหกรรมเกษตร'),
  ('นางสาวเจนจิรา ต๊ะมา', 'แผนกวิชาเกษตรศาสตร์')
) as v(name, dept) where o.kind = 'head' and o.value = v.name and o.dept is null;

-- เปลี่ยนชื่อแผนก: แก้ในรายชื่อครู/หัวหน้าแผนกด้วย
create or replace function public.rename_everywhere(p_kind text, p_old text, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
declare o text := public.squish(p_old); n text := public.squish(p_new);
begin
  if not public.is_admin() then raise exception 'ต้องเป็น Admin'; end if;
  if n is null then raise exception 'ชื่อใหม่ว่างไม่ได้'; end if;
  if p_kind in ('teacher', 'head') then
    update public.options set value = n where kind in ('teacher', 'head') and value = o
      and not exists (select 1 from public.options x where x.kind = options.kind and x.value = n);
    delete from public.options where kind in ('teacher', 'head') and value = o;  -- ถ้าชื่อใหม่มีอยู่แล้ว (รวมรายการ)
    update public.smo1 set teacher  = n where teacher  = o;
    update public.smo1 set teacher1 = n where teacher1 = o;
    update public.smo1 set teacher2 = n where teacher2 = o;
    update public.smo1 set teacher3 = n where teacher3 = o;
    update public.smo1 set head = n where head = o;
    update public.smo2 set teacher = n where teacher = o;
    update public.smo2 set head = n where head = o;
    update public.smo4 set teacher = n where teacher = o;
    update public.smo4 set head = n where head = o;
  elsif p_kind = 'publisher' then
    update public.options set value = n where kind = 'publisher' and value = o
      and not exists (select 1 from public.options x where x.kind = 'publisher' and x.value = n);
    delete from public.options where kind = 'publisher' and value = o;
    update public.smo1 set publisher = n where publisher = o;
    update public.smo2 set publisher = n where publisher = o;
    update public.smo3 set publisher = n where publisher = o;
    update public.smo4 set publisher = n where publisher = o;
  elsif p_kind = 'dept' then
    update public.options set value = n where kind = 'dept' and value = o
      and not exists (select 1 from public.options x where x.kind = 'dept' and x.value = n);
    delete from public.options where kind = 'dept' and value = o;
    update public.options set dept = n where dept = o;
    update public.smo2 set dept = n where dept = o;
  elsif p_kind in ('term', 'year') then
    update public.options set value = n where kind = p_kind and value = o
      and not exists (select 1 from public.options x where x.kind = p_kind and x.value = n);
    delete from public.options where kind = p_kind and value = o;
    execute format('update public.smo1 set %1$I = $1 where %1$I = $2', p_kind) using n, o;
    execute format('update public.smo2 set %1$I = $1 where %1$I = $2', p_kind) using n, o;
    execute format('update public.smo3 set %1$I = $1 where %1$I = $2', p_kind) using n, o;
    execute format('update public.smo4 set %1$I = $1 where %1$I = $2', p_kind) using n, o;
  elsif p_kind = 'room' then
    if exists (select 1 from public.rooms where name = n) then raise exception 'มีห้องชื่อนี้อยู่แล้ว'; end if;
    update public.rooms set name = n where name = o;
    update public.smo1 set room = n where room = o;
    update public.smo2 set room = n where room = o;
  else
    raise exception 'ประเภทไม่ถูกต้อง: %', p_kind;
  end if;
end $$;
