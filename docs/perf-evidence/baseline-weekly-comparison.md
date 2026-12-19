# Dual weekly baseline and success thresholds

Window: 2026-12-10 through 2026-12-19 UTC. The Dec 14 outlier is shown both included and excluded. The exclusion is a sensitivity analysis, not deletion of the outlier from the record.

| Metric | All 10 days total | All 10 days weekly rate | Excluding Dec 14 total (9 days) | Excluding Dec 14 weekly rate |
|---|---:|---:|---:|---:|
| Cron failures | 94 | 65.80 | 34 | 26.44 |
| Runs >1 second | 164 | 114.80 | 74 | 57.56 |
| Freeze episodes | 66 | 46.20 | 36 | 28.00 |
| Estimated freeze span (minutes) | 124.787 | 87.351 | 51.466 | 40.029 |

## Weekly thresholds

For each baseline variant, the non-failure thresholds target at least an 80% reduction from that variant's weekly rate. Failures/startup timeouts have a zero-tolerance target.

| Metric | Against all-10-day baseline | Against baseline excluding Dec 14 |
|---|---:|---:|
| Cron failures/startup timeouts | 0 per 7 days | 0 per 7 days |
| Runs >1 second | ≤23 per 7 days | ≤12 per 7 days |
| Freeze episodes | ≤9 per 7 days | ≤5 per 7 days |
| Estimated freeze span | ≤17.5 min per 7 days | ≤8 min per 7 days |

**Overall pass requires the stricter column to pass as well:** zero failures, ≤12 runs >1s, ≤5 episodes, and ≤8 estimated freeze minutes in a complete 7-day window. Report both baseline comparisons in the result.

The estimated freeze span is an episode-span estimate using the 3-minute gap rule; it is not measured downtime. The 304.987s Dec 14 maximum is an elapsed startup-timeout wait, not proven SQL execution time.

## Exposure and validity

- Measure at least **7 consecutive complete UTC days** after the Compute tier is healthy.
- Keep application code, schedule, traffic generation, DB schema, and timeouts unchanged.
- Require at least 80% of expected Cron volume (approximately 8,081 runs in 7 days, based on 14,431 runs / 10 days). If volume is lower, mark the result **inconclusive**, not successful.
- A single quiet day, including Dec 18, can never establish success.
- If traffic or scheduled execution differs materially, normalize per run and mark any non-comparable metric inconclusive.
- Edge latency has no complete 10-day baseline in the retained evidence; Edge p95 thresholds remain supporting diagnostics, not a baseline-derived success claim.
