import {
  advance,
  elapsedMs,
  finish,
  formatStudied,
  setMode,
  takeBreak,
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

describe('stopwatch mode', () => {
  const sw = () => setMode(initialPomodoro(D), 'stopwatch', D);

  it('switches mode only while idle, starting from zero', () => {
    const s = sw();
    expect(s.mode).toBe('stopwatch');
    expect(elapsedMs(s, T0)).toBe(0);
    const running = start(s, T0);
    expect(setMode(running, 'countdown', D)).toBe(running);
  });

  it('counts up while running and freezes while paused', () => {
    let s = start(sw(), T0);
    expect(elapsedMs(s, T0 + 7 * MIN)).toBe(7 * MIN);
    s = pause(s, T0 + 10 * MIN);
    expect(elapsedMs(s, T0 + 50 * MIN)).toBe(10 * MIN);
    s = start(s, T0 + 50 * MIN);
    expect(elapsedMs(s, T0 + 55 * MIN)).toBe(15 * MIN);
  });

  it('never finishes on its own', () => {
    const s = start(sw(), T0);
    expect(advance(s, T0 + 600 * MIN, D).state).toBe(s);
  });

  it('"rest" records the studied time and starts the fixed break right away', () => {
    let s = start(sw(), T0);
    s = pause(s, T0 + 30 * MIN);
    const { state, finished } = takeBreak(s, T0 + 31 * MIN, D);
    expect(finished).toEqual({ startedAt: T0, durationSec: 30 * 60, subjectId: null });
    expect(state.phase).toBe('break');
    expect(state.status).toBe('running');
    expect(remainingMs(state, T0 + 32 * MIN)).toBe(4 * MIN);
  });

  it('returns to an idle stopwatch at zero when the break ends', () => {
    const s = takeBreak(pause(start(sw(), T0), T0 + 30 * MIN), T0 + 30 * MIN, D).state;
    const { state, finished } = advance(s, T0 + 36 * MIN, D);
    expect(finished).toBeNull();
    expect(state).toMatchObject({ mode: 'stopwatch', phase: 'work', status: 'idle' });
    expect(elapsedMs(state, T0 + 36 * MIN)).toBe(0);
  });

  it('"finish" records the studied time and resets without a break', () => {
    const s = pause(start(sw(), T0), T0 + 20 * MIN);
    const { state, finished } = finish(s, T0 + 21 * MIN, D);
    expect(finished?.durationSec).toBe(20 * 60);
    expect(state).toMatchObject({ mode: 'stopwatch', phase: 'work', status: 'idle' });
  });

  it('does not record less than a minute', () => {
    const s = pause(start(sw(), T0), T0 + 30_000);
    expect(finish(s, T0 + 30_000, D).finished).toBeNull();
  });
});

describe('clock mode (tiempo)', () => {
  const clockIdle = () => setMode(initialPomodoro(D), 'clock', D);

  it('counts up from start and never finishes on its own', () => {
    const s = start(clockIdle(), T0);
    expect(elapsedMs(s, T0 + 90 * MIN)).toBe(90 * MIN);
    expect(advance(s, T0 + 600 * MIN, D).state).toBe(s);
  });

  it('records the whole session when stopped (3 p.m. to 7 p.m.)', () => {
    const s = { ...start(clockIdle(), T0), subjectId: 4 };
    const { state, finished } = finish(s, T0 + 4 * 60 * MIN, D);
    expect(finished).toEqual({ startedAt: T0, durationSec: 4 * 3600, subjectId: 4 });
    expect(state.status).toBe('idle');
    expect(state.mode).toBe('clock');
    expect(elapsedMs(state, T0 + 5 * 60 * MIN)).toBe(0);
  });

  it('does not record sessions under a minute', () => {
    const s = start(clockIdle(), T0);
    expect(finish(s, T0 + 30_000, D).finished).toBeNull();
  });
});

describe('formatStudied', () => {
  it('abbreviates hours and minutes', () => {
    expect(formatStudied((3 * 3600 + 52 * 60 + 17) * 1000)).toBe('3 h 52 min');
    expect(formatStudied(2 * 3600 * 1000)).toBe('2 h');
  });

  it('shows seconds only under an hour', () => {
    expect(formatStudied((52 * 60 + 5) * 1000)).toBe('52 min 5 s');
    expect(formatStudied(52 * 60 * 1000)).toBe('52 min');
    expect(formatStudied(45_900)).toBe('45 s');
    expect(formatStudied(-5)).toBe('0 s');
  });
});
