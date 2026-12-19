#!/usr/bin/env node
/**
 * READ-ONLY metrics collector draft for nargis-phone-staging.
 * Requires a Supabase Management API PAT scoped to this project with Logs: Read only.
 * Never use a service_role key. Never print the access token.
 *
 * Schedule externally once per minute and append stdout to a protected JSONL file.
 * This script performs one GET request and does not write to Supabase.
 */
const projectRef = process.env.SUPABASE_PROJECT_REF || 'tvjghotcgsdzafnkeudn';
const accessToken = process.env.SUPABASE_ACCESS_TOKEN;
if (!/^[a-z0-9]{20}$/.test(projectRef)) throw new Error('Invalid Supabase project ref.');
if (!accessToken) throw new Error('SUPABASE_ACCESS_TOKEN is required (Logs: Read only scope).');

const endpoint = `https://api.supabase.com/v1/projects/${projectRef}/analytics/endpoints/metrics`;
const response = await fetch(endpoint, {
  method: 'GET',
  headers: { Authorization: `Bearer ${accessToken}`, Accept: 'text/plain' },
  signal: AbortSignal.timeout(10000),
});
if (!response.ok) throw new Error(`Metrics API returned HTTP ${response.status}`);
const metrics = await response.text();
const selected = metrics.split(/\\r?\\n/).filter(line =>
  /cpu|memory|disk|io|iops|connection|pool|transaction|cache|budget/i.test(line) &&
  !line.startsWith('#')
);
process.stdout.write(JSON.stringify({
  captured_at: new Date().toISOString(),
  project_ref: projectRef,
  sample_count: selected.length,
  samples: selected,
}) + '\\n');
