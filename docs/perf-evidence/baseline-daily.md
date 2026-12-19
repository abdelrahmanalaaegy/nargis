# Daily Cron baseline (UTC)

Source: read-only `cron.job_run_details` query on Staging, start_time in [2026-12-10 00:00 UTC, 2026-12-20 00:00 UTC).

## Definitions
- failed: `status <> 'succeeded'`.
- over_1s: `end_time - start_time > interval '1 second'`.
- max_seconds: maximum measured `end_time - start_time` for all runs started that day.
- abnormal event: failed OR duration > 1 second.
- episode: consecutive abnormal events grouped when the next event starts no more than 3 minutes after the previous abnormal event ends.
- estimated_freeze_minutes: sum, per day of episode start, of (last end_time - first start_time) for each episode. This includes gaps of up to 3 minutes between abnormal events, so it is a window-span estimate, not measured instance downtime. It can overestimate actual frozen time.
- A run crossing midnight is assigned to the UTC day of start_time for failed/over_1s/max; episode span is assigned to the UTC day of its first event.

## Baseline totals
- 14,431 runs, 94 failed, 164 over one second, 66 episodes.
- Sum of estimated episode spans: 124.787 minutes.
- Outlier day: 2026-12-14, with 60 failures, 90 runs >1s, 30 episodes, max 304.987s, and 73.321 estimated episode-window minutes.

## Proposed 48-hour experiment guardrails
These are acceptance thresholds for a controlled comparison, not historical guarantees:
1. Cron failed runs: 0, with special attention to 0 `job startup timeout`.
2. Cron runs >1s: <= 13 per rolling 48h. This is approximately twice the median daily count in this 10-day baseline (daily median 6.5); it avoids using the Dec 14 outlier as normal.
3. Cron episodes: <= 2 per 48h and no episode containing a >10s run.
4. Edge overall p95: <= 500ms across comparable active periods, and no important endpoint minute-p95 >2,000ms. The 13:03–13:08 incident p95 was 4,996.75ms; historical all-day p95 for all ten days is unavailable, so this is a provisional target.
5. Edge 5xx: 0 for the monitored application routes; distinguish client cancellations and 4xx from server errors.
6. Repeat the same sampling cadence and avoid load tests on Staging. Compare like-for-like usage windows and include the number of requests, not just latency.

Do not upgrade Compute unless Dashboard Reports show resource saturation and the owner explicitly approves the cost.
