#!/usr/bin/env bash
# Restore the actual hosted archive into an isolated disposable container.
# Never contacts the hosted database; no hosted credentials or remote changes.
set +x
set -euo pipefail
umask 077
# Verify a completed archive before Docker startup; no credential prompt.
command -v python3 >/dev/null || { echo 'BLOCKED: python3 missing'; exit 2; }
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
dir=$(python3 "$script_dir/n23-select-backup.py")
echo 'PASS: completed private archive checksum verified'
if [[ ${1:-} == --preflight ]]; then
  echo 'REMOTE_RESTORE=NOT_VERIFIED; REMOTE_MIGRATIONS=0'
  exit 0
fi
if [[ $# != 0 ]]; then echo 'BLOCKED: unexpected argument'; exit 2; fi
for c in docker openssl timeout; do
  command -v "$c" >/dev/null || { echo "BLOCKED: $c missing"; exit 2; }
done
for required in n24-fingerprint.sql n24-source-fingerprint.json n24-compare-fingerprint.py; do
  test -s "$script_dir/$required" || { echo "BLOCKED: missing N24 fingerprint input: $required"; exit 2; }
done
docker info >/dev/null
image=supabase/postgres:17.6.1.136
name="nargis-hosted-restore-$(openssl rand -hex 6)"
pw=$(openssl rand -hex 32)
cleanup() { docker rm -fv "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT
echo 'Starting isolated Supabase PostgreSQL image (no network or published ports).'
timeout 600 docker pull "$image" >/dev/null
docker image inspect "$image" --format '{{index .RepoDigests 0}}'
docker run -d --name "$name" --network none \
  -e POSTGRES_PASSWORD="$pw" -e PGPASSWORD="$pw" \
  -e POSTGRES_HOST=/var/run/postgresql -e PGPORT=5432 -e POSTGRES_PORT=5432 \
  -e POSTGRES_DB=postgres -e PGDATABASE=postgres \
  -e JWT_SECRET="$(openssl rand -hex 32)" -e JWT_EXP=3600 \
  "$image" postgres -c config_file=/etc/postgresql/postgresql.conf \
  > /dev/null
unset pw
ready=0
for i in $(seq 1 90); do
  if docker exec "$name" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then ready=1; break; fi
  sleep 2
done
if [[ $ready != 1 ]]; then
  docker logs "$name" >"$dir/restore-container.log" 2>&1 || true
  echo 'BLOCKED: isolated container did not become ready; log kept private.'
  exit 2
fi
# Use a superuser only in this offline temporary instance, preserving archived ACLs/owners.
role=
for candidate in supabase_admin postgres; do
  if [[ $(docker exec "$name" psql -X -U "$candidate" -d postgres -Atc "select rolsuper from pg_roles where rolname=current_user" 2>/dev/null || true) == t ]]; then
    role=$candidate; break
  fi
done
test -n "$role" || { echo 'BLOCKED: local restore administrator unavailable'; exit 2; }
docker exec "$name" psql -X -U "$role" -d postgres -v ON_ERROR_STOP=1 \
  -c 'create database nargis_archive_test template template0;' >/dev/null
echo 'Restoring full archive; no skipping of failed objects, ACLs or owners.'
if ! docker exec -i "$name" pg_restore -U "$role" -d nargis_archive_test \
    --exit-on-error --single-transaction <"$dir/database.dump" >"$dir/restore.log" 2>&1; then
  echo 'BLOCKED: full archive restore failed; detailed log kept in the private backup directory.'
  echo 'REMOTE_RESTORE=NOT_VERIFIED; REMOTE_MIGRATIONS=0'
  # Show only the error category, not row values or dumped SQL.
  python3 - "$dir/restore.log" <<'PY'
import sys
from pathlib import Path
s=Path(sys.argv[1]).read_text(errors="replace").lower()
for k in ["permission denied","already exists","does not exist","could not open extension","extension","unsupported version","unrecognized configuration parameter","invalid command","role"]:
    if k in s:
        print("Diagnostic category:",k)
PY
  exit 2
fi
echo 'PASS: full database archive restored without pg_restore errors.'
actual=$(docker exec "$name" psql -X -U "$role" -d nargis_archive_test -v ON_ERROR_STOP=1 -Atc \
 "select (select count(*) from public.areas),(select count(*) from public.categories),(select count(*) from nargis_private.owner_invitation),(select count(*) from auth.users),(select count(*) from storage.objects),(select count(*) from storage.buckets),(select count(*) from public.businesses),(select count(*) from public.community_posts),(select count(*) from public.admin_members),(select count(*) from public.profiles),(select count(*) from supabase_migrations.schema_migrations),(select count(*) from pg_tables where schemaname='public'),(select count(*) from pg_tables where schemaname='public' and rowsecurity);")
printf 'Restored counts: %s\n' "$actual"
test "$actual" = '2|15|1|0|0|0|0|0|0|0|9|20|20' || { echo 'BLOCKED: counts differ from the verified remote snapshot'; exit 2; }
docker exec "$name" psql -X -U "$role" -d nargis_archive_test -v ON_ERROR_STOP=1 -Atc \
 "select version from supabase_migrations.schema_migrations order by version;" >"$dir/restored-migrations.txt"
printf '%s\n' 20261203104203 20261203105200 20261203123930 20261203124818 20261203130153 20261203131708 20261203132220 20261203133007 20261203161659 >"$dir/expected-migrations.txt"
cmp "$dir/restored-migrations.txt" "$dir/expected-migrations.txt"
echo 'PASS: actual hosted archive restored; selected counts, RLS and migration history match.'
# N24: fail closed on definition or public taxonomy drift, even when row counts match.
# --single-transaction makes SET LOCAL deterministic; -qAt emits only the JSON row.
docker exec -i "$name" psql -X -qAt -U "$role" -d nargis_archive_test \
  -v ON_ERROR_STOP=1 --single-transaction --file=- \
  <"$script_dir/n24-fingerprint.sql" >"$dir/restored-fingerprint.json"
python3 "$script_dir/n24-compare-fingerprint.py" \
  "$script_dir/n24-source-fingerprint.json" "$dir/restored-fingerprint.json"
echo 'PASS: archive matches the recorded N24 source fingerprint; refresh the live source before remote apply.'
echo 'Global roles/settings and managed-service recovery are not certified by a database archive alone.'
echo 'REMOTE_MIGRATIONS=0; RELEASE_READINESS=BLOCKED'
echo 'Keep backup and all logs private, outside GitHub.'
