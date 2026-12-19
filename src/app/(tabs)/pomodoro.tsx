import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Vibration, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Button, ChipSelect, Screen, Segmented, TabHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  addStudySession,
  getRaw,
  getSettings,
  listSubjects,
  sessionsToday,
  setRaw,
  type Subject,
} from '@/db/repo';
import { useTheme } from '@/hooks/use-theme';
import { clock } from '@/lib/clock';
import { cancelPomodoroEnd, ensureNotificationPermission, schedulePomodoroEnd } from '@/lib/notifications';
import {
  advance,
  elapsedMs,
  finish,
  normalize,
  pause,
  remainingMs,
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

function formatClock(ms: number, roundUp: boolean) {
  const total = roundUp ? Math.ceil(ms / 1000) : Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mmss = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return h > 0 ? `${h}:${mmss}` : mmss;
}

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

export default function FocusScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [durations, setDurations] = useState<Durations>({ workMin: 25, breakMin: 5 });
  const [state, setState] = useState<PomodoroState | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [doneToday, setDoneToday] = useState(0);
  const [now, setNow] = useState(clock);
  const stateRef = useRef<PomodoroState | null>(null);

  /** Guarda el estado (sobrevive a cerrar la app) y, si se terminó un bloque, la sesión. */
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

  // Cargar ajustes, asignaturas y el estado guardado cada vez que se entra en la pestaña.
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const settings = await getSettings(db);
        const d = { workMin: settings.pomodoroWork, breakMin: settings.pomodoroBreak };
        setDurations(d);
        const list = await listSubjects(db);
        setSubjects(list);
        setDoneToday(await sessionsToday(db));

        let saved = stateRef.current ?? normalize(await getRaw<PomodoroState>(db, STATE_KEY), d);
        // La asignatura elegida puede haberse borrado.
        if (saved.subjectId !== null && !list.some((s) => s.id === saved.subjectId)) {
          saved = { ...saved, subjectId: null };
        }
        const { state: s, finished } = advance(withCurrentDurations(saved, d), clock(), d);
        await commit(s, finished);
      })();
    }, [db, commit]),
  );

  const running = state?.status === 'running';

  // Reloj: refresca la pantalla y detecta el final de las cuentas atrás.
  useEffect(() => {
    if (!running) return;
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
  }, [running, durations, commit]);

  if (!state) return <Screen tab>{null}</Screen>;

  const isWork = state.phase === 'work';
  const stopwatch = state.mode === 'stopwatch';
  const countsUp = stopwatch && isWork;
  const idle = state.status === 'idle';
  const shown = countsUp ? elapsedMs(state, now) : remainingMs(state, now);
  // En el cronómetro, el relleno da una vuelta completa cada hora.
  const progress = countsUp ? (shown % 3_600_000) / 3_600_000 : 1 - shown / state.phaseMs;
  const accent = isWork ? theme.primary : theme.good;
  const subject = subjects.find((s) => s.id === state.subjectId);

  const onStart = async () => {
    const next = start(state, clock());
    await commit(next);
    await notifyAtEnd(next);
  };

  const onFinish = async () => {
    await cancelPomodoroEnd();
    const { state: s, finished } = finish(stateRef.current ?? state, clock(), durations);
    await commit(s, finished);
  };

  /** Cronómetro: al pausar se pregunta si se va a descansar o si solo es una pausa. */
  const askAfterPause = (paused: PomodoroState) => {
    const studied = formatClock(elapsedMs(paused, clock()), false);
    Alert.alert('¿Vas a descansar?', `Llevas ${studied} de estudio.`, [
      { text: 'Solo pausar', style: 'cancel' },
      { text: 'Terminar', onPress: onFinish },
      {
        text: `Descansar ${durations.breakMin} min`,
        onPress: async () => {
          const { state: s, finished } = takeBreak(stateRef.current ?? paused, clock(), durations);
          await commit(s, finished);
          await notifyAtEnd(s);
        },
      },
    ]);
  };

  const onPause = async () => {
    await cancelPomodoroEnd();
    const paused = pause(state, clock());
    await commit(paused);
    if (countsUp) askAfterPause(paused);
  };

  const onReset = async () => {
    await cancelPomodoroEnd();
    await commit(reset(state, durations));
  };

  const onSkip = async () => {
    await cancelPomodoroEnd();
    const { state: s, finished } = skip(state, clock(), durations);
    await commit(s, finished);
  };

  const label = isWork ? `Estudio${subject ? ' · ' + subject.name : ''}` : 'Descanso';
  const statusText =
    state.status === 'paused'
      ? 'En pausa'
      : idle
        ? 'Listo'
        : countsUp
          ? 'Estudiando'
          : ' ';

  return (
    <Screen tab>
      <TabHeader title="Enfoque" />

      <Segmented<Mode>
        value={state.mode}
        onChange={(m) => commit(setMode(state, m, durations))}
        options={[
          { value: 'countdown', label: 'Pomodoro', icon: 'timer-sand' },
          { value: 'stopwatch', label: 'Cronómetro', icon: 'timer-outline' },
        ]}
      />
      {/* Siempre ocupa su hueco para que los botones no se muevan al empezar. */}
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={{ textAlign: 'center', opacity: idle ? 0 : 1 }}
        accessibilityElementsHidden={idle}>
        Reinicia o termina para cambiar de modo.
      </ThemedText>

      <ChipSelect<number | null>
        value={state.subjectId}
        disabled={running}
        onChange={(id) => commit({ ...state, subjectId: id })}
        options={[
          { value: null, label: 'General', color: theme.textSecondary, icon: 'shape-outline' },
          ...subjects.map((s) => ({ value: s.id, label: s.name, color: s.color, icon: s.icon })),
        ]}
      />

      <View style={styles.center}>
        <View style={[styles.ring, { borderColor: theme.backgroundSelected }]}>
          <View style={[styles.fill, { backgroundColor: accent + '18', height: `${Math.round(progress * 100)}%` }]} />
          <View style={styles.phase}>
            <Icon
              name={isWork ? (countsUp ? 'timer-outline' : 'book-open-variant') : 'coffee'}
              size={16}
              color={accent}
            />
            <ThemedText type="caption" style={{ color: accent }} numberOfLines={1}>
              {label}
            </ThemedText>
          </View>
          <ThemedText type="huge" accessibilityRole="timer">
            {formatClock(shown, !countsUp)}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {statusText}
          </ThemedText>
        </View>
      </View>

      <View style={{ gap: Spacing.two }}>
        {running ? (
          <Button title="Pausar" icon="pause" variant="secondary" onPress={onPause} />
        ) : (
          <Button title={state.status === 'paused' ? 'Continuar' : 'Empezar'} icon="play" onPress={onStart} />
        )}
        <View style={{ flexDirection: 'row', gap: Spacing.two }}>
          <Button title="Reiniciar" icon="restart" variant="ghost" style={{ flex: 1 }} onPress={onReset} />
          {countsUp ? (
            <Button
              title="Terminar"
              icon="stop"
              variant="ghost"
              style={{ flex: 1 }}
              disabled={idle}
              onPress={running ? onPause : () => askAfterPause(state)}
            />
          ) : (
            <Button
              title={isWork ? 'Descansar' : 'Saltar'}
              icon="skip-next"
              variant="ghost"
              style={{ flex: 1 }}
              onPress={onSkip}
            />
          )}
        </View>
      </View>

      <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {doneToday > 0
          ? `${doneToday} ${doneToday === 1 ? 'sesión completada' : 'sesiones completadas'} hoy`
          : stopwatch
            ? `Estudia sin límite. Al pausar, eliges si descansas ${durations.breakMin} min.`
            : `Bloques de ${durations.workMin} min de estudio y ${durations.breakMin} de descanso.`}
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: Spacing.three },
  ring: {
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    gap: Spacing.one,
  },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  phase: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, maxWidth: 220 },
});
