-- 007: รายชื่อบุคลากรอื่น / ผู้บริหาร (ไม่ใช่ครูผู้สอน) ใช้เป็นตัวเลือกผู้ลงนามในแบบขออนุญาตจัดซื้อ
alter table public.options drop constraint options_kind_check;
alter table public.options add constraint options_kind_check
  check (kind = any (array['term', 'year', 'teacher', 'head', 'dept', 'publisher', 'staff']));

-- เปลี่ยนชื่อคน -> แก้ชื่อในผู้ดำรงตำแหน่งและผู้ลงนามเริ่มต้นของแบบจัดซื้อ (app_settings) ด้วย
create or replace function public.rename_signer_settings(o text, n text) returns void
language sql security definer set search_path = '' as $$
  update public.app_settings
     set value = (select jsonb_object_agg(k, case when v #>> '{}' = o then to_jsonb(n) else v end) from jsonb_each(value) as e(k, v))
   where key = 'signer_positions';
  update public.app_settings
     set value = jsonb_set(value, '{signers}',
           (select coalesce(jsonb_object_agg(k, case when v #>> '{}' = o then to_jsonb(n) else v end), '{}'::jsonb)
              from jsonb_each(coalesce(value -> 'signers', '{}'::jsonb)) as e(k, v)))
   where key = 'purchase_defaults';
$$;
revoke execute on function public.rename_signer_settings(text, text) from public, anon, authenticated;

create or replace function public.rename_everywhere(p_kind text, p_old text, p_new text)
 returns void language plpgsql security definer set search_path to '' as $function$
declare o text := public.squish(p_old); n text := public.squish(p_new);
begin
  if not public.is_admin() then raise exception 'ต้องเป็น Admin'; end if;
  if n is null then raise exception 'ชื่อใหม่ว่างไม่ได้'; end if;
  if p_kind in ('teacher', 'head', 'staff') then
    update public.options set value = n where kind in ('teacher', 'head', 'staff') and value = o
      and not exists (select 1 from public.options x where x.kind = options.kind and x.value = n);
    delete from public.options where kind in ('teacher', 'head', 'staff') and value = o;
    update public.smo1 set teacher  = n where teacher  = o;
    update public.smo1 set teacher1 = n where teacher1 = o;
    update public.smo1 set teacher2 = n where teacher2 = o;
    update public.smo1 set teacher3 = n where teacher3 = o;
    update public.smo1 set head = n where head = o;
    update public.smo2 set teacher = n where teacher = o;
    update public.smo2 set head = n where head = o;
    update public.smo4 set teacher = n where teacher = o;
    update public.smo4 set head = n where head = o;
    perform public.rename_signer_settings(o, n);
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
end $function$;

-- หัวหน้างานการเงินคนปัจจุบัน
insert into public.options (kind, value, sort) values ('staff', 'สุภคม อาชีวพฤกษากิจ', 1) on conflict do nothing;
insert into public.app_settings (key, value) values ('signer_positions', jsonb_build_object(
  'plan_head', 'นายณัฐดนัย กองฝ่าย', 'vice_plan', 'นางมณีกาญจน์ ภักดีสรเดช', 'supply_head', 'นางสาวเจนจิรา ต๊ะมา',
  'finance_head', 'สุภคม อาชีวพฤกษากิจ', 'vice_resource', 'นายอภิชาติ ชนประชา', 'director', 'นายอภิชาติ ชนประชา'))
on conflict (key) do update set value = public.app_settings.value || jsonb_build_object('finance_head', 'สุภคม อาชีวพฤกษากิจ');
