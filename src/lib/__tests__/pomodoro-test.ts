import {
  advance,
  initialPomodoro,
  pause,
  remainingMs,
  reset,
  skip,
  start,
  type Durations,
} from '../pomodoro';

const D: Durations = { workMin: 25, breakMin: 5 };
const MIN = 60_000;
const T0 = 1_000_000;

describe('pomodoro timer', () => {
  it('starts idle in the work phase with the full duration', () => {
    const s = initialPomodoro(D);
    expect(s.phase).toBe('work');
    expect(s.status).toBe('idle');
    expect(remainingMs(s, T0)).toBe(25 * MIN);
  });

  it('counts down from timestamps while running', () => {
    const s = start(initialPomodoro(D), T0);
    expect(remainingMs(s, T0 + 10 * MIN)).toBe(15 * MIN);
  });

  it('keeps the remaining time while paused and resumes from it', () => {
    let s = start(initialPomodoro(D), T0);
    s = pause(s, T0 + 5 * MIN);
    expect(remainingMs(s, T0 + 60 * MIN)).toBe(20 * MIN);
    s = start(s, T0 + 60 * MIN);
    expect(remainingMs(s, T0 + 70 * MIN)).toBe(10 * MIN);
  });

  it('records a finished work block and moves to an idle break', () => {
    const s = start(initialPomodoro(D), T0);
    expect(advance(s, T0 + 24 * MIN, D).finished).toBeNull();

    const { state, finished } = advance(s, T0 + 26 * MIN, D);
    expect(finished).toEqual({ startedAt: T0, durationSec: 25 * 60, subjectId: null });
    expect(state.phase).toBe('break');
    expect(state.status).toBe('idle');
    expect(remainingMs(state, T0 + 26 * MIN)).toBe(5 * MIN);
  });

  it('does not record anything when a break finishes', () => {
    let s = advance(start(initialPomodoro(D), T0), T0 + 25 * MIN, D).state;
    s = start(s, T0 + 30 * MIN);
    const { state, finished } = advance(s, T0 + 35 * MIN, D);
    expect(finished).toBeNull();
    expect(state.phase).toBe('work');
  });

  it('remembers the chosen subject in the recorded session', () => {
    const s = start({ ...initialPomodoro(D), subjectId: 7 }, T0);
    expect(advance(s, T0 + 25 * MIN, D).finished?.subjectId).toBe(7);
  });

  it('skipping work records the time studied if it was at least one minute', () => {
    const s = start(initialPomodoro(D), T0);
    const { state, finished } = skip(s, T0 + 12 * MIN, D);
    expect(finished).toEqual({ startedAt: T0, durationSec: 12 * 60, subjectId: null });
    expect(state.phase).toBe('break');

    expect(skip(start(initialPomodoro(D), T0), T0 + 30_000, D).finished).toBeNull();
  });

  it('reset goes back to an idle, full work block', () => {
    const s = reset(start(initialPomodoro(D), T0), D);
    expect(s.status).toBe('idle');
    expect(s.phase).toBe('work');
    expect(remainingMs(s, T0)).toBe(25 * MIN);
  });
});
