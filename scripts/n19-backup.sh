#!/usr/bin/env bash
# Read-only backup of the approved development project. No migrations, restores or uploads.
set -euo pipefail
umask 077
for cmd in supabase docker psql python3 sha256sum; do
 command -v "$cmd" >/dev/null || { echo "BLOCKED: $cmd missing" >&2; exit 2; }
done
if [[ ${1:-} == --preflight ]]; then docker info >/dev/null; echo 'Tools available; no database access attempted.'; exit 0; fi
: "${NARGIS_DEV_DB_URL:?Set securely in local environment; never paste into chat}"
: "${NARGIS_BACKUP_DIR:?Choose private absolute output directory outside repo}"
python3 - <<'PY'
from urllib.parse import urlsplit,unquote
import os,pathlib,sys
u=urlsplit(os.environ['NARGIS_DEV_DB_URL']); ref='bgvexegmjzzwjnovikqx'
valid=u.scheme in ('postgres','postgresql') and (u.hostname=='db.'+ref+'.supabase.co' or (u.hostname and u.hostname.endswith('.pooler.supabase.com') and unquote(u.username or '')=='postgres.'+ref)) and u.port in (None,5432) and u.path=='/postgres'
p=pathlib.Path(os.environ['NARGIS_BACKUP_DIR']); repo=pathlib.Path.cwd().resolve()
if not valid or not p.is_absolute() or p.resolve().is_relative_to(repo): sys.exit('BLOCKED: unexpected database or output location')
PY
[[ ! -e "$NARGIS_BACKUP_DIR" ]] || { echo 'BLOCKED: output path must not exist'; exit 2; }
docker info >/dev/null
mkdir -m 700 "$NARGIS_BACKUP_DIR"
# Avoid tracing commands/credentials. Run in a private trusted shell only.
for kind in roles schema data; do
 case "$kind" in roles) flags=(--role-only);; schema) flags=();; data) flags=(--data-only --use-copy);; esac
 supabase db dump --db-url "$NARGIS_DEV_DB_URL" -f "$NARGIS_BACKUP_DIR/$kind.sql" "${flags[@]}"
 test -s "$NARGIS_BACKUP_DIR/$kind.sql"
done
(cd "$NARGIS_BACKUP_DIR"; sha256sum roles.sql schema.sql data.sql > SHA256SUMS; sha256sum -c SHA256SUMS)
echo 'Dump files created. NOT verified for restoration. Do not apply pending migrations until isolated restore succeeds.'
