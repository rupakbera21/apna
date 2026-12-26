-- ============================================================================
-- Rollback for 20261226000001_apna_private_family.sql
-- WARNING: Permanently deletes private family metadata & storage policies.
-- Export any needed data before running in production.
-- ============================================================================

drop policy if exists "family_audio_delete_sender" on storage.objects;
drop policy if exists "family_audio_insert_member" on storage.objects;
drop policy if exists "family_audio_select_authorized" on storage.objects;

alter publication supabase_realtime drop table if exists public.voice_notes;

drop table if exists public.radio_editions;
drop table if exists public.voice_notes;
drop table if exists public.family_invitations;
drop table if exists public.family_members;
drop table if exists public.families;
drop table if exists public.profiles;

drop function if exists public.redeem_family_invitation(text, text, text, text, boolean, text);
drop function if exists public.is_active_family_member(uuid, uuid);

-- Note: Supabase requires emptying the bucket before deleting it via SQL/API.
-- delete from storage.buckets where id = 'family-audio';
