/**
 * Temporizador de estudio como máquina de estados pura, con dos modos:
 *
 * - `countdown` (Pomodoro clásico): bloques de estudio y descanso con cuenta atrás.
 * - `stopwatch` (cronómetro): el estudio cuenta hacia arriba sin límite. Al pausar, el
 *   usuario decide si descansa (se guarda lo estudiado y empieza el descanso fijo) o si
 *   solo era una pausa. El descanso es siempre una cuenta atrás.
 * - `clock` (tiempo): junto a la hora local, cuenta lo estudiado desde que se pulsa empezar
 *   hasta que se detiene. No tiene descansos: detener guarda la sesión.
 *
 * El tiempo se calcula a partir de marcas de tiempo, nunca contando "ticks", así que es
 * correcto aunque la pantalla se bloquee o la app pase a segundo plano.
 */

export type Mode = 'countdown' | 'stopwatch' | 'clock';
export type Phase = 'work' | 'break';
export type Status = 'idle' | 'running' | 'paused';

export interface Durations {
  workMin: number;
  breakMin: number;
}

export interface PomodoroState {
  mode: Mode;
  phase: Phase;
  status: Status;
  /** Cuenta atrás en marcha: instante en que termina la fase. */
  endsAt: number | null;
  /** Cuenta atrás parada o en pausa: tiempo que queda. */
  remainingMs: number;
  /** Cuenta atrás: duración total de la fase actual. */
  phaseMs: number;
  /** Cronómetro en marcha: desde cuándo corre el tramo actual. */
  runningSince: number | null;
  /** Cronómetro: tiempo acumulado en tramos anteriores. */
  accumulatedMs: number;
  /** Cuándo empezó el bloque de estudio actual (para registrar la sesión). */
  workStartedAt: number | null;
  subjectId: number | null;
}

export interface FinishedSession {
  startedAt: number;
  durationSec: number;
  subjectId: number | null;
}

type Transition = { state: PomodoroState; finished: FinishedSession | null };

const MIN_RECORDED_SEC = 60;

function phaseMs(phase: Phase, d: Durations): number {
  return (phase === 'work' ? d.workMin : d.breakMin) * 60_000;
}

/** El estudio del cronómetro y del modo tiempo cuenta hacia arriba; lo demás es cuenta atrás. */
export function countsUp(s: Pick<PomodoroState, 'mode' | 'phase'>) {
  return s.mode !== 'countdown' && s.phase === 'work';
}

function idle(mode: Mode, phase: Phase, d: Durations, subjectId: number | null): PomodoroState {
  const ms = phaseMs(phase, d);
  return {
    mode,
    phase,
    status: 'idle',
    endsAt: null,
    remainingMs: ms,
    phaseMs: ms,
    runningSince: null,
    accumulatedMs: 0,
    workStartedAt: null,
    subjectId,
  };
}

export function initialPomodoro(d: Durations): PomodoroState {
  return idle('countdown', 'work', d, null);
}

/** Adapta un estado guardado por una versión anterior de la app. */
export function normalize(saved: Partial<PomodoroState> | null, d: Durations): PomodoroState {
  if (!saved || !saved.mode) return { ...initialPomodoro(d), subjectId: saved?.subjectId ?? null };
  return { ...idle(saved.mode, 'work', d, null), ...saved };
}

export function setMode(s: PomodoroState, mode: Mode, d: Durations): PomodoroState {
  if (s.status !== 'idle' || s.mode === mode) return s;
  return idle(mode, 'work', d, s.subjectId);
}

/** Cuenta atrás: tiempo que queda de la fase. */
export function remainingMs(s: PomodoroState, now: number): number {
  return s.status === 'running' && s.endsAt !== null ? Math.max(0, s.endsAt - now) : s.remainingMs;
}

/** Cronómetro: tiempo estudiado en el bloque actual. */
export function elapsedMs(s: PomodoroState, now: number): number {
  return s.accumulatedMs + (s.status === 'running' && s.runningSince !== null ? now - s.runningSince : 0);
}

export function start(s: PomodoroState, now: number): PomodoroState {
  if (s.status === 'running') return s;
  const workStartedAt = s.phase === 'work' ? (s.workStartedAt ?? now) : null;
  if (countsUp(s)) return { ...s, status: 'running', runningSince: now, workStartedAt };
  return { ...s, status: 'running', endsAt: now + s.remainingMs, workStartedAt };
}

export function pause(s: PomodoroState, now: number): PomodoroState {
  if (s.status !== 'running') return s;
  if (countsUp(s)) return { ...s, status: 'paused', accumulatedMs: elapsedMs(s, now), runningSince: null };
  return { ...s, status: 'paused', remainingMs: remainingMs(s, now), endsAt: null };
}

export function reset(s: PomodoroState, d: Durations): PomodoroState {
  return idle(s.mode, 'work', d, s.subjectId);
}

function studiedMs(s: PomodoroState, now: number) {
  return countsUp(s) ? elapsedMs(s, now) : s.phaseMs - remainingMs(s, now);
}

function sessionFor(s: PomodoroState, now: number): FinishedSession | null {
  if (s.phase !== 'work' || s.workStartedAt === null) return null;
  const durationSec = Math.round(studiedMs(s, now) / 1000);
  if (durationSec < MIN_RECORDED_SEC) return null;
  return { startedAt: s.workStartedAt, durationSec, subjectId: s.subjectId };
}

function nextPhase(s: PomodoroState, d: Durations): PomodoroState {
  return idle(s.mode, s.phase === 'work' ? 'break' : 'work', d, s.subjectId);
}

/** Comprueba si una cuenta atrás en marcha ha terminado; si es así pasa a la siguiente fase. */
export function advance(s: PomodoroState, now: number, d: Durations): Transition {
  if (s.status !== 'running' || countsUp(s) || remainingMs(s, now) > 0) return { state: s, finished: null };
  return { state: nextPhase(s, d), finished: sessionFor(s, now) };
}

/** Salta a la siguiente fase. Si se salta un bloque de estudio, se guarda lo estudiado. */
export function skip(s: PomodoroState, now: number, d: Durations): Transition {
  return { state: nextPhase(s, d), finished: sessionFor(s, now) };
}

/** Cronómetro: guarda lo estudiado y empieza ya el descanso fijo. */
export function takeBreak(s: PomodoroState, now: number, d: Durations): Transition {
  const finished = sessionFor(s, now);
  return { state: start(nextPhase(s, d), now), finished };
}

/** Guarda lo estudiado y vuelve al principio, sin descanso. */
export function finish(s: PomodoroState, now: number, d: Durations): Transition {
  return { state: reset(s, d), finished: sessionFor(s, now) };
}

/**
 * Tiempo estudiado en palabras cortas: "3 h 52 min", "52 min", "45 s".
 * Por encima de una hora se omiten los segundos.
 */
export function formatStudied(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
  if (m > 0) return s > 0 ? `${m} min ${s} s` : `${m} min`;
  return `${s} s`;
}

/** Reloj "h:mm:ss" / "mm:ss". Las cuentas atrás redondean hacia arriba. */
export function formatClock(ms: number, roundUp: boolean) {
  const total = roundUp ? Math.ceil(ms / 1000) : Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mmss = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return h > 0 ? `${h}:${mmss}` : mmss;
}
