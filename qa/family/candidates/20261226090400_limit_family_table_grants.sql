-- Candidate only. Reconcile deployed versions and review role inheritance first.
-- No owner, service_role, Storage, function or default privilege changes.
revoke truncate, references, trigger on table
  public.profiles,
  public.families,
  public.family_members,
  public.family_invitations,
  public.voice_notes,
  public.radio_editions
from anon, authenticated;
