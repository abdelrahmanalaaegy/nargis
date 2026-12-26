#!/usr/bin/env bash
set -euo pipefail

# Exercise the same symmetric pair through two independent PostgreSQL sessions.
# Session A deliberately holds the pair's advisory transaction lock before it
# invokes the RPC; session B starts while A holds it and must wait, then reuse
# the row created by A instead of inserting the reverse duplicate.

source_id="$(psql -X -v ON_ERROR_STOP=1 -Atq -c "select id from public.business_subcategories where name='ألبان وجبن' and enabled=true limit 1")"
target_id="$(psql -X -v ON_ERROR_STOP=1 -Atq -c "select id from public.business_subcategories where name='مخابز ومخبوزات' and enabled=true limit 1")"
admin_id="10000000-0000-0000-0000-000000000001"

if [[ -z "$source_id" || -z "$target_id" ]]; then
  echo "Concurrency fixture subcategories are missing" >&2
  exit 1
fi

lock_sql="select pg_advisory_xact_lock(hashtextextended(least('$source_id'::uuid,'$target_id'::uuid)::text || ':' || greatest('$source_id'::uuid,'$target_id'::uuid)::text,0));"

PGAPPNAME=nargis_recommendation_concurrency_a psql -X -v ON_ERROR_STOP=1 -qAt > /tmp/nargis-recommendation-a.out <<SQL &
begin;
select set_config('request.jwt.claim.sub','$admin_id',true);
$lock_sql
select pg_sleep(2);
select public.business_recommendation_admin_save_v1(null,'$source_id','$target_id','similar',11,true)->>'id';
commit;
SQL
pid_a=$!

# Do not launch B until A is confirmed inside the transaction while holding
# the advisory lock. This makes the overlap deterministic, not timing-based.
ready=false
for _ in $(seq 1 50); do
  if [[ "$(psql -X -v ON_ERROR_STOP=1 -Atq -c "select exists(select 1 from pg_stat_activity where application_name='nargis_recommendation_concurrency_a' and state='active' and query like '%pg_sleep%')")" == "t" ]]; then
    ready=true
    break
  fi
  sleep 0.1
done
if [[ "$ready" != "true" ]]; then
  kill "$pid_a" 2>/dev/null || true
  wait "$pid_a" || true
  echo "Session A did not acquire the pair lock in time" >&2
  exit 1
fi

PGAPPNAME=nargis_recommendation_concurrency_b psql -X -v ON_ERROR_STOP=1 -qAt > /tmp/nargis-recommendation-b.out <<SQL
begin;
select set_config('request.jwt.claim.sub','$admin_id',true);
select public.business_recommendation_admin_save_v1(null,'$target_id','$source_id','similar',12,true)->>'id';
commit;
SQL

wait "$pid_a"

id_a="$(tail -n 1 /tmp/nargis-recommendation-a.out)"
id_b="$(tail -n 1 /tmp/nargis-recommendation-b.out)"
if [[ -z "$id_a" || "$id_a" != "$id_b" ]]; then
  echo "Concurrent reverse writes did not reuse one relation id (A=$id_a, B=$id_b)" >&2
  cat /tmp/nargis-recommendation-a.out /tmp/nargis-recommendation-b.out >&2
  exit 1
fi

active_count="$(psql -X -v ON_ERROR_STOP=1 -Atq -c "select count(*) from public.business_recommendation_relations where relationship_type='similar' and is_active=true and least(source_subcategory_id,target_subcategory_id)=least('$source_id'::uuid,'$target_id'::uuid) and greatest(source_subcategory_id,target_subcategory_id)=greatest('$source_id'::uuid,'$target_id'::uuid)")"
if [[ "$active_count" != "1" ]]; then
  echo "Expected exactly one active similar relation after concurrent writes, got $active_count" >&2
  exit 1
fi

complementary_count="$(psql -X -v ON_ERROR_STOP=1 -Atq -c "select count(*) from public.business_recommendation_relations where relationship_type='complementary' and is_active=true and source_subcategory_id='$target_id'::uuid and target_subcategory_id='$source_id'::uuid")"
if [[ "$complementary_count" != "1" ]]; then
  echo "Concurrent similar writes must preserve the reverse complementary relation, got $complementary_count" >&2
  exit 1
fi

psql -X -v ON_ERROR_STOP=1 -q -c "update public.business_recommendation_relations set is_active=false,updated_at=now() where id='$id_a'::uuid"
echo "PASS: two concurrent reverse RPC writes reused relation $id_a; exactly one active symmetric pair remained."
