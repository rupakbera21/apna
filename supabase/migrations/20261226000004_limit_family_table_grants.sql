-- ============================================================================
-- APNA Day 2.2E — Revoke Unnecessary Table Privileges from anon & authenticated
-- Migration: 20261226000004_limit_family_table_grants.sql
--
-- Candidate prepared for review; NOT applied to hosted DB in this pass.
-- Derived from d98c865:qa/family/candidates/20261226090400_limit_family_table_grants.sql
-- Keeps required SELECT/INSERT/UPDATE/DELETE grants, RLS, service_role, and RPCs.
-- ============================================================================

revoke truncate, references, trigger on table
  public.profiles,
  public.families,
  public.family_members,
  public.family_invitations,
  public.voice_notes,
  public.radio_editions
from anon, authenticated;
