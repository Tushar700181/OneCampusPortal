import { env } from '../config/env.js';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Wall-clock time on campus (IST by default), independent of the server's own timezone. */
export function campusClock(at = new Date()) {
  const local = new Date(at.getTime() + env.TZ_OFFSET_MINUTES * 60_000);
  const h = local.getUTCHours();
  const m = local.getUTCMinutes();
  return {
    day: DAY_NAMES[local.getUTCDay()],
    minutes: h * 60 + m,
    hhmm: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    date: local.toISOString().slice(0, 10),
  };
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
