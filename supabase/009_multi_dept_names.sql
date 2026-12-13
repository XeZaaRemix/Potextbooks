-- 009: ให้ชื่อเดียวกันมีได้หลายแถว ถ้าคนละแผนก (หนึ่งคนสอน/เป็นหัวหน้าหลายแผนก)
-- เดิม unique (kind, value) -> ใหม่ unique (kind, value, แผนก) ช่องแผนกว่างนับเป็นค่าเดียวกัน
alter table public.options drop constraint if exists options_kind_value_key;
create unique index if not exists options_kind_value_dept_key
  on public.options (kind, value, coalesce(dept, ''));
