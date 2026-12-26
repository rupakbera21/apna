-- ============================================================================
-- APNA Day 2.2D — Security Advisor search_path Fix & service_role Grants
-- Migration: 20261226000003_security_search_path_and_service_grants.sql
-- ============================================================================

-- Fix mutable search_path security advisor warnings on trigger functions
alter function public.protect_family_member_admin_fields() set search_path = public;
alter function public.validate_voice_note_integrity() set search_path = public;

-- Explicit grants for server-only service_role (needed when auto-grants are OFF)
grant usage on schema public to service_role;
grant all on table public.profiles to service_role;
grant all on table public.families to service_role;
grant all on table public.family_members to service_role;
grant all on table public.family_invitations to service_role;
grant all on table public.voice_notes to service_role;
grant all on table public.radio_editions to service_role;
