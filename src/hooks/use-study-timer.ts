import { useFocusEffect, useIsFocused } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Vibration } from 'react-native';

import { DEFAULT_CLOCK_STYLE, isClockStyle, type ClockStyle } from '@/components/clocks';
import {
  addStudySession,
  getRaw,
  getSettings,
  listSubjects,
  sessionsToday,
  setRaw,
  type Subject,
} from '@/db/repo';
import { clock } from '@/lib/clock';
import {
  cancelPomodoroEnd,
  ensureNotificationPermission,
  notifyStudied,
  schedulePomodoroEnd,
} from '@/lib/notifications';
import {
  advance,
  elapsedMs,
  finish,
  formatStudied,
  normalize,
  pause,
  reset,
  setMode,
  skip,
  start,
  takeBreak,
  type Durations,
  type FinishedSession,
  type Mode,
  type PomodoroState,
} from '@/lib/pomodoro';

const STATE_KEY = 'pomodoroState';
const CLOCK_STYLE_KEY = 'clockStyle';

/** Programa el aviso de fin de una cuenta atrás. Es un extra: si falla, el temporizador sigue igual. */
async function notifyAtEnd(s: PomodoroState) {
  await cancelPomodoroEnd();
  if (s.status !== 'running' || s.endsAt === null) return;
  try {
    if (await ensureNotificationPermission()) await schedulePomodoroEnd(s.endsAt, s.phase);
  } catch (e) {
    console.warn('No se pudo programar el aviso del temporizador.', e);
  }
}

/** Ajusta la duración de una cuenta atrás parada a los valores actuales de Ajustes. */
function withCurrentDurations(s: PomodoroState, d: Durations): PomodoroState {
  if (s.status !== 'idle') return s;
  const ms = (s.phase === 'work' ? d.workMin : d.breakMin) * 60_000;
  return { ...s, remainingMs: ms, phaseMs: ms };
}

/**
 * Estado del temporizador de estudio (Pomodoro, cronómetro y tiempo), guardado en la base
 * de datos para que sobreviva al cierre de la app y se comparta entre pantallas.
 * Se recarga cada vez que la pantalla que lo usa vuelve a estar a la vista.
 */
export function useStudyTimer() {
  const db = useSQLiteContext();
  const [durations, setDurations] = useState<Durations>({ workMin: 25, breakMin: 5 });
  const [state, setState] = useState<PomodoroState | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [doneToday, setDoneToday] = useState(0);
  const [clockStyle, setClockStyleState] = useState<ClockStyle>(DEFAULT_CLOCK_STYLE);
  const [now, setNow] = useState(clock);
  const stateRef = useRef<PomodoroState | null>(null);
  const focused = useIsFocused();

  /** Guarda el estado y, si se terminó un bloque de estudio, la sesión. */
  const commit = useCallback(
    async (next: PomodoroState, finished: FinishedSession | null = null) => {
      stateRef.current = next;
      setState(next);
      setNow(clock());
      await setRaw(db, STATE_KEY, next);
      if (finished) {
        await addStudySession(db, finished);
        setDoneToday(await sessionsToday(db));
      }
    },
    [db],
  );

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const settings = await getSettings(db);
        const d = { workMin: settings.pomodoroWork, breakMin: settings.pomodoroBreak };
        setDurations(d);
        const list = await listSubjects(db);
        setSubjects(list);
        setDoneToday(await sessionsToday(db));
        const style = await getRaw<string>(db, CLOCK_STYLE_KEY);
        setClockStyleState(isClockStyle(style) ? style : DEFAULT_CLOCK_STYLE);

        // Siempre desde la base de datos: otra pantalla puede haberlo cambiado.
        let saved = normalize(await getRaw<PomodoroState>(db, STATE_KEY), d);
        if (saved.subjectId !== null && !list.some((s) => s.id === saved.subjectId)) {
          saved = { ...saved, subjectId: null };
        }
        const { state: s, finished } = advance(withCurrentDurations(saved, d), clock(), d);
        await commit(s, finished);
      })();
    }, [db, commit]),
  );

  // Solo hace falta refrescar 4 veces por segundo si hay un contador a la vista: en el modo
  // tiempo no se muestra, y en otra pantalla el fin de la cuenta atrás lo avisa la notificación
  // (al volver, la carga de arriba lo pone al día).
  const ticking = state?.status === 'running' && state.mode !== 'clock' && focused;

  // Refresca la pantalla y detecta el final de las cuentas atrás.
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => {
      const t = clock();
      setNow(t);
      const current = stateRef.current;
      if (!current) return;
      const { state: s, finished } = advance(current, t, durations);
      if (s !== current) {
        Vibration.vibrate([0, 400, 200, 400]);
        commit(s, finished);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [ticking, durations, commit]);

  const current = () => stateRef.current ?? state!;

  const actions = {
    setMode: (m: Mode) => commit(setMode(current(), m, durations)),
    setSubject: (id: number | null) => commit({ ...current(), subjectId: id }),
    setClockStyle: async (style: ClockStyle) => {
      setClockStyleState(style);
      await setRaw(db, CLOCK_STYLE_KEY, style);
    },
    start: async () => {
      const next = start(current(), clock());
      await commit(next);
      await notifyAtEnd(next);
    },
    pause: async () => {
      await cancelPomodoroEnd();
      const paused = pause(current(), clock());
      await commit(paused);
      return paused;
    },
    reset: async () => {
      await cancelPomodoroEnd();
      await commit(reset(current(), durations));
    },
    skip: async () => {
      await cancelPomodoroEnd();
      const { state: s, finished } = skip(current(), clock(), durations);
      await commit(s, finished);
    },
    finish: async () => {
      await cancelPomodoroEnd();
      const { state: s, finished } = finish(current(), clock(), durations);
      await commit(s, finished);
    },
    takeBreak: async () => {
      const { state: s, finished } = takeBreak(current(), clock(), durations);
      await commit(s, finished);
      await notifyAtEnd(s);
    },
    /** Modo tiempo: detiene, guarda la sesión y avisa de cuánto se ha estudiado. */
    stopClock: async () => {
      const s = current();
      const t = clock();
      const studied = formatStudied(elapsedMs(s, t));
      const { state: next, finished } = finish(s, t, durations);
      await commit(next, finished);
      const subject = subjects.find((x) => x.id === s.subjectId);
      const title = `Has estudiado ${studied}`;
      const body = finished
        ? `${subject ? subject.name + ' · ' : ''}Sesión guardada en tu progreso.`
        : 'Las sesiones de menos de 1 minuto no se guardan.';
      if (!(await notifyStudied(title, body))) Alert.alert(title, body);
    },
  };

  return { state, durations, subjects, doneToday, now, clockStyle, ...actions };
}
