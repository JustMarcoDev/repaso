import {
  DAY,
  MINUTE,
  MIN_EASE,
  START_EASE,
  formatInterval,
  isMastered,
  newCardSrs,
  previewIntervals,
  schedule,
  type SrsCard,
} from '../srs';

const NOW = new Date(2026, 0, 10, 12, 0, 0).getTime();

function reviewCard(intervalDays: number, ease = START_EASE): SrsCard {
  return { state: 'review', ease, intervalDays, reps: 5, lapses: 0, step: 0, due: NOW };
}

describe('newCardSrs', () => {
  it('starts as a new card due now with the default ease', () => {
    expect(newCardSrs(NOW)).toEqual({
      state: 'new',
      ease: START_EASE,
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      step: 0,
      due: NOW,
    });
  });
});

describe('schedule: new and learning cards', () => {
  it('"again" keeps the card in learning at the first step (1 min)', () => {
    const next = schedule(newCardSrs(NOW), 'again', NOW);
    expect(next.state).toBe('learning');
    expect(next.step).toBe(0);
    expect(next.due).toBe(NOW + 1 * MINUTE);
    expect(next.reps).toBe(1);
  });

  it('"good" moves through the learning steps and then graduates to 1 day', () => {
    const s1 = schedule(newCardSrs(NOW), 'good', NOW);
    expect(s1.state).toBe('learning');
    expect(s1.step).toBe(1);
    expect(s1.due).toBe(NOW + 10 * MINUTE);

    const s2 = schedule(s1, 'good', NOW);
    expect(s2.state).toBe('review');
    expect(s2.intervalDays).toBe(1);
    expect(s2.due).toBe(NOW + DAY);
  });

  it('"hard" repeats the current step with a delay between this step and the next', () => {
    const next = schedule(newCardSrs(NOW), 'hard', NOW);
    expect(next.state).toBe('learning');
    expect(next.step).toBe(0);
    expect(next.due).toBe(NOW + 5.5 * MINUTE);
  });

  it('"easy" graduates a new card straight to 4 days', () => {
    const next = schedule(newCardSrs(NOW), 'easy', NOW);
    expect(next.state).toBe('review');
    expect(next.intervalDays).toBe(4);
    expect(next.due).toBe(NOW + 4 * DAY);
  });
});

describe('schedule: review cards', () => {
  it('"good" multiplies the interval by the ease', () => {
    const next = schedule(reviewCard(10), 'good', NOW);
    expect(next.intervalDays).toBe(25);
    expect(next.ease).toBe(START_EASE);
    expect(next.due).toBe(NOW + 25 * DAY);
  });

  it('"hard" grows the interval slowly and lowers the ease', () => {
    const next = schedule(reviewCard(10), 'hard', NOW);
    expect(next.intervalDays).toBe(12);
    expect(next.ease).toBeCloseTo(2.35);
  });

  it('"easy" grows the interval more and raises the ease', () => {
    const next = schedule(reviewCard(10), 'easy', NOW);
    expect(next.intervalDays).toBe(33);
    expect(next.ease).toBeCloseTo(2.65);
  });

  it('always grows the interval by at least one day', () => {
    const next = schedule(reviewCard(1, MIN_EASE), 'hard', NOW);
    expect(next.intervalDays).toBe(2);
  });

  it('"again" is a lapse: back to learning, lower ease, interval reset to 1 day', () => {
    const next = schedule(reviewCard(30), 'again', NOW);
    expect(next.state).toBe('learning');
    expect(next.lapses).toBe(1);
    expect(next.ease).toBeCloseTo(2.3);
    expect(next.intervalDays).toBe(1);
    expect(next.due).toBe(NOW + 1 * MINUTE);
  });

  it('never lets the ease drop below the minimum', () => {
    const next = schedule(reviewCard(5, MIN_EASE), 'again', NOW);
    expect(next.ease).toBe(MIN_EASE);
  });
});

describe('previewIntervals', () => {
  it('returns the time until the next review for every answer', () => {
    const p = previewIntervals(newCardSrs(NOW), NOW);
    expect(p).toEqual({ again: MINUTE, hard: 5.5 * MINUTE, good: 10 * MINUTE, easy: 4 * DAY });
  });
});

describe('formatInterval', () => {
  it.each([
    [30 * 1000, '<1 min'],
    [10 * MINUTE, '10 min'],
    [3 * 60 * MINUTE, '3 h'],
    [4 * DAY, '4 d'],
    [60 * DAY, '2 meses'],
    [30 * DAY, '1 mes'],
    [548 * DAY, '1,5 años'],
  ])('formats %p ms as %p', (ms, label) => {
    expect(formatInterval(ms)).toBe(label);
  });
});

describe('isMastered', () => {
  it('is true for review cards with an interval of 21 days or more', () => {
    expect(isMastered(reviewCard(21))).toBe(true);
    expect(isMastered(reviewCard(20))).toBe(false);
    expect(isMastered(newCardSrs(NOW))).toBe(false);
  });
});
