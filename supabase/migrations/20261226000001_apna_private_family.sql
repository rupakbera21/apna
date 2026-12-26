-- ============================================================================
-- APNA Day 2.2 — Private Family Storage, Pairing & Voice Note Delivery
-- Migration: 20261226000001_apna_private_family.sql
--
-- IMPORTANT:
--   Review before applying to production.
--   Enable Anonymous Sign-Ins in Supabase Dashboard -> Auth -> Providers
--   only if low-friction device pairing is desired.
--   Rollback: see 20261226000001_apna_private_family.rollback.sql
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 60),
  relationship text not null default 'Member' check (char_length(trim(relationship)) between 1 and 40),
  preferred_locale text not null default 'en-IN' check (preferred_locale in ('en-IN', 'hi-IN')),
  simple_view boolean not null default false,
  avatar_key text not null default 'rohan' check (avatar_key in ('rohan', 'dadi', 'anjali', 'papa')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Families
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Family Memberships (source of truth for access control)
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'active' check (status in ('active', 'removed')),
  display_name text not null check (char_length(trim(display_name)) between 1 and 60),
  relationship text not null default 'Member' check (char_length(trim(relationship)) between 1 and 40),
  preferred_locale text not null default 'en-IN' check (preferred_locale in ('en-IN', 'hi-IN')),
  simple_view boolean not null default false,
  avatar_key text not null default 'rohan' check (avatar_key in ('rohan', 'dadi', 'anjali', 'papa')),
  joined_at timestamptz not null default now(),
  removed_at timestamptz,
  unique (family_id, user_id)
);

create index if not exists idx_family_members_user_active
  on public.family_members (user_id, status);
create index if not exists idx_family_members_family_active
  on public.family_members (family_id, status);

-- 4. Expiring, Single-Use, Revocable Invitations (hash stored, never raw token)
create table if not exists public.family_invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique check (char_length(token_hash) = 64),
  intended_label text check (intended_label is null or char_length(trim(intended_label)) between 1 and 40),
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);

create index if not exists idx_family_invitations_family
  on public.family_invitations (family_id, created_at desc);

-- 5. Voice Notes (metadata only; audio bytes live in private storage bucket)
create table if not exists public.voice_notes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  transcript text not null check (char_length(trim(transcript)) between 1 and 2000),
  original_transcript text check (original_transcript is null or char_length(original_transcript) <= 2000),
  edited boolean not null default false,
  refined boolean not null default false,
  source_locale text not null check (source_locale in ('en-IN', 'hi-IN')),
  source_type text not null default 'live-mic' check (source_type in ('live-mic', 'typed')),
  duration_sec numeric(6,2) not null default 0 check (duration_sec >= 0 and duration_sec <= 35),
  audio_object_path text,
  audio_mime_type text,
  parent_note_id uuid references public.voice_notes(id) on delete set null,
  client_request_id text not null check (char_length(trim(client_request_id)) between 8 and 100),
  read_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id),
  unique (sender_id, client_request_id)
);

create index if not exists idx_voice_notes_family_created
  on public.voice_notes (family_id, created_at desc)
  where withdrawn_at is null;
create index if not exists idx_voice_notes_recipient
  on public.voice_notes (recipient_id, created_at desc)
  where withdrawn_at is null;

