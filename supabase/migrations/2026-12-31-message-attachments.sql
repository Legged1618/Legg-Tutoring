-- Message attachments: a message can carry one PDF. Attached PDFs are stored
-- as session_files rows, so they also show on the client's Session files page.
-- Run once in the Supabase SQL editor, AFTER 2026-12-30-session-files.sql.

-- Which message (if any) a file was sent with, and who sent it.
alter table public.session_files
  add column if not exists message_id uuid references public.messages (id) on delete set null,
  add column if not exists uploaded_by text not null default 'tutor' check (uploaded_by in ('client', 'tutor'));

create index if not exists session_files_message_id_idx on public.session_files (message_id);

-- A message that is only an attachment can have an empty text body.
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages add constraint messages_body_check check (length(body) <= 5000);
