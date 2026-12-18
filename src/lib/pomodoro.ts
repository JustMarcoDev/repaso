/**
 * Temporizador Pomodoro como máquina de estados pura.
 *
 * El tiempo restante se calcula a partir de marcas de tiempo (`endsAt`), nunca contando
 * "ticks", así que es correcto aunque la pantalla se bloquee o la app pase a segundo plano.
 */

export type Phase = 'work' | 'break';
export type Status = 'idle' | 'running' | 'paused';

export interface Durations {
  workMin: number;
  breakMin: number;
}

export interface PomodoroState {
  phase: Phase;
  status: Status;
  /** Solo cuando está en marcha: instante en que termina la fase. */
  endsAt: number | null;
  /** Cuando está parado o en pausa: tiempo que queda. */
  remainingMs: number;
  /** Duración total de la fase actual. */
  phaseMs: number;
  /** Cuándo empezó el bloque de estudio actual (para registrar la sesión). */
  workStartedAt: number | null;
  subjectId: number | null;
}

export interface FinishedSession {
  startedAt: number;
  durationSec: number;
  subjectId: number | null;
}

const MIN_RECORDED_SEC = 60;

function phaseMs(phase: Phase, d: Durations): number {
  return (phase === 'work' ? d.workMin : d.breakMin) * 60_000;
}

function idle(phase: Phase, d: Durations, subjectId: number | null): PomodoroState {
  const ms = phaseMs(phase, d);
  return { phase, status: 'idle', endsAt: null, remainingMs: ms, phaseMs: ms, workStartedAt: null, subjectId };
}

export function initialPomodoro(d: Durations): PomodoroState {
  return idle('work', d, null);
}

export function remainingMs(s: PomodoroState, now: number): number {
  return s.status === 'running' && s.endsAt !== null ? Math.max(0, s.endsAt - now) : s.remainingMs;
}

export function start(s: PomodoroState, now: number): PomodoroState {
  if (s.status === 'running') return s;
  return {
    ...s,
    status: 'running',
    endsAt: now + s.remainingMs,
    workStartedAt: s.phase === 'work' ? (s.workStartedAt ?? now) : null,
  };
}

export function pause(s: PomodoroState, now: number): PomodoroState {
  if (s.status !== 'running') return s;
  return { ...s, status: 'paused', remainingMs: remainingMs(s, now), endsAt: null };
}

export function reset(s: PomodoroState, d: Durations): PomodoroState {
  return idle('work', d, s.subjectId);
}

function next(s: PomodoroState, d: Durations): PomodoroState {
  return idle(s.phase === 'work' ? 'break' : 'work', d, s.subjectId);
}

function sessionFor(s: PomodoroState, now: number): FinishedSession | null {
  if (s.phase !== 'work' || s.workStartedAt === null) return null;
  const studiedSec = Math.round((s.phaseMs - remainingMs(s, now)) / 1000);
  if (studiedSec < MIN_RECORDED_SEC) return null;
  return { startedAt: s.workStartedAt, durationSec: studiedSec, subjectId: s.subjectId };
}

/** Comprueba si la fase en marcha ha terminado; si es así pasa a la siguiente (parada). */
export function advance(
  s: PomodoroState,
  now: number,
  d: Durations,
): { state: PomodoroState; finished: FinishedSession | null } {
  if (s.status !== 'running' || remainingMs(s, now) > 0) return { state: s, finished: null };
  return { state: next(s, d), finished: sessionFor(s, now) };
}

/** Salta a la siguiente fase. Si se salta un bloque de estudio, se guarda lo estudiado. */
export function skip(
  s: PomodoroState,
  now: number,
  d: Durations,
): { state: PomodoroState; finished: FinishedSession | null } {
  return { state: next(s, d), finished: sessionFor(s, now) };
}