-- 6. Cached Family Radio Editions (scoped to note + target language + viewer)
create table if not exists public.radio_editions (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.voice_notes(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  target_locale text not null check (target_locale in ('en-IN', 'hi-IN')),
  headline text not null check (char_length(headline) <= 240),
  spoken_script text not null check (char_length(spoken_script) <= 1200),
  certainty text not null check (certainty in ('confirmed', 'tentative', 'question', 'mixed')),
  delivery_tone text not null default 'everyday' check (delivery_tone in ('everyday', 'positive', 'caring', 'tentative', 'sensitive', 'reminder')),
  suggested_question text check (suggested_question is null or char_length(suggested_question) <= 240),
  source_revision text not null,
  created_at timestamptz not null default now(),
  unique (note_id, target_locale, source_revision)
);

-- ============================================================================
-- Helper Function (active membership check used by RLS policies)
-- ============================================================================
create or replace function public.is_active_family_member(p_family_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.family_members
    where family_id = p_family_id
      and user_id = p_user_id
      and status = 'active'
  );
$$;

-- Atomic single-use invitation redemption (prevents concurrent double-use)
create or replace function public.redeem_family_invitation(
  p_token_hash text,
  p_display_name text,
  p_relationship text default 'Member',
  p_preferred_locale text default 'hi-IN',
  p_simple_view boolean default false,
  p_avatar_key text default 'dadi'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_invite public.family_invitations%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.family_invitations
  set redeemed_at = now(),
      redeemed_by = v_user_id
  where token_hash = p_token_hash
    and redeemed_at is null
    and revoked_at is null
    and expires_at > now()
  returning * into v_invite;

  if v_invite.id is null then
    raise exception 'Invitation is invalid, expired, revoked, or already used';
  end if;

  insert into public.family_members (
    family_id, user_id, role, status,
    display_name, relationship, preferred_locale, simple_view, avatar_key
  )
  values (
    v_invite.family_id, v_user_id, 'member', 'active',
    trim(p_display_name), trim(p_relationship), p_preferred_locale, p_simple_view, p_avatar_key
  )
  on conflict (family_id, user_id) do update
    set status = 'active',
        removed_at = null,
        display_name = excluded.display_name,
        relationship = excluded.relationship,
        preferred_locale = excluded.preferred_locale,
        simple_view = excluded.simple_view,
        avatar_key = excluded.avatar_key;

  return v_invite.family_id;
end;
$$;

-- ============================================================================
-- Enable Row Level Security (RLS) on ALL private tables
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invitations enable row level security;
alter table public.voice_notes enable row level security;
alter table public.radio_editions enable row level security;

-- Profiles: users read/update only their own profile
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Families: visible only to active members
create policy "families_select_member" on public.families
  for select using (public.is_active_family_member(id, auth.uid()));
create policy "families_insert_creator" on public.families
  for insert with check (auth.uid() = created_by);

-- Family members: visible only to active members of the same family
create policy "members_select_same_family" on public.family_members
  for select using (public.is_active_family_member(family_id, auth.uid()));
create policy "members_update_self" on public.family_members
  for update using (auth.uid() = user_id and status = 'active')
  with check (auth.uid() = user_id and status = 'active');

-- Invitations: only owner/active creator manages invitations directly
create policy "invitations_select_owner" on public.family_invitations
  for select using (
    exists (
      select 1 from public.family_members fm
      where fm.family_id = family_invitations.family_id
        and fm.user_id = auth.uid()
        and fm.status = 'active'
        and fm.role = 'owner'
    )
  );
create policy "invitations_insert_owner" on public.family_invitations
  for insert with check (
    auth.uid() = created_by
    and exists (
      select 1 from public.family_members fm
      where fm.family_id = family_invitations.family_id
        and fm.user_id = auth.uid()
        and fm.status = 'active'
        and fm.role = 'owner'
    )
  );
create policy "invitations_update_owner" on public.family_invitations
  for update using (
    exists (
      select 1 from public.family_members fm
      where fm.family_id = family_invitations.family_id
        and fm.user_id = auth.uid()
        and fm.status = 'active'
        and fm.role = 'owner'
    )
  );

-- Voice notes: STRICT recipient-scoped visibility.
-- Even other active members of the same family cannot read a private note.
create policy "voice_notes_select_sender_or_recipient" on public.voice_notes
  for select using (
    withdrawn_at is null
    and public.is_active_family_member(family_id, auth.uid())
    and (auth.uid() = sender_id or auth.uid() = recipient_id)
  );

create policy "voice_notes_insert_sender_only" on public.voice_notes
  for insert with check (
    auth.uid() = sender_id
    and public.is_active_family_member(family_id, auth.uid())
    and public.is_active_family_member(family_id, recipient_id)
  );

create policy "voice_notes_update_sender_withdraw" on public.voice_notes
  for update using (
    auth.uid() = sender_id
    and public.is_active_family_member(family_id, auth.uid())
  ) with check (auth.uid() = sender_id);

create policy "voice_notes_delete_sender_only" on public.voice_notes
  for delete using (
    auth.uid() = sender_id
    and public.is_active_family_member(family_id, auth.uid())
  );

-- Radio editions: visible only if the caller can read the underlying note
create policy "radio_editions_select_authorized" on public.radio_editions
  for select using (
    exists (
      select 1 from public.voice_notes vn
      where vn.id = radio_editions.note_id
        and vn.withdrawn_at is null
        and public.is_active_family_member(vn.family_id, auth.uid())
        and (auth.uid() = vn.sender_id or auth.uid() = vn.recipient_id)
    )
  );

-- ============================================================================
-- Private Audio Storage Bucket & Restrictive Policies
-- Path convention: <family_id>/<note_id>.<ext>
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'family-audio',
  'family-audio',
  false,
  10485760,
  array[
    'audio/webm',
    'audio/mp4',
    'audio/x-m4a',
    'audio/m4a',
    'audio/ogg',
    'audio/wav',
    'audio/x-wav',
    'audio/mpeg',
    'audio/aac',
    'audio/flac'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "family_audio_select_authorized" on storage.objects
  for select using (
    bucket_id = 'family-audio'
    and exists (
      select 1 from public.voice_notes vn
      where vn.audio_object_path = storage.objects.name
        and vn.withdrawn_at is null
        and public.is_active_family_member(vn.family_id, auth.uid())
        and (auth.uid() = vn.sender_id or auth.uid() = vn.recipient_id)
    )
  );

create policy "family_audio_insert_member" on storage.objects
  for insert with check (
    bucket_id = 'family-audio'
    and public.is_active_family_member(
      nullif(split_part(name, '/', 1), '')::uuid,
      auth.uid()
    )
  );

create policy "family_audio_delete_sender" on storage.objects
  for delete using (
    bucket_id = 'family-audio'
    and exists (
      select 1 from public.voice_notes vn
      where vn.audio_object_path = storage.objects.name
        and vn.sender_id = auth.uid()
    )
  );

-- Enable Realtime only on voice_notes (RLS filters events per subscriber)
alter publication supabase_realtime add table public.voice_notes;
