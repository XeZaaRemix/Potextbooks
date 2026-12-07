-- 003: กันสแปมจากผู้ใช้ที่ไม่ได้ล็อกอิน (ไม่ใช้กับ Admin)
-- 1) ค่าที่เลือกจาก dropdown ต้องมีอยู่ในรายการจริง และข้อความต้องไม่ยาวผิดปกติ
-- 2) จำกัดจำนวนแถวที่บันทึกได้ต่อ IP: 400 แถว/ชั่วโมง (ช่วงใช้งานหนักสุดจริงทั้งวิทยาลัย ~80 แถว/ชั่วโมง)

create schema if not exists private;
revoke all on schema private from anon, authenticated, public;

create table if not exists private.insert_log (
  ip text not null,
  at timestamptz not null default now()
);
create index if not exists insert_log_ip_at on private.insert_log (ip, at);

create or replace function private.client_ip() returns text
language sql stable set search_path = '' as $$
  select coalesce(
    nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip',
    split_part(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ',', 1),
    'unknown')
$$;

create or replace function private.opt_ok(p_kind text, p_val text) returns boolean
language sql stable set search_path = '' as $$
  select p_val is null or exists (select 1 from public.options o where o.kind = p_kind and o.value = p_val)
$$;

create or replace function public.trg_guard_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ip text;
  recent int;
  bad text := null;
  j jsonb := to_jsonb(new);
  k text; v jsonb;
begin
  if public.is_admin() then return new; end if;

  -- ความยาวข้อความ
  for k, v in select * from jsonb_each(j) loop
    if jsonb_typeof(v) = 'string' and length(v #>> '{}') > 500 then bad := 'ข้อความในช่อง ' || k || ' ยาวเกินไป'; end if;
  end loop;

  if bad is null then
    if tg_table_name = 'smo1' then
      if not private.opt_ok('term', new.term) or not private.opt_ok('year', new.year) then bad := 'ภาคเรียน/ปีการศึกษาไม่ถูกต้อง';
      elsif not exists (select 1 from public.rooms r where r.name = new.room) then bad := 'ไม่พบห้อง ' || coalesce(new.room, '');
      elsif not private.opt_ok('teacher', new.teacher) then bad := 'ไม่พบชื่อครูผู้สอนในรายชื่อ';
      elsif not private.opt_ok('head', new.head) then bad := 'ไม่พบชื่อหัวหน้าแผนกในรายชื่อ';
      elsif not private.opt_ok('publisher', new.publisher) then bad := 'ไม่พบสำนักพิมพ์ในรายชื่อ';
      elsif coalesce(new.paper, '') not in ('ปอนด์', 'ถนอมสายตา', 'อาร์ต')
         or coalesce(new.print, '') not in ('1 สี', '2 สี', '4 สี')
         or coalesce(new.size, '') not in ('8 หน้ายก', 'A4', 'อื่นๆ') then bad := 'รายละเอียดการพิมพ์ไม่ถูกต้อง';
      elsif new.price is null or new.price < 0 or new.price > 10000 then bad := 'ราคาไม่ถูกต้อง';
      elsif coalesce(new.subj_code, '') !~ '^\d{5}-\d{4}$' then bad := 'รหัสวิชาต้องเป็นรูปแบบ xxxxx-xxxx';
      end if;
    elsif tg_table_name = 'smo2' then
      -- ครู/ห้อง/หัวหน้าคัดลอกมาจาก สมอ.1 จึงตรวจเฉพาะค่าที่เลือกในหน้านี้
      if not private.opt_ok('dept', new.dept) or new.dept is null then bad := 'ไม่พบแผนกในรายชื่อ';
      elsif not private.opt_ok('term', new.term) or not private.opt_ok('year', new.year) then bad := 'ภาคเรียน/ปีการศึกษาไม่ถูกต้อง';
      end if;
    elsif tg_table_name = 'smo3' then
      if not private.opt_ok('publisher', new.publisher) or new.publisher is null then bad := 'ไม่พบสำนักพิมพ์ในรายชื่อ';
      elsif not private.opt_ok('term', new.term) or not private.opt_ok('year', new.year) then bad := 'ภาคเรียน/ปีการศึกษาไม่ถูกต้อง';
      end if;
    elsif tg_table_name = 'smo4' then
      if not private.opt_ok('teacher', new.teacher) or new.teacher is null then bad := 'ไม่พบชื่อครูผู้สอนในรายชื่อ';
      elsif not private.opt_ok('head', new.head) or new.head is null then bad := 'ไม่พบชื่อหัวหน้าแผนกในรายชื่อ';
      elsif not private.opt_ok('term', new.term) or not private.opt_ok('year', new.year) then bad := 'ภาคเรียน/ปีการศึกษาไม่ถูกต้อง';
      end if;
    end if;
  end if;

  if bad is not null then
    raise exception using errcode = 'check_violation', message = bad;
  end if;

  -- จำกัดจำนวนต่อ IP
  v_ip := private.client_ip();
  delete from private.insert_log where at < now() - interval '1 day';
  select count(*) into recent from private.insert_log l where l.ip = v_ip and l.at > now() - interval '1 hour';
  if recent >= 400 then
    raise exception using errcode = 'P0001', message = 'บันทึกข้อมูลถี่เกินไป กรุณารอสักครู่แล้วลองใหม่';
  end if;
  insert into private.insert_log (ip) values (v_ip);
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['smo1','smo2','smo3','smo4'] loop
    execute format('drop trigger if exists zz_guard_insert on public.%I', t);
    -- trigger ทำงานเรียงตามชื่อ: squish_text (ตัดช่องว่าง) ก่อน แล้วจึง zz_guard_insert (ตรวจค่า)
    execute format('create trigger zz_guard_insert before insert on public.%I for each row execute function public.trg_guard_insert()', t);
  end loop;
end $$;
revoke execute on function public.trg_guard_insert() from anon, authenticated, public;
