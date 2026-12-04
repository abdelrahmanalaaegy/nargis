#!/usr/bin/env bash
# Read-only hosted Nargis backup attempt; no remote DDL or restore.
set +x
set -euo pipefail
umask 077
for c in docker curl openssl timeout sha256sum; do
  command -v "$c" >/dev/null || { echo "BLOCKED: $c missing"; exit 2; }
done
docker info >/dev/null
host=aws-1-eu-west-1.pooler.supabase.com
user=postgres.bgvexegmjzzwjnovikqx
dir=$(mktemp -d "$HOME/nargis-hosted-backup.XXXXXXXX")
ca="$dir/prod-ca-2021.crt"
curl --fail --silent --show-error --proto '=https' --tlsv1.2 --max-time 60 \
  'https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt' -o "$ca"
openssl x509 -in "$ca" -noout -subject -issuer -dates
openssl x509 -in "$ca" -checkend 0 -noout
# Authenticate the server certificate before entering any database credential.
timeout 30 openssl s_client -starttls postgres -connect "$host:5432" \
  -servername "$host" -verify_hostname "$host" -CAfile "$ca" \
  -verify_return_error </dev/null >"$dir/tls-check.txt" 2>&1 || {
    echo 'BLOCKED: server certificate verification failed; no password requested.'
    tail -15 "$dir/tls-check.txt"
    exit 2
  }
grep -Fq 'Verify return code: 0 (ok)' "$dir/tls-check.txt"
echo 'PASS: TLS certificate and hostname verified'
echo 'Enter database password at the hidden prompt (not in chat).'
docker run --rm -it --user "$(id -u):$(id -g)" \
  -v "$dir:/backup" \
  -e PGSSLMODE=verify-full -e PGSSLROOTCERT=/backup/prod-ca-2021.crt \
  -e PGCONNECT_TIMEOUT=20 -e 'PGOPTIONS=-c default_transaction_read_only=on' \
  postgres:17 pg_dump -h "$host" -p 5432 -U "$user" -d postgres -W -Fc \
  -f /backup/database.dump
test -s "$dir/database.dump"
docker run --rm --network none --user "$(id -u):$(id -g)" \
  -v "$dir:/backup:ro" postgres:17 pg_restore --list /backup/database.dump >"$dir/archive-list.txt"
(cd "$dir"; sha256sum database.dump > SHA256SUMS; sha256sum -c SHA256SUMS)
echo "Private backup directory: $dir"
echo 'PASS: database archive created and readable; restore NOT verified.'
echo 'REMOTE_RESTORE=NOT_VERIFIED; REMOTE_MIGRATIONS=0'
echo 'Do not upload the archive, logs or credentials to GitHub.'
