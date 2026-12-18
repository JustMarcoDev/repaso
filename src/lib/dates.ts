/** Utilidades de fechas en hora local. Las claves de día tienen formato `YYYY-MM-DD`. */

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDayKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function endOfDay(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
}

/** Suma días de calendario (respeta cambios de hora, a diferencia de sumar 24 h). */
export function addDays(ts: number, days: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Las claves de los últimos `n` días, de la más antigua a hoy. */
export function lastNDays(n: number, now: number): string[] {
  return Array.from({ length: n }, (_, i) => dayKey(addDays(now, i - (n - 1))));
}

/**
 * Racha actual y mejor racha a partir de los días con actividad.
 * La racha actual sigue viva si el último día activo fue hoy o ayer.
 */
export function computeStreak(activeDays: Iterable<string>, now: number) {
  const days = new Set(activeDays);
  if (days.size === 0) return { current: 0, best: 0 };

  let cursor = now;
  if (!days.has(dayKey(cursor))) cursor = addDays(cursor, -1);
  let current = 0;
  while (days.has(dayKey(cursor))) {
    current++;
    cursor = addDays(cursor, -1);
  }

  const sorted = [...days].sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const consecutive = dayKey(addDays(parseDayKey(sorted[i - 1]), 1)) === sorted[i];
    run = consecutive ? run + 1 : 1;
    best = Math.max(best, run);
  }

  return { current, best: Math.max(best, current) };
}
