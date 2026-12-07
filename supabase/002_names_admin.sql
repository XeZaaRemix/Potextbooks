-- 002: จัดระเบียบชื่อ + ฟังก์ชันสำหรับ Admin (ลบแบบเก็บสำรอง, เปลี่ยนชื่อทั้งระบบ)

-- ---------- 1) ตัดช่องว่างซ้ำอัตโนมัติทุกครั้งที่บันทึก ----------
create or replace function public.squish(t text) returns text
language sql immutable set search_path = '' as $$
  select nullif(regexp_replace(btrim(t), '\s+', ' ', 'g'), '')
$$;

-- ใช้กับทุกคอลัมน์ข้อความของแถว
create or replace function public.trg_squish_text() returns trigger
language plpgsql set search_path = '' as $$
begin
  new := jsonb_populate_record(new, (
    select jsonb_object_agg(k, case when jsonb_typeof(v) = 'string'
                                    then coalesce(to_jsonb(public.squish(v #>> '{}')), 'null'::jsonb) else v end)
    from jsonb_each(to_jsonb(new)) as e(k, v)));
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['options','rooms','smo1','smo2','smo3','smo4'] loop
    execute format('drop trigger if exists squish_text on public.%I', t);
    execute format('create trigger squish_text before insert or update on public.%I for each row execute function public.trg_squish_text()', t);
  end loop;
end $$;

-- ---------- 2) จัดระเบียบข้อมูลเดิม ----------
-- ตัวเลือกที่จะกลายเป็นค่าซ้ำหลังตัดช่องว่าง: เก็บอันแรกไว้
delete from public.options o using public.options p
where o.kind = p.kind and o.id > p.id and public.squish(o.value) = public.squish(p.value);

-- สั่ง update เฉยๆ trigger จะตัดช่องว่างให้ทุกคอลัมน์
update public.options set value = value;
update public.rooms set name = name;
update public.smo1 set doc_id = doc_id;
update public.smo2 set doc_id = doc_id;
update public.smo3 set doc_id = doc_id;
update public.smo4 set doc_id = doc_id;

-- แก้คำสะกดผิดที่พบ (ธ.ค. 2026)
update public.options set value = 'นางสาวเจนจิรา ต๊ะมา' where value = 'นางสาวเจนจิรา ต้ะมา'
  and not exists (select 1 from public.options x where x.kind = options.kind and x.value = 'นางสาวเจนจิรา ต๊ะมา');
delete from public.options where value = 'นางสาวเจนจิรา ต้ะมา';
update public.smo1 set head = 'นางสาวเจนจิรา ต๊ะมา' where head = 'นางสาวเจนจิรา ต้ะมา';
update public.smo2 set head = 'นางสาวเจนจิรา ต๊ะมา' where head = 'นางสาวเจนจิรา ต้ะมา';
update public.smo4 set head = 'นางสาวเจนจิรา ต๊ะมา' where head = 'นางสาวเจนจิรา ต้ะมา';
update public.options set value = 'ศูนย์ส่งเสริมอาชีวะ' where kind = 'publisher' and value = 'ศูนยส่งเสริมอาชีวะ';
update public.smo1 set publisher = 'ศูนย์ส่งเสริมอาชีวะ' where publisher = 'ศูนยส่งเสริมอาชีวะ';
update public.smo2 set publisher = 'ศูนย์ส่งเสริมอาชีวะ' where publisher = 'ศูนยส่งเสริมอาชีวะ';
update public.smo3 set publisher = 'ศูนย์ส่งเสริมอาชีวะ' where publisher = 'ศูนยส่งเสริมอาชีวะ';
update public.smo4 set publisher = 'ศูนย์ส่งเสริมอาชีวะ' where publisher = 'ศูนยส่งเสริมอาชีวะ';

-- ---------- 3) เปลี่ยนชื่อทั้งระบบ ----------
-- คนเดียวกันอาจอยู่ทั้งรายชื่อครูและหัวหน้าแผนก จึงเปลี่ยนทุกคอลัมน์ที่เป็นชื่อคน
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

-- ---------- 4) ลบข้อมูลแบบเก็บสำรอง ----------
create schema if not exists archive;
create table if not exists archive.deleted_rows (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_data jsonb not null,
  deleted_by text,
  deleted_at timestamptz not null default now()
);

create or replace function public.admin_delete_rows(p_table text, p_ids bigint[]) returns int
language plpgsql security definer set search_path = '' as $$
declare cnt int;
begin
  if not public.is_admin() then raise exception 'ต้องเป็น Admin'; end if;
  if p_table not in ('smo1', 'smo2', 'smo3', 'smo4') then raise exception 'ตารางไม่ถูกต้อง'; end if;
  execute format(
    'with d as (delete from public.%I where id = any($1) returning *)
     insert into archive.deleted_rows (table_name, row_data, deleted_by)
     select %L, to_jsonb(d), $2 from d', p_table, p_table)
  using p_ids, auth.jwt() ->> 'email';
  get diagnostics cnt = row_count;
  return cnt;
end $$;

-- จำนวนแถวในข้อมูล สมอ.1-4 ที่ใช้แต่ละชื่อ (สำหรับหน้า Admin)
create or replace function public.option_usage(p_kind text)
returns table (value text, uses bigint)
language sql stable set search_path = '' as $$
  with v as (
    select s.teacher as val from public.smo1 s where p_kind in ('teacher','head')
    union all select s.teacher1 from public.smo1 s where p_kind in ('teacher','head')
    union all select s.teacher2 from public.smo1 s where p_kind in ('teacher','head')
    union all select s.teacher3 from public.smo1 s where p_kind in ('teacher','head')
    union all select s.head from public.smo1 s where p_kind in ('teacher','head')
    union all select s.teacher from public.smo2 s where p_kind in ('teacher','head')
    union all select s.head from public.smo2 s where p_kind in ('teacher','head')
    union all select s.teacher from public.smo4 s where p_kind in ('teacher','head')
    union all select s.head from public.smo4 s where p_kind in ('teacher','head')
    union all select s.publisher from public.smo1 s where p_kind = 'publisher'
    union all select s.publisher from public.smo2 s where p_kind = 'publisher'
    union all select s.publisher from public.smo3 s where p_kind = 'publisher'
    union all select s.dept from public.smo2 s where p_kind = 'dept'
    union all select s.room from public.smo1 s where p_kind = 'room'
    union all select s.room from public.smo2 s where p_kind = 'room'
    union all select s.term from public.smo1 s where p_kind = 'term'
    union all select s.term from public.smo2 s where p_kind = 'term'
    union all select s.term from public.smo3 s where p_kind = 'term'
    union all select s.year from public.smo1 s where p_kind = 'year'
    union all select s.year from public.smo2 s where p_kind = 'year'
    union all select s.year from public.smo3 s where p_kind = 'year')
  select val, count(*) from v where val is not null group by val
$$;
grant execute on function public.option_usage(text) to anon, authenticated;

revoke execute on function public.rename_everywhere(text, text, text) from anon, public;
revoke execute on function public.admin_delete_rows(text, bigint[]) from anon, public;
grant execute on function public.rename_everywhere(text, text, text) to authenticated;
grant execute on function public.admin_delete_rows(text, bigint[]) to authenticated;
