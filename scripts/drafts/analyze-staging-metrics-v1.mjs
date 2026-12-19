#!/usr/bin/env node
/**
 * Join local Prometheus-scrape CSV samples to historical Cron episode windows.
 * Usage: node scripts/drafts/analyze-staging-metrics-v1.mjs <cron-episodes.csv> <collector.csv>
 * Prints summary CSV to stdout. No network access and no Supabase writes.
 */
import fs from 'node:fs';

const [episodesFile, samplesFile] = process.argv.slice(2);
if (!episodesFile || !samplesFile) {
  process.stderr.write('Usage: node scripts/drafts/analyze-staging-metrics-v1.mjs <cron-episodes.csv> <collector.csv>\n');
  process.exit(2);
}
function readCsv(file) {
  const lines = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',');
  return lines.slice(1).filter(Boolean).map(line => {
    const values = line.split(',');
    return Object.fromEntries(headers.map((key, i) => [key, values[i] ?? '']));
  });
}
function percentile(values, p) {
  if (!values.length) return '';
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
}
const episodes = readCsv(episodesFile);
const samples = readCsv(samplesFile).map(row => ({ ...row, ms: Date.parse(row.captured_at_utc), value: Number(row.value) }))
  .filter(row => Number.isFinite(row.ms) && Number.isFinite(row.value));
const classes = [
  ['cpu', /(cpu)/i],
  ['memory', /(memory|mem_)/i],
  ['io', /(disk|io_|iops|read_bytes|write_bytes|budget|blk_read_time|blk_write_time|blks_read)/i],
  ['connections', /(connection|pool|numbackends|pg_stat_activity)/i],
];
const quote = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
const out = ['episode_start_utc,episode_end_utc,metric_class,metric_names,samples,avg,max,p95'];
for (const episode of episodes) {
  const start = Date.parse(episode.start_utc);
  const end = Date.parse(episode.end_utc);
  for (const [name, regex] of classes) {
    const rows = samples.filter(row => row.ms >= start && row.ms <= end && regex.test(row.metric_name));
    const values = rows.map(row => row.value);
    const names = [...new Set(rows.map(row => row.metric_name))].sort().join(';');
    const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : '';
    out.push([quote(episode.start_utc), quote(episode.end_utc), name, quote(names), values.length, avg === '' ? '' : avg.toFixed(3), values.length ? Math.max(...values) : '', percentile(values, 0.95)].join(','));
  }
}
process.stdout.write(out.join('\n') + '\n');
