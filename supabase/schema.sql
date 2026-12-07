-- ระบบ สมอ. : โครงสร้างฐานข้อมูล Supabase
-- ผู้ใช้ทั่วไป (ไม่ล็อกอิน): อ่านตัวเลือก/ข้อมูล และบันทึกแบบฟอร์มใหม่ได้
-- Admin (ล็อกอินด้วยอีเมลที่อยู่ในตาราง admins): แก้ไข/ลบ/จัดการตัวเลือกได้

create table public.admins (
  email text primary key
);
alter table public.admins enable row level security;
-- ไม่มี policy = ไม่มีใครอ่าน/แก้ผ่าน API ได้ (จัดการผ่าน Dashboard/SQL เท่านั้น)

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.email = (auth.jwt() ->> 'email'));
$$;
revoke execute on function public.is_admin() from anon, public;
grant execute on function public.is_admin() to authenticated;

-- ตัวเลือก dropdown: kind = term | year | teacher | head | dept | publisher
create table public.options (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('term','year','teacher','head','dept','publisher')),
  value text not null,
  sort int not null default 0,
  unique (kind, value)
);

create table public.rooms (
  name text primary key,
  student_count int,
  sort int not null default 0
);

-- สมอ.1 : 1 แถว = หนังสือ 1 เล่ม ของแบบเสนอ 1 ชุด (doc_id เดียวกัน)
create table public.smo1 (
  id bigint generated always as identity primary key,
  doc_id text not null,
  term text, year text, subj_code text, subj_name text,
  level text default 'ปวช.', room text, teacher text,
  book_no int, perm_no text, perm_year text, author text, publisher text,
  paper text, print text, size text,       -- เช่น 'ปอนด์' / '1 สี' / 'A4'
  price numeric, student_count int,
  reason text, reason_under3 text,
  teacher1 text, teacher2 text, teacher3 text, head text,
  created_at timestamptz not null default now()
);
create index on public.smo1 (doc_id);
create index on public.smo1 (term, year);

create table public.smo2 (
  id bigint generated always as identity primary key,
  doc_id text not null,
  term text, year text, dept text, level text default 'ปวช.', room text,
  seq int, subj_name text, author text, publisher text, price numeric,
  teacher text, head text,
  created_at timestamptz not null default now()
);

create table public.smo3 (
  id bigint generated always as identity primary key,
  doc_id text,
  term text, year text, publisher text,
  subj_name text, author text, paper text, print text, size text, price numeric,
  created_at timestamptz not null default now()
);

create table public.smo4 (
  id bigint generated always as identity primary key,
  doc_id text,
  subj_name text, author text, publisher text, price numeric,
  res_match boolean, obj_match boolean, comp_match boolean, cont_match boolean,
  teacher text, head text, reason text,
  term text, year text,
  created_at timestamptz not null default now()
);

-- ดัชนีสำหรับตรวจข้อมูลซ้ำก่อนบันทึก
create index smo1_key_idx on public.smo1 (term, year, subj_code, room);
create index smo2_key_idx on public.smo2 (term, year, room, dept);
create index smo3_key_idx on public.smo3 (term, year, publisher);
create index smo4_key_idx on public.smo4 (teacher, term, year);

-- Row Level Security
do $$
declare t text;
begin
  foreach t in array array['options','rooms','smo1','smo2','smo3','smo4'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "read all" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "admin update" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
  -- แบบฟอร์ม สมอ.1-4 ทุกคนบันทึกใหม่ได้ (เหมือนระบบเดิม)
  foreach t in array array['smo1','smo2','smo3','smo4'] loop
    execute format('create policy "anyone insert" on public.%I for insert to anon, authenticated with check (true)', t);
  end loop;
  -- ตัวเลือก dropdown เพิ่มได้เฉพาะ Admin
  foreach t in array array['options','rooms'] loop
    execute format('create policy "admin insert" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
  end loop;
end $$;
