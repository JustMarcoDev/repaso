import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Vibration, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, ColorDot, Screen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  addStudySession,
  getRaw,
  getSettings,
  listSubjects,
  pomodorosToday,
  setRaw,
  type Subject,
} from '@/db/repo';
import { useTheme } from '@/hooks/use-theme';
import { clock } from '@/lib/clock';
import { cancelPomodoroEnd, ensureNotificationPermission, schedulePomodoroEnd } from '@/lib/notifications';
import {
  advance,
  initialPomodoro,
  pause,
  remainingMs,
  reset,
  skip,
  start,
  type Durations,
  type FinishedSession,
  type PomodoroState,
} from '@/lib/pomodoro';

const STATE_KEY = 'pomodoroState';

function mmss(ms: number) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function PomodoroScreen() {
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
      await setRaw(db, STATE_KEY, next);
      if (finished) {
        await addStudySession(db, finished);
        setDoneToday(await pomodorosToday(db));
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
        setDoneToday(await pomodorosToday(db));

        let saved = stateRef.current ?? (await getRaw<PomodoroState>(db, STATE_KEY)) ?? initialPomodoro(d);
        // La asignatura elegida puede haberse borrado.
        if (saved.subjectId !== null && !list.some((s) => s.id === saved.subjectId)) {
          saved = { ...saved, subjectId: null };
        }
        // Si cambiaron las duraciones en Ajustes, aplícalas al temporizador parado.
        if (saved.status === 'idle') saved = { ...saved, ...phaseReset(saved, d) };
        const { state: s, finished } = advance(saved, clock(), d);
        await commit(s, finished);
      })();
    }, [db, commit]),
  );

  const running = state?.status === 'running';

  // Reloj: refresca la pantalla y detecta el final de la fase.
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

  const left = remainingMs(state, now);
  const progress = 1 - left / state.phaseMs;
  const isWork = state.phase === 'work';
  const accent = isWork ? theme.primary : theme.good;
  const subject = subjects.find((s) => s.id === state.subjectId);

  const onStart = async () => {
    const t = clock();
    const next = start(state, t);
    setNow(t);
    await commit(next);
    if (await ensureNotificationPermission()) await schedulePomodoroEnd(next.endsAt!, next.phase);
  };
  const onPause = async () => {
    await cancelPomodoroEnd();
    await commit(pause(state, clock()));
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
  const chooseSubject = (id: number | null) => commit({ ...state, subjectId: id });

  return (
    <Screen tab>
      <ThemedText type="title" style={{ paddingTop: Spacing.two }}>
        Pomodoro
      </ThemedText>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.two }}>
        {[{ id: null, name: 'General', color: theme.textSecondary }, ...subjects].map((s) => {
          const active = s.id === state.subjectId;
          return (
            <Pressable
              key={s.id ?? 'none'}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              disabled={running}
              onPress={() => chooseSubject(s.id)}
              style={[
                styles.chip,
                {
                  borderColor: active ? s.color : theme.border,
                  backgroundColor: active ? s.color + '22' : theme.backgroundElement,
                  opacity: running && !active ? 0.4 : 1,
                },
              ]}>
              <ColorDot color={s.color} size={10} />
              <ThemedText type="smallBold">{s.name}</ThemedText>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.center}>
        <View style={[styles.ring, { borderColor: theme.backgroundSelected }]}>
          <View
            style={[
              styles.fill,
              { backgroundColor: accent + '18', height: `${Math.round(progress * 100)}%` },
            ]}
          />
          <ThemedText type="caption" style={{ color: accent }}>
            {isWork ? `Estudio${subject ? ' · ' + subject.name : ''}` : 'Descanso'}
          </ThemedText>
          <ThemedText type="huge" accessibilityRole="timer">
            {mmss(left)}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {state.status === 'paused' ? 'En pausa' : state.status === 'idle' ? 'Listo' : ' '}
          </ThemedText>
        </View>
      </View>

      <View style={{ gap: Spacing.two }}>
        {running ? (
          <Button title="Pausar" variant="secondary" onPress={onPause} />
        ) : (
          <Button title={state.status === 'paused' ? 'Continuar' : 'Empezar'} onPress={onStart} />
        )}
        <View style={{ flexDirection: 'row', gap: Spacing.two }}>
          <Button title="Reiniciar" variant="ghost" style={{ flex: 1 }} onPress={onReset} />
          <Button
            title={isWork ? 'Descansar ya' : 'Saltar descanso'}
            variant="ghost"
            style={{ flex: 1 }}
            onPress={onSkip}
          />
        </View>
      </View>

      <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {doneToday === 0
          ? `Bloques de ${durations.workMin} min de estudio y ${durations.breakMin} de descanso.`
          : `🍅 ${doneToday} ${doneToday === 1 ? 'bloque completado' : 'bloques completados'} hoy`}
      </ThemedText>
    </Screen>
  );
}

/** Ajusta la duración de la fase parada a los valores actuales de Ajustes. */
function phaseReset(s: PomodoroState, d: Durations): Partial<PomodoroState> {
  const ms = (s.phase === 'work' ? d.workMin : d.breakMin) * 60_000;
  return { remainingMs: ms, phaseMs: ms, subjectId: s.subjectId };
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  center: { alignItems: 'center', paddingVertical: Spacing.four },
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
});
