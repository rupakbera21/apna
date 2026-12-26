-- Read-only inventory. Run only on the verified APNA project after confirming
-- these tables exist. No transcripts, identifiers, bucket paths or user details.
begin transaction read only;

select tablename, rowsecurity,
  (select count(*) from pg_policies p where p.schemaname=t.schemaname
    and p.tablename=t.tablename) as policy_count
from pg_tables t
where (schemaname='public' and tablename in
  ('profiles','families','family_members','family_invitations','voice_notes','radio_editions'))
   or (schemaname='storage' and tablename='objects')
order by tablename;

select r.actor, t.rel, array_agg(op.priv order by op.priv)
  filter (where has_table_privilege(r.actor,t.rel,op.priv)) as effective_privileges
from unnest(array['anon','authenticated','service_role']) r(actor)
cross join unnest(array['public.profiles','public.families','public.family_members',
  'public.family_invitations','public.voice_notes','public.radio_editions','storage.objects']) t(rel)
cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) op(priv)
group by r.actor,t.rel order by r.actor,t.rel;

select p.proname, p.prosecdef as runs_as_owner,
  has_function_privilege('anon',p.oid,'execute') as anon_execute,
  has_function_privilege('authenticated',p.oid,'execute') as user_execute
from pg_proc p where pronamespace='public'::regnamespace and proname in
  ('create_family_with_owner','remove_family_member','redeem_family_invitation',
   'mark_voice_note_read','withdraw_voice_note','is_active_family_member')
order by p.proname;

select public, file_size_limit, allowed_mime_types
from storage.buckets where id='family-audio';

select (select count(*) from auth.users) as auth_users,
  (select count(*) from public.families) as families,
  (select count(*) from public.family_members) as memberships,
  (select count(*) from public.family_invitations) as invites,
  (select count(*) from public.voice_notes) as notes,
  (select count(*) from public.radio_editions) as editions,
  to_regclass('supabase_migrations.schema_migrations') is not null as has_history_table;

-- Candidates only. An upload can legitimately precede the metadata insert.
select count(*) as bucket_objects,
  count(*) filter (where n.id is null) as unlinked,
  count(*) filter (where n.withdrawn_at is not null) as linked_to_withdrawn
from storage.objects o left join public.voice_notes n on n.audio_object_path=o.name
where o.bucket_id='family-audio';

select count(*) as active_notes_missing_media
from public.voice_notes n where n.audio_object_path is not null
  and n.withdrawn_at is null and not exists (
    select 1 from storage.objects o
    where o.bucket_id='family-audio' and o.name=n.audio_object_path
  );

commit;
