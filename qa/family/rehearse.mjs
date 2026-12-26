// Offline only. The supplied directory must contain reviewed APNA migrations.
// No network, project settings, credentials, persistent DB or user data.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const dir = process.argv[2];
assert(dir, "Pass a directory with the three reviewed migration files");
const files = [
  "20261226000001_apna_private_family.sql",
  "20261226000002_grant_authenticated_table_access.sql",
  "20261226000003_security_search_path_and_service_grants.sql",
];
assert.deepEqual((await readdir(dir)).filter(f => f.endsWith(".sql")).sort(), files,
  "Unexpected SQL set. Review changes before updating this rehearsal.");

const db = new PGlite({ extensions: { pgcrypto } });
const sql = async (query, params = []) => (await db.query(query, params)).rows;
const scalar = async (...args) => {
  const rows = await sql(...args);
  assert.equal(rows.length, 1);
  return Object.values(rows[0])[0];
};
const actor = async id => {
  await db.exec("reset role; set role authenticated");
  await sql("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  assert.equal(await scalar("select auth.uid()"), id);
};
const visible = async (notes, clips) => {
  assert.equal(await scalar("select count(*) from public.voice_notes"), notes);
  assert.equal(await scalar("select count(*) from storage.objects"), clips);
};
const [a, b, c, d, original, reply] = [1,2,3,4,5,6].map(n =>
  `00000000-0000-4000-8000-00000000000${n}`);
const insert = `insert into public.voice_notes
  (id,family_id,sender_id,recipient_id,transcript,source_locale,client_request_id,
   parent_note_id,audio_object_path,source_type)
  values ($1,$2,$3,$4,'Fixture',$5,$6,$7,$8,$9)`;
const invite = `insert into public.family_invitations
  (family_id,created_by,token_hash,expires_at) values ($1,$2,$3,now()+interval '1 hour')`;
const redeem = "select public.redeem_family_invitation($1,'Fixture')";
const first = "1".repeat(64);
const second = "2".repeat(64);

try {
  // Model only the SQL surfaces needed by these migrations.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text, primary key(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema auth, storage to anon, authenticated;
    grant select, insert, update, delete on storage.objects to anon, authenticated;
    create publication supabase_realtime;
  `);
  for (const file of files) await db.exec(await readFile(join(dir, file), "utf8"));
  // Reproduce broad project defaults as direct grants in this
  // disposable DB. Use privilege inspection only, never destructive statements.
  const tables = ["profiles", "families", "family_members", "family_invitations",
    "voice_notes", "radio_editions"].map(name => "public." + name);
  const excess = () => scalar(`select count(*) from unnest($1::text[]) t(rel)
    cross join unnest(array['anon','authenticated']) r(actor)
    cross join unnest(array['TRUNCATE','TRIGGER','REFERENCES']) p(priv)
    where has_table_privilege(r.actor,t.rel,p.priv)`, [tables]);
  await db.exec(`grant truncate, trigger, references on table ${tables.join(", ")}
    to anon, authenticated`);
  assert.equal(await excess(), 36);
  const candidate = await readFile(new URL(
    "./candidates/20261226090400_limit_family_table_grants.sql", import.meta.url), "utf8");
  await db.exec("begin");
  await db.exec(candidate);
  assert.equal(await excess(), 0);
  await db.exec("rollback");
  assert.equal(await excess(), 36);
  await db.exec(candidate);
  await db.exec(candidate);
  assert.equal(await excess(), 0);
  console.log("PASS client privilege reduction, transaction rollback and repeat application");
  assert.equal(await scalar(`select count(*) from pg_tables where schemaname='public'
    and rowsecurity and tablename in ('families','profiles','family_members',
    'family_invitations','voice_notes','radio_editions')`), 6);
  assert.equal(await scalar("select public from storage.buckets where id='family-audio'"), false);
  for (const id of [a,b,c,d]) await sql("insert into auth.users values ($1)", [id]);
  await db.exec("set role anon");
  await assert.rejects(sql("select * from public.voice_notes"), { code: "42501" });
  await assert.rejects(sql("select * from public.create_family_with_owner('Home','A')"),
    { code: "42501" });
  console.log("PASS migrations, RLS flags, private bucket and anonymous grants");

  await actor(a);
  const family = await scalar("select family_id from public.create_family_with_owner('Home','A')");
  for (const token of [first,second]) await sql(invite, [family,a,token]);
  await actor(b);
  assert.equal(await scalar(redeem, [first]), family);
  await actor(c);
  await assert.rejects(sql(redeem,[first]), /invalid, expired, revoked, or already used/);
  await scalar("select family_id from public.create_family_with_owner('Elsewhere','C')");
  await actor(d);
  assert.equal(await scalar(redeem,[second]), family);
  console.log("PASS pairing and single-use redemption");

  await actor(a);
  const path = `${family}/${original}.webm`;
  const note = [original,family,a,b,"en-IN","fixture-1",null,path,"live-mic"];
  await sql("insert into storage.objects values ('family-audio',$1)", [path]);
  await sql(insert,note);
  await assert.rejects(sql(insert,[reply,...note.slice(1,7),null,"typed"]), { code: "23505" });
  await visible(1,1);
  await actor(b);
  await visible(1,1);
  await sql(insert,[reply,family,b,a,"hi-IN","fixture-2",original,null,"typed"]);
  await actor(a);
  assert.equal(await scalar("select parent_note_id from public.voice_notes where id=$1",[reply]), original);
  await visible(2,1);
  console.log("PASS message metadata, duplicate rejection and linked reply");

  for (const id of [c,d]) {
    await actor(id);
    await visible(0,0);
    assert.equal(await scalar("select public.mark_voice_note_read($1)",[original]),false);
  }
  await actor(a);
  assert.equal(await scalar("select public.remove_family_member($1,$2)",[family,b]),true);
  await actor(b);
  await visible(0,0);
  await actor(a);
  assert.equal(await scalar("select public.withdraw_voice_note($1)",[original]),path);
  await visible(1,0);
  console.log("PASS outsider, non-recipient, removal and withdrawal visibility");
  // Storage deletion is a separate operation from hiding the row.
  await db.exec("reset role");
  assert.equal(await scalar("select count(*) from storage.objects"),1);
  const inventory = await db.exec(await readFile(new URL("./inspect.sql", import.meta.url), "utf8"));
  const results = inventory.filter(result => result.rows.length);
  assert.equal(results[0].rows.length,7);
  assert.equal(results[1].rows.length,21);
  assert.equal(results[2].rows.length,6);
  assert.equal(results[3].rows[0].public,false);
  assert.equal(results[4].rows[0].notes,2);
  assert.deepEqual(results[5].rows[0], {bucket_objects:1, unlinked:0, linked_to_withdrawn:1});
  assert.equal(results[6].rows[0].active_notes_missing_media,0);
  console.log("PASS read-only inventory against local fixtures");
  console.log("Confirmed withdrawal alone retains object metadata. Verify API cleanup separately.");
} finally {
  await db.close();
}
