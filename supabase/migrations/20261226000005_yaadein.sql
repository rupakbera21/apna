-- ============================================================================
-- APNA Day 2.3 — Private Yaadein & Virasat (CANDIDATE MIGRATION — NOT APPLIED)
-- Migration: 20261226000005_yaadein.sql
--
-- Leaves migrations 20261226000001..000004 completely untouched.
-- Server-side activation requires BOTH:
--   1. NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED=true
--   2. APNA_PRIVATE_YAADEIN_ENABLED=true (server-only, defaults OFF)
--   3. This migration applied and verified in an isolated DB environment.
-- ============================================================================

create table if not exists public.yaadein_memories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  kind text not null check (kind in ('photo', 'voice', 'document')),
  provenance text not null check (provenance in ('live-provider', 'manual')),
  title text not null check (char_length(trim(title)) between 1 and 120),
  approved_text text not null check (char_length(approved_text) <= 4000),
  original_text text check (original_text is null or char_length(original_text) <= 4000),
  model_observation text check (model_observation is null or char_length(model_observation) <= 400),
  text_checked boolean not null default false,
  page_locale text not null default 'hi-IN' check (page_locale in ('en-IN', 'hi-IN')),
  locale text not null default 'hi-IN' check (locale in ('en-IN', 'hi-IN')),
  confirmed_date date,
  confirmed_place text check (confirmed_place is null or char_length(confirmed_place) <= 120),
  occasion text check (occasion is null or char_length(occasion) <= 120),
  storyteller_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid references auth.users(id) on delete set null,
  source_note_id uuid references public.voice_notes(id) on delete set null,
  parent_note_id uuid references public.voice_notes(id) on delete set null,
  media_object_path text,
  media_mime_type text,
  grounded_question text check (grounded_question is null or char_length(grounded_question) <= 240),
  resurface_enabled boolean not null default true,
  hidden_for_date date,
  client_op_id text not null check (char_length(trim(client_op_id)) between 8 and 100),
  consent_owner_id uuid not null references auth.users(id) on delete cascade,
  consent_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Enforce idempotent save per family + author + operation ID
  unique (family_id, consent_owner_id, client_op_id),
  -- Virasat documents must be explicitly verified before permanent archival
  check (kind <> 'document' or text_checked = true)
);

create index if not exists idx_yaadein_family_active
  on public.yaadein_memories (family_id, revoked_at, created_at desc);
create index if not exists idx_yaadein_storyteller
  on public.yaadein_memories (storyteller_id, revoked_at);
create index if not exists idx_yaadein_recipient
  on public.yaadein_memories (recipient_id, revoked_at)
  where recipient_id is not null;
create index if not exists idx_yaadein_source_note
  on public.yaadein_memories (source_note_id)
  where source_note_id is not null;

alter table public.yaadein_memories enable row level security;

revoke all on public.yaadein_memories from anon, public;
grant select, insert, update on public.yaadein_memories to authenticated;

-- Only active household members who are the storyteller, consent owner,
-- or explicit named recipient can read non-revoked memories.
drop policy if exists yaadein_select_authorised on public.yaadein_memories;
create policy yaadein_select_authorised
  on public.yaadein_memories
  for select
  to authenticated
  using (
    revoked_at is null
    and exists (
      select 1 from public.family_members fm
      where fm.family_id = yaadein_memories.family_id
        and fm.user_id = auth.uid()
        and fm.status = 'active'
    )
    and (
      storyteller_id = auth.uid()
      or consent_owner_id = auth.uid()
      or (recipient_id is not null and recipient_id = auth.uid())
    )
  );

-- Only the storyteller / consent owner may create their own memory inside an active family.
drop policy if exists yaadein_insert_owner on public.yaadein_memories;
create policy yaadein_insert_owner
  on public.yaadein_memories
  for insert
  to authenticated
  with check (
    storyteller_id = auth.uid()
    and consent_owner_id = auth.uid()
    and exists (
      select 1 from public.family_members fm
      where fm.family_id = yaadein_memories.family_id
        and fm.user_id = auth.uid()
        and fm.status = 'active'
    )
  );

-- Only the author/consent owner can update or revoke their own memory.
drop policy if exists yaadein_update_owner on public.yaadein_memories;
create policy yaadein_update_owner
  on public.yaadein_memories
  for update
  to authenticated
  using (
    storyteller_id = auth.uid()
    and consent_owner_id = auth.uid()
  )
  with check (
    storyteller_id = auth.uid()
    and consent_owner_id = auth.uid()
  );

-- Private storage bucket policy notes (apply separately in isolated sandbox):
-- Create private bucket `yaadein-media` (public = false, file_size_limit = 3145728,
-- allowed_mime_types = ['image/jpeg', 'image/png']). Enforce opaque object paths
-- `{family_id}/{owner_uid}/{memory_id}.{ext}` verified via active family_members.
