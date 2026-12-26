-- ============================================================================
-- Rollback for 20261226000001_apna_private_family.sql
-- Stored OUTSIDE supabase/migrations/ so forward migration runners skip it.
-- WARNING: Permanently deletes private family metadata & storage policies.
-- ============================================================================

drop policy if exists "family_audio_delete_sender" on storage.objects;
drop policy if exists "family_audio_insert_member" on storage.objects;
drop policy if exists "family_audio_select_authorized" on storage.objects;

do $$
begin
  if exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'voice_notes'
  ) then
    execute 'alter publication supabase_realtime drop table public.voice_notes';
  end if;
end;
$$;

drop table if exists public.radio_editions;
drop table if exists public.voice_notes;
drop table if exists public.family_invitations;
drop table if exists public.family_members;
drop table if exists public.families;
drop table if exists public.profiles;

drop function if exists public.withdraw_voice_note(uuid);
drop function if exists public.mark_voice_note_read(uuid);
drop function if exists public.redeem_family_invitation(text, text, text, text, boolean, text);
drop function if exists public.remove_family_member(uuid, uuid);
drop function if exists public.create_family_with_owner(text, text, text, text, boolean, text);
drop function if exists public.validate_voice_note_integrity();
drop function if exists public.protect_family_member_admin_fields();
drop function if exists public.is_active_family_member(uuid, uuid);
