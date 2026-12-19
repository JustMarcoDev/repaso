import { ACHIEVEMENTS, computeAchievements } from '../achievements';

const ZERO = {
  studyMinutes: 0,
  longestSessionMinutes: 0,
  sessions: 0,
  reviews: 0,
  cards: 0,
  mastered: 0,
  subjects: 0,
  topics: 0,
  notes: 0,
  documents: 0,
  activeDays: 0,
  currentStreak: 0,
  bestStreak: 0,
};

describe('computeAchievements', () => {
  it('has every achievement locked with no activity', () => {
    const list = computeAchievements(ZERO);
    expect(list).toHaveLength(ACHIEVEMENTS.length);
    expect(list.every((a) => !a.unlocked && a.progress === 0)).toBe(true);
  });

  it('unlocks achievements whose goal is reached and reports partial progress', () => {
    const list = computeAchievements({ ...ZERO, cards: 60, bestStreak: 3 });
    const byId = Object.fromEntries(list.map((a) => [a.id, a]));
    expect(byId['first-card'].unlocked).toBe(true);
    expect(byId['cards-50'].unlocked).toBe(true);
    expect(byId['cards-500'].unlocked).toBe(false);
    expect(byId['cards-500'].progress).toBeCloseTo(60 / 500);
    expect(byId['streak-3'].unlocked).toBe(true);
    expect(byId['streak-7'].progress).toBeCloseTo(3 / 7);
  });

  it('never reports progress above 1', () => {
    const list = computeAchievements({ ...ZERO, reviews: 10_000 });
    expect(Math.max(...list.map((a) => a.progress))).toBe(1);
  });

  it('has unique ids', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });

  it('unlocks the marathon only with a single long session', () => {
    const byId = (stats: typeof ZERO) => Object.fromEntries(computeAchievements(stats).map((a) => [a.id, a]));
    expect(byId({ ...ZERO, studyMinutes: 300, longestSessionMinutes: 90 })['long-session'].unlocked).toBe(false);
    expect(byId({ ...ZERO, longestSessionMinutes: 125 })['long-session'].unlocked).toBe(true);
  });

  it('has 19 achievements', () => {
    expect(ACHIEVEMENTS).toHaveLength(19);
  });
});
