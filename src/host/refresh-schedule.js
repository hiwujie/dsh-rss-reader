/**
 * Background refresh scheduling policy, kept free of DSH imports so it can be
 * unit-tested directly.
 *
 * Every subscription is due once its interval has elapsed since the later of
 * its last successful fetch, its last attempt, and when it was added. A failed
 * attempt must not reset the backoff: consecutive failures widen the interval
 * exponentially (1x, 2x, 4x, 8x), so a broken source is retried rarely instead
 * of on every tick.
 */
import { REFRESH_INTERVAL_MAX, REFRESH_INTERVAL_MIN, REFRESH_SETTINGS_DEFAULTS } from '../reading-settings.js';

export const REFRESH_TICK_MS = 60_000;
export const REFRESH_STARTUP_DELAY_MS = 10_000;
export const REFRESH_BACKOFF_CAP_EXPONENT = 3;
export const REFRESH_INTERVAL_DEFAULT = REFRESH_SETTINGS_DEFAULTS.refreshIntervalMinutes;
export { REFRESH_INTERVAL_MAX, REFRESH_INTERVAL_MIN };

/** Base interval in milliseconds from settings (clamped to the supported range). */
export function refreshIntervalMs(settings = {}) {
  const minutes = Number(settings.refreshIntervalMinutes);
  const safe = Number.isFinite(minutes) ? Math.min(REFRESH_INTERVAL_MAX, Math.max(REFRESH_INTERVAL_MIN, minutes)) : REFRESH_INTERVAL_DEFAULT;
  return safe * 60_000;
}

/** 1x after the first failure, then 2x, 4x, 8x (capped). */
export function backoffMultiplier(failures) {
  const count = Math.max(1, Math.floor(Number(failures) || 0));
  return 2 ** Math.min(REFRESH_BACKOFF_CAP_EXPONENT, count - 1);
}

/** Timestamp of the last successful or attempted refresh for one subscription. */
export function lastAttemptAt(sub) {
  const fetched = Number(sub?.lastFetchedAt) || 0;
  const attempted = Number(sub?.lastAttemptAt) || 0;
  const added = Number(sub?.addedAt) || 0;
  return Math.max(fetched, attempted, added);
}

/** Next time this subscription should be fetched in the background. */
export function nextRefreshAt(sub, settings = {}) {
  const failures = Number(sub?.failures) || 0;
  const multiplier = failures > 0 ? backoffMultiplier(failures) : 1;
  return lastAttemptAt(sub) + refreshIntervalMs(settings) * multiplier;
}

export function isRefreshDue(sub, settings = {}, now = Date.now()) {
  return now >= nextRefreshAt(sub, settings);
}

/** Subscriptions whose background refresh is due, in subscription order. */
export function dueSubscriptions(subscriptions, settings = {}, now = Date.now()) {
  if (settings.backgroundRefresh === false) return [];
  return (subscriptions ?? []).filter((sub) => isRefreshDue(sub, settings, now));
}
