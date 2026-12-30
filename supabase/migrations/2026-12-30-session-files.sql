-- Session files: PDFs of the Xournal++ board the tutor uploads after each
-- session, which the client downloads from their portal.
-- Run once in the Supabase SQL editor.

-- Private storage bucket (PDFs only, 50 MB cap per file). Nothing is public:
-- the site hands out short-lived download links after checking who's asking.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('session-files', 'session-files', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;

create table if not exists public.session_files (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  -- the session the file belongs to; null for a general file
  session_id uuid references public.sessions (id) on delete set null,
  file_name text not null,
  storage_path text not null unique,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create index if not exists session_files_client_id_idx on public.session_files (client_id, created_at);

-- No policies: only the server (service role) reads or writes it.
alter table public.session_files enable row level security;
