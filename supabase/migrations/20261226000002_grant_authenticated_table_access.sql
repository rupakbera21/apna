-- ============================================================================
-- APNA Day 2.2 — Explicit Minimum-Privilege Table Grants for `authenticated`
-- Migration: 20261226000002_grant_authenticated_table_access.sql
--
-- Required when Supabase "Grant API access to new tables automatically" is OFF.
-- Row Level Security (RLS) policies continue to enforce every row-level rule.
-- ============================================================================

grant usage on schema public to authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.families to authenticated;
grant select, update on public.family_members to authenticated;
grant select, insert, update on public.family_invitations to authenticated;
grant select, insert, delete on public.voice_notes to authenticated;
grant select on public.radio_editions to authenticated;
