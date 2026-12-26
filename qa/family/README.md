# Private family verification

Use this suite independently of the signed-out app. The migrations are owned by
[PR #4](https://github.com/rupakbera21/apna/pull/4) and deliberately not duplicated here.
The rehearsal reads the three forward files at `a47d4ea82a83638a50a0efdb262e43525f94ff10`.
It creates a fresh in-memory PostgreSQL instance, minimal Auth and Storage fixtures
and synthetic users. It does not connect to Supabase. The only package install
is isolated from the application lockfile.

## Reproduce from a Git checkout

Run in Bash from the repository root with Node 24. Fetch the reviewed Git
objects first if your checkout is shallow. Inspect any changed SQL before running it.

```bash
set -euo pipefail
ref=a47d4ea82a83638a50a0efdb262e43525f94ff10
git cat-file -e "$ref^{commit}"
work=$(mktemp -d)
git archive "$ref" supabase/migrations | tar -x -C "$work"
cp -R qa/family/{rehearse.mjs,inspect.sql,candidates} "$work/"
npm install --prefix "$work" --ignore-scripts --no-fund --no-audit @electric-sql/pglite@0.6.4
node "$work/rehearse.mjs" "$work/supabase/migrations"
```

A nonzero exit blocks acceptance. Inspect the console groups for RLS, anonymous
grants, invite replay, duplicate rejection, reply parent, unrelated household,
same-family non-recipient, member removal, withdrawal and inventory. This tests
SQL with simulated identities and metadata. A hidden object can still exist.
No HTTP delivery, JWT validation, audio bytes, Realtime events or file deletion
are proven here. Keep private mode off.

## Candidate privilege migration

`candidates/20261226090400_limit_family_table_grants.sql` is staged outside
automatic migration discovery while the backend PR and version history are
being reconciled. The rehearsal models extra direct client grants, checks all
36 privilege combinations, rehearses transaction rollback, applies the change
twice and exercises app operations with the reduced roles. No live changes.
Before promotion, review direct and inherited access and confirm the migration
version is unused. Capture the existing ACLs privately. In an isolated clone,
apply inside a transaction and rerun the inventory before commit. Roll back
the transaction on any mismatch. If already committed, use a reviewed forward
repair for any required missing privilege. Never restore broad grants blindly.

## Read-only reconciliation

1. Confirm project name, region and configured URL match the intended target
   locally, in Preview and in Production separately. Report only match and
   presence booleans. Check Auth email OTP delivery settings, allowed redirects,
   anonymous sign-in status and the server-side gate independently of UI flags.
2. Compare deployed tables, migration versions and recorded history with all
   three reviewed files. If history is empty and objects exist, stop. Do not
   replay the migrations. Reconcile the actual definitions and versions first.
3. On the verified project with all six tables, run `inspect.sql` in a trusted
   read-only admin session. A missing relation, insufficient visibility or
   timeout means unknown. Check RLS on six tables and storage.objects, effective
   grants for each role, no anonymous RPC execution, private family-audio,
   10 MiB bucket limit, MIME list and aggregate media counts. Review unexpected
   privileges, especially server grants, before enabling. Verify the policies
   themselves and test as ordinary users. Admin results cannot prove isolation.
4. Compare to a known pre-test baseline. Recheck after uploads settle. Treat
   unlinked media and withdrawn media separately. Counts alone never establish
   ownership. Do not remove anything based on this inventory.

## Staging acceptance and recovery

Use only an approved isolated target and synthetic accounts. Record SHA,
platform, date, pass/fail/untested and redacted counts for each step.

- Sign in A and B separately via verified OTP. Pair once. Confirm invite reuse
  and expiry fail. Keep C outside and D in the family as a non-recipient.
- A sends one fictional English clip to B. Retry the same request concurrently
  and refresh both sessions. Require one row, one clip and no false success.
  Confirm B can play the original and labelled Hindi narration. Have B start a
  Hindi reply, receive another note, finish and confirm the exact parent on A.
- C and D must not read notes, download or sign media, receive payloads, or
  modify A/B content. Recheck after removing B in the test fixture. Check old
  signed URL expiry separately from denial of new URLs. Verify that the public
  demo cannot access private data and that sign-out clears cached content.
- Exercise failed upload, failed metadata insert, withdrawal and failed cleanup
  in isolation. Verify both visibility and actual object counts. Confirm a
  retry cannot falsely report removal. Verify send-only creates no memory or
  question. Test explicit save and revocation separately when implemented.
- On failure keep the gate off, stop writes and retain evidence. Restore a
  known-good app release only with approval. Preserve data, compare a verified
  backup in isolation and review a forward repair. Never run the destructive
  rollback against a shared project or edit Storage metadata directly.
