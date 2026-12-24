/** Finds cooking times in a recipe step ("krčkajte 10–15 minuta", "simmer for 1 hour and 30 minutes"). */

const N = '(\\d+(?:[.,]\\d+)?)';
const RANGE = `${N}(?:\\s*[–-]\\s*\\d+(?:[.,]\\d+)?)?`;
const HOURS = '(?:sati|sata|sat|hours?|hrs?|h)';
const MINUTES = '(?:minuta|minute|minuti|minut|minutes?|mins?|min)';
const TIME = new RegExp(
  `(?<![\\d.,/–-])(?:${RANGE}\\s*${HOURS}(?:\\s*(?:i|and)?\\s*${N}\\s*${MINUTES})?|${RANGE}\\s*${MINUTES})(?![a-zčćžšđ])`,
  'gi',
);

/** Longer waits (marinating overnight) don't fit a timer that runs while the app is open. */
const MAX_MINUTES = 180;

const num = (s: string | undefined) => (s ? Number(s.replace(',', '.')) : 0);

/** Distinct durations in seconds, in reading order. For a range the shorter time is used: check, then add more. */
export function findStepTimers(step: string): number[] {
  const out: number[] = [];
  for (const m of step.matchAll(TIME)) {
    const minutes = num(m[1]) * 60 + num(m[2]) + num(m[3]);
    const seconds = Math.round(minutes * 60);
    if (minutes > 0 && minutes <= MAX_MINUTES && !out.includes(seconds)) out.push(seconds);
  }
  return out;
}

/**
 * What a running timer should show. Never more than it was set to: the screen's clock is refreshed a few
 * times a second, and not at all before the first timer starts, so `now` can be older than the start.
 */
export function secondsLeft(timer: { seconds: number; endsAt: number }, now: number): number {
  return Math.min(timer.seconds, (timer.endsAt - now) / 1000);
}

/** 300 → "5:00", 5400 → "1:30:00" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
