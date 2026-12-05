-- Run this once in the Supabase SQL Editor for an existing Echo Chamber project.
-- It lets each uploaded picture belong to one of its creator's sections.

alter table public.echo_images
  add column if not exists section_id uuid references public.echo_sections(id) on delete set null;

create index if not exists echo_images_section_id_created_at_idx
  on public.echo_images (section_id, created_at desc);
