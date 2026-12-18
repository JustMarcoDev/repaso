/**
 * Repetición espaciada: variante simplificada de SM-2 (el algoritmo clásico de Anki).
 *
 * - Las tarjetas nuevas pasan por unos "pasos de aprendizaje" cortos (1 y 10 minutos)
 *   antes de "graduarse" a repasos en días.
 * - En repaso, el intervalo se multiplica por el factor de facilidad (ease) de la tarjeta.
 * - Fallar una tarjeta en repaso ("Otra vez") es un lapso: vuelve a aprendizaje,
 *   baja su facilidad y su intervalo se reinicia a 1 día.
 *
 * Todo es puro (sin fechas implícitas ni base de datos) para poder testearlo.
 */

export type CardState = 'new' | 'learning' | 'review';
export type Grade = 'again' | 'hard' | 'good' | 'easy';

export const GRADES: Grade[] = ['again', 'hard', 'good', 'easy'];

export interface SrsCard {
  state: CardState;
  /** Factor de facilidad: cuánto crece el intervalo en cada acierto. */
  ease: number;
  /** Intervalo actual en días (0 si nunca se ha graduado). */
  intervalDays: number;
  reps: number;
  lapses: number;
  /** Paso de aprendizaje actual (solo en estado `learning`). */
  step: number;
  /** Marca de tiempo (ms) del próximo repaso. */
  due: number;
}

export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

export const LEARNING_STEPS_MIN = [1, 10];
export const START_EASE = 2.5;
export const MIN_EASE = 1.3;
export const GRADUATING_INTERVAL = 1;
export const EASY_INTERVAL = 4;
export const MASTERED_INTERVAL = 21;
const MAX_INTERVAL = 36500;

export function newCardSrs(now: number): SrsCard {
  return { state: 'new', ease: START_EASE, intervalDays: 0, reps: 0, lapses: 0, step: 0, due: now };
}

function graduate(card: SrsCard, intervalDays: number, now: number): SrsCard {
  return { ...card, state: 'review', step: 0, intervalDays, due: now + intervalDays * DAY };
}

function scheduleLearning(card: SrsCard, grade: Grade, now: number): SrsCard {
  const steps = LEARNING_STEPS_MIN;
  const step = Math.min(card.step, steps.length - 1);
  const base = { ...card, state: 'learning' as const, reps: card.reps + 1 };

  switch (grade) {
    case 'again':
      return { ...base, step: 0, due: now + steps[0] * MINUTE };
    case 'hard': {
      const delay = step < steps.length - 1 ? (steps[step] + steps[step + 1]) / 2 : steps[step] * 1.5;
      return { ...base, step, due: now + delay * MINUTE };
    }
    case 'good':
      if (step + 1 < steps.length) {
        return { ...base, step: step + 1, due: now + steps[step + 1] * MINUTE };
      }
      return graduate(base, Math.max(GRADUATING_INTERVAL, card.intervalDays), now);
    case 'easy':
      return graduate(base, Math.max(EASY_INTERVAL, card.intervalDays + 1), now);
  }
}

function scheduleReview(card: SrsCard, grade: Grade, now: number): SrsCard {
  const base = { ...card, reps: card.reps + 1 };
  const grow = (factor: number) =>
    Math.min(MAX_INTERVAL, Math.max(card.intervalDays + 1, Math.round(card.intervalDays * factor)));

  switch (grade) {
    case 'again':
      return {
        ...base,
        state: 'learning',
        step: 0,
        lapses: card.lapses + 1,
        ease: Math.max(MIN_EASE, card.ease - 0.2),
        intervalDays: GRADUATING_INTERVAL,
        due: now + LEARNING_STEPS_MIN[0] * MINUTE,
      };
    case 'hard': {
      const ease = Math.max(MIN_EASE, card.ease - 0.15);
      const intervalDays = grow(1.2);
      return { ...base, ease, intervalDays, due: now + intervalDays * DAY };
    }
    case 'good': {
      const intervalDays = grow(card.ease);
      return { ...base, intervalDays, due: now + intervalDays * DAY };
    }
    case 'easy': {
      const intervalDays = grow(card.ease * 1.3);
      return { ...base, ease: card.ease + 0.15, intervalDays, due: now + intervalDays * DAY };
    }
  }
}

/** Devuelve el nuevo estado de la tarjeta tras responder con `grade` en el instante `now`. */
export function schedule(card: SrsCard, grade: Grade, now: number): SrsCard {
  return card.state === 'review'
    ? scheduleReview(card, grade, now)
    : scheduleLearning(card, grade, now);
}

/** Tiempo (ms) hasta el próximo repaso para cada respuesta posible. */
export function previewIntervals(card: SrsCard, now: number): Record<Grade, number> {
  return {
    again: schedule(card, 'again', now).due - now,
    hard: schedule(card, 'hard', now).due - now,
    good: schedule(card, 'good', now).due - now,
    easy: schedule(card, 'easy', now).due - now,
  };
}

/** Etiqueta corta y legible para un intervalo en ms ("10 min", "4 d", "2 meses"). */
export function formatInterval(ms: number): string {
  const minutes = ms / MINUTE;
  if (minutes < 1) return '<1 min';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)} h`;
  const days = ms / DAY;
  if (days < 30) return `${Math.round(days)} d`;
  if (days < 365) {
    const months = Math.round(days / 30);
    return months === 1 ? '1 mes' : `${months} meses`;
  }
  return `${(days / 365).toFixed(1).replace('.', ',')} años`;
}

export function isMastered(card: Pick<SrsCard, 'state' | 'intervalDays'>): boolean {
  return card.state === 'review' && card.intervalDays >= MASTERED_INTERVAL;
}
