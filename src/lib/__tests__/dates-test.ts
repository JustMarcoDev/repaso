import { addDays, computeStreak, dayKey, endOfDay, lastNDays, startOfDay } from '../dates';

const NOW = new Date(2026, 0, 10, 15, 30).getTime(); // 10 Jan 2026, local time

describe('day helpers', () => {
  it('builds a local YYYY-MM-DD key', () => {
    expect(dayKey(NOW)).toBe('2026-01-10');
    expect(dayKey(new Date(2026, 8, 3, 0, 5).getTime())).toBe('2026-09-03');
  });

  it('finds the start and end of the local day', () => {
    expect(startOfDay(NOW)).toBe(new Date(2026, 0, 10).getTime());
    expect(endOfDay(NOW)).toBe(new Date(2026, 0, 10, 23, 59, 59, 999).getTime());
  });

  it('adds calendar days across month ends', () => {
    expect(dayKey(addDays(NOW, 25))).toBe('2026-02-04');
    expect(dayKey(addDays(NOW, -10))).toBe('2025-12-31');
  });

  it('lists the last N days, oldest first', () => {
    expect(lastNDays(3, NOW)).toEqual(['2026-01-08', '2026-01-09', '2026-01-10']);
  });
});

describe('computeStreak', () => {
  it('is zero with no activity', () => {
    expect(computeStreak([], NOW)).toEqual({ current: 0, best: 0 });
  });

  it('counts consecutive days ending today', () => {
    expect(computeStreak(['2026-01-08', '2026-01-09', '2026-01-10'], NOW)).toEqual({
      current: 3,
      best: 3,
    });
  });

  it('keeps the streak alive when the last active day was yesterday', () => {
    expect(computeStreak(['2026-01-08', '2026-01-09'], NOW).current).toBe(2);
  });

  it('breaks the streak after a missed day', () => {
    expect(computeStreak(['2026-01-07', '2026-01-08'], NOW).current).toBe(0);
  });

  it('remembers the best streak, ignoring duplicates and order', () => {
    const days = ['2025-12-30', '2025-12-29', '2025-12-31', '2026-01-01', '2026-01-01', '2026-01-10'];
    expect(computeStreak(days, NOW)).toEqual({ current: 1, best: 4 });
  });
});
