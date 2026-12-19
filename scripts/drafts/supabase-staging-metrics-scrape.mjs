#!/usr/bin/env node
/**
 * Local, read-only Supabase Metrics API collector.
 * Token is read only from SUPABASE_ACCESS_TOKEN and is never printed, logged,
 * written to disk, or sent anywhere except the Supabase Management API GET.
 * CSV output MUST be outside the repository.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRef = process.env.SUPABASE_PROJECT_REF || 'tvjghotcgsdzafnkeudn';
const token = process.env.SUPABASE_ACCESS_TOKEN;
const outputSetting = process.env.NARGIS_METRICS_CSV;
const intervalMs = Number(process.env.NARGIS_METRICS_INTERVAL_MS || 60000);
const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');

if (!/^[a-z0-9]{20}$/.test(projectRef)) throw new Error('Invalid project ref.');
if (!token) throw new Error('SUPABASE_ACCESS_TOKEN is required.');
if (!outputSetting) throw new Error('Set NARGIS_METRICS_CSV to an absolute path outside the repository.');
if (!Number.isInteger(intervalMs) || intervalMs < 30000 || intervalMs > 60000) {
  throw new Error('NARGIS_METRICS_INTERVAL_MS must be between 30000 and 60000.');
}
const outputPath = path.resolve(outputSetting);
const relative = path.relative(repoRoot, outputPath);
if (!relative || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))) {
  throw new Error('CSV output must be outside the repository.');
}

const endpoint = `https://api.supabase.com/v1/projects/${projectRef}/analytics/metrics`;
const header = 'captured_at_utc,metric_name,series_index,value\n';
const metricAllow = /(cpu|memory|mem_|disk|io_|iops|connection|pool|numbackends|pg_stat_activity|budget|read_bytes|write_bytes|blk_read_time|blk_write_time|blks_read)/i;
let busy = false;
let stopped = false;

function csv(value) {
  return '"' + String(value).replaceAll('"', '""') + '"';
}
function parseMetrics(text) {
  const rows = [];
  const indexes = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{[^}]*\})?\s+([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|NaN|[+-]?Inf)(?:\s+[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)?$/);
    if (!match || !metricAllow.test(match[1])) continue;
    const index = indexes.get(match[1]) || 0;
    indexes.set(match[1], index + 1);
    rows.push({ name: match[1], index, value: match[2] });
  }
  return rows;
}

async function sample() {
  if (busy || stopped) return;
  busy = true;
  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'text/plain' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Metrics API HTTP ${response.status}`);
    const rows = parseMetrics(await response.text());
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    if (!fs.existsSync(outputPath) || fs.statSync(outputPath).size === 0) fs.appendFileSync(outputPath, header, { mode: 0o600 });
    fs.chmodSync(outputPath, 0o600);
    const at = new Date().toISOString();
    if (rows.length) {
      const body = rows.map(row => [csv(at), csv(row.name), row.index, row.value].join(',')).join('\n') + '\n';
      fs.appendFileSync(outputPath, body);
    }
    process.stdout.write(`[${at}] captured ${rows.length} metric series\n`);
  } catch (error) {
    // Only a generic error/status is logged; never print response bodies or headers.
    process.stderr.write(`Metrics sample failed: ${String(error?.message || 'unknown error').slice(0, 100)}\n`);
  } finally {
    busy = false;
  }
}

await sample();
const timer = setInterval(sample, intervalMs);
function stop() {
  stopped = true;
  clearInterval(timer);
  process.stdout.write('Collector stopped.\n');
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
