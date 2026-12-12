-- 006: ค่าเริ่มต้นของแบบฟอร์มขออนุญาตจัดซื้อ (ชื่อผู้ลงนามแต่ละจุด ฯลฯ) ใช้ในหน้า Admin เท่านั้น
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text default (auth.jwt() ->> 'email')
);
alter table public.app_settings enable row level security;

drop policy if exists app_settings_admin_all on public.app_settings;
create policy app_settings_admin_all on public.app_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on public.app_settings from anon;
grant select, insert, update on public.app_settings to authenticated;
