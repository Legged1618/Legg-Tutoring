-- Flyer QR tracking (admin Flyers tab). Run once in the Supabase SQL editor.

-- One row per QR scan of a printed flyer (/f/<code>).
create table if not exists public.flyer_scans (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  visitor_id text,
  user_agent text,
  scanned_at timestamptz not null default now()
);

create index if not exists flyer_scans_code_idx on public.flyer_scans (code, scanned_at);

-- No policies: only the server (service role) reads or writes it.
alter table public.flyer_scans enable row level security;

-- Which flyer, if any, brought in each consultation booking.
alter table public.consultations add column if not exists source text;
