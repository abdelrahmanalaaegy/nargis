export const NOTIFICATION_POLL_BASE_MS = 60_000;
export const NOTIFICATION_POLL_MAX_MS = 300_000;
export const NOTIFICATION_POLL_SLOW_MS = 3_000;

export function nextNotificationPollDelay(currentDelayMs, elapsedMs, failed = false) {
  if (!failed && elapsedMs <= NOTIFICATION_POLL_SLOW_MS) return NOTIFICATION_POLL_BASE_MS;
  const current = Number(currentDelayMs) || NOTIFICATION_POLL_BASE_MS;
  if (current < 120_000) return 120_000;
  if (current < 240_000) return 240_000;
  return NOTIFICATION_POLL_MAX_MS;
}

export function shouldStopNotificationPolling(consecutiveFailures) {
  return Number(consecutiveFailures) >= 3;
}
