# NARGIS Supabase migration ledger alignment — 2026-12-26

## Scope

This audit concerns the Supabase project reference `tvjghotcgsdzafnkeudn`, currently displayed as `nargis`. Earlier operations documentation identified this same project as `nargis-phone-staging`; it is the staging project used for isolated validation. The separate production Supabase project was not accessed or modified.

## Snapshot

At the time of this audit:

- Remote Supabase migration history: **144** entries.
- Repository `supabase/migrations` files: **147**.
- Exact migration-name matches: **122**.
- Remote names with no exact local-name match: **22**.
- Local names with no exact remote-name match: **25**.

These counts are name-based, not proof that every unmatched entry is unapplied. Some history differences may represent consolidated baselines, renamed migrations, or migrations applied through the Supabase MCP workflow. Do not infer that all local-only files should be pushed or that all remote-only entries should be recreated.

## Recent migration versions aligned in this change

The following SQL contents were already applied to the staging project and recorded in its remote history. The repository filenames previously used different timestamp prefixes. This change renames the files only; it does not alter SQL or apply migrations.

| Migration | Previous local prefix | Recorded remote version |
|---|---:|---:|
| `dynamic_commercial_venues_and_mall_link` | `20261226010000` | `20261226011700` |
| `business_related_recommendations` | `20261226020000` | `20261226011710` |
| `business_recommendation_admin` | `20261226030000` | `20261226011717` |
| `nargis_important_places_active_session_guards_v1` | `20261226040000` | `20261226020723` |
| `nargis_important_places_single_select_policy_v2` | `20261226030000` | `20261226023712` |

The new filenames now match the versions recorded by Supabase, preventing these four already-applied migrations from appearing as pending solely because of a timestamp mismatch. Both isolated PostgreSQL workflows and all migration-reading Node tests now reference these canonical filenames.

## Safe operating rule

Until the remaining 22/25 name differences have been mapped against the historical baseline and current schema:

- Do **not** run a blanket `supabase db push` against this project.
- Do **not** run bulk `migration repair` or mark unmatched migrations applied by guesswork.
- Continue with individually reviewed migrations and verify the remote history after each application.
- Keep production Supabase separate; this audit and the staging changes do not authorize production database changes.
