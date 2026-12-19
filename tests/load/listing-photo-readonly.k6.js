// Read-only load profile. Run ONLY against an isolated temporary project restored from backup.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import exec from 'k6/execution';

const failures = new Rate('request_failures');
const cancelled = new Counter('postgres_57014');
const responseBytes = new Trend('response_bytes');
const base = __ENV.SUPABASE_URL;
const anon = __ENV.SUPABASE_ANON_KEY;
const testToken = __ENV.SUPABASE_TEST_ACCESS_TOKEN;
const photoId = __ENV.TEST_CATALOG_ID;
if (!base || !anon || !testToken || !photoId) throw new Error('Set temporary project URL, anon key, test-user access token and TEST_CATALOG_ID.');
if (__ENV.NARGIS_TEMP_RESTORED !== '1') throw new Error('Refusing to run without explicit isolated-backup confirmation.');
export const options = {
  scenarios: { bounded_reads: { executor: 'constant-arrival-rate', rate: 1, timeUnit: '1s', duration: '30s', preAllocatedVUs: 10, maxVUs: 10 } },
  thresholds: { request_failures: ['rate<0.01'], http_req_duration: ['p(95)<5000'] },
};
export default function () {
  const headers = { apikey: anon, Authorization: 'Bearer ' + testToken };
  const urls = [
    `${base}/rest/v1/listing_photos_v5?select=id,catalog_id,image_b64&catalog_id=eq.${encodeURIComponent(photoId)}&limit=1`,
    `${base}/rest/v1/ad_campaigns_v1?select=id,status&limit=5`,
    `${base}/rest/v1/business_directory_sections?select=section_id,business_id&limit=5`,
  ];
  for (const url of urls) {
    const res = http.get(url, { headers, timeout: '8s', tags: { mode: 'read-only-baseline' } });
    responseBytes.add(Number(res.headers['Content-Length'] || res.body?.length || 0));
    if (String(res.body || '').includes('57014')) cancelled.add(1);
    failures.add(res.status < 200 || res.status >= 400);
    check(res, { 'read request returned 2xx': r => r.status >= 200 && r.status < 300 });
    if (res.status < 200 || res.status >= 400 || String(res.body || '').includes('57014')) exec.test.abort('Circuit breaker: first HTTP error or Postgres 57014; stopping the read-only test.');
  }
  sleep(0.2);
}
