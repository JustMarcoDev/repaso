import { router, useIsFocused } from 'expo-router';
import { Alert, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CLOCK_STYLES, LiveClock, type ClockStyle } from '@/components/clocks';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Button, ChipSelect, IconButton, Screen, Segmented, TabHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useStudyTimer } from '@/hooks/use-study-timer';
import { useTheme } from '@/hooks/use-theme';
import { clock } from '@/lib/clock';
import { elapsedMs, formatClock, remainingMs, type Mode, type PomodoroState } from '@/lib/pomodoro';

export default function FocusScreen() {
  const theme = useTheme();
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const timer = useStudyTimer();
  const { state, durations, subjects, doneToday, now } = timer;

  if (!state) return <Screen tab>{null}</Screen>;

  const isWork = state.phase === 'work';
  const mode = state.mode;
  const countsUp = mode !== 'countdown' && isWork;
  const idle = state.status === 'idle';
  const running = state.status === 'running';
  const shown = countsUp ? elapsedMs(state, now) : remainingMs(state, now);
  // En el cronómetro, el relleno da una vuelta completa cada hora.
  const progress = countsUp ? (shown % 3_600_000) / 3_600_000 : 1 - shown / state.phaseMs;
  const accent = isWork ? theme.primary : theme.good;
  const subject = subjects.find((s) => s.id === state.subjectId);

  /** Cronómetro: al pausar se pregunta si se va a descansar o si solo es una pausa. */
  const askAfterPause = (paused: PomodoroState) => {
    const studied = formatClock(elapsedMs(paused, clock()), false);
    Alert.alert('¿Vas a descansar?', `Llevas ${studied} de estudio.`, [
      { text: 'Solo pausar', style: 'cancel' },
      { text: 'Terminar', onPress: timer.finish },
      { text: `Descansar ${durations.breakMin} min`, onPress: timer.takeBreak },
    ]);
  };

  const onPause = async () => {
    const paused = await timer.pause();
    if (mode === 'stopwatch' && isWork) askAfterPause(paused);
  };

  const label = isWork ? `Estudio${subject ? ' · ' + subject.name : ''}` : 'Descanso';
  const statusText =
    state.status === 'paused' ? 'En pausa' : idle ? 'Listo' : countsUp ? 'Estudiando' : ' ';

  const subjectPicker = (
    <ChipSelect<number | null>
      value={state.subjectId}
      disabled={running}
      onChange={timer.setSubject}
      options={[
        { value: null, label: 'General', color: theme.textSecondary, icon: 'shape-outline' },
        ...subjects.map((s) => ({ value: s.id, label: s.name, color: s.color, icon: s.icon })),
      ]}
    />
  );

  return (
    <Screen tab>
      <TabHeader title="Enfoque" />

      <Segmented<Mode>
        value={mode}
        onChange={timer.setMode}
        options={[
          { value: 'countdown', label: 'Pomodoro', icon: 'timer-sand' },
          { value: 'stopwatch', label: 'Cronómetro', icon: 'timer-outline' },
          { value: 'clock', label: 'Tiempo', icon: 'clock-time-four-outline' },
        ]}
      />
      {/* Siempre ocupa su hueco para que los botones no se muevan al empezar. */}
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={{ textAlign: 'center', opacity: idle ? 0 : 1 }}
        accessibilityElementsHidden={idle}>
        {mode === 'clock' ? 'Detén el tiempo para cambiar de modo.' : 'Reinicia o termina para cambiar de modo.'}
      </ThemedText>

      {subjectPicker}

      {mode === 'clock' ? (
        <ClockMode
          style={timer.clockStyle}
          onStyle={timer.setClockStyle}
          size={Math.min(width - Spacing.four * 2, 300)}
          active={focused}
          elapsed={shown}
          running={running}
          label={label}
          onStart={timer.start}
          onStop={timer.stopClock}
        />
      ) : (
        <>
          <View style={styles.center}>
            <View style={[styles.ring, { borderColor: theme.backgroundSelected }]}>
              <View
                style={[styles.fill, { backgroundColor: accent + '18', height: `${Math.round(progress * 100)}%` }]}
              />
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
              <Button
                title={state.status === 'paused' ? 'Continuar' : 'Empezar'}
                icon="play"
                onPress={timer.start}
              />
            )}
            <View style={{ flexDirection: 'row', gap: Spacing.two }}>
              <Button title="Reiniciar" icon="restart" variant="ghost" style={{ flex: 1 }} onPress={timer.reset} />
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
                  onPress={timer.skip}
                />
              )}
            </View>
          </View>
        </>
      )}

      <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {doneToday > 0
          ? `${doneToday} ${doneToday === 1 ? 'sesión completada' : 'sesiones completadas'} hoy`
          : mode === 'clock'
            ? 'Pulsa empezar al sentarte a estudiar y detener al acabar.'
            : mode === 'stopwatch'
              ? `Estudia sin límite. Al pausar, eliges si descansas ${durations.breakMin} min.`
              : `Bloques de ${durations.workMin} min de estudio y ${durations.breakMin} de descanso.`}
      </ThemedText>
    </Screen>
  );
}

/** Modo tiempo: la hora local siempre en marcha y, debajo, lo estudiado desde que se pulsó empezar. */
function ClockMode({
  style,
  onStyle,
  size,
  active,
  elapsed,
  running,
  label,
  onStart,
  onStop,
}: {
  style: ClockStyle;
  onStyle: (s: ClockStyle) => void;
  size: number;
  active: boolean;
  elapsed: number;
  running: boolean;
  label: string;
  onStart: () => void;
  onStop: () => void;
}) {
  const theme = useTheme();
  return (
    <>
      <Segmented<ClockStyle> value={style} onChange={onStyle} options={CLOCK_STYLES} />

      <View style={styles.center}>
        <LiveClock
          style={style}
          size={size}
          active={active}
          colors={{
            face: theme.backgroundElement,
            border: theme.border,
            text: theme.text,
            muted: theme.textSecondary,
            accent: theme.primary,
          }}
        />
      </View>

      <View style={styles.elapsed}>
        <View style={styles.phase}>
          <Icon name={running ? 'record-circle-outline' : 'timer-outline'} size={16} color={theme.primary} />
          <ThemedText type="caption" style={{ color: theme.primary }} numberOfLines={1}>
            {running ? label : 'Tiempo estudiado'}
          </ThemedText>
        </View>
        <ThemedText type="title" style={{ fontVariant: ['tabular-nums'] }} accessibilityRole="timer">
          {formatClock(elapsed, false)}
        </ThemedText>
      </View>

      <View style={{ flexDirection: 'row', gap: Spacing.two, alignItems: 'center' }}>
        {running ? (
          <Button title="Detener" icon="stop" variant="danger" style={{ flex: 1 }} onPress={onStop} />
        ) : (
          <Button title="Empezar" icon="play" style={{ flex: 1 }} onPress={onStart} />
        )}
        <IconButton icon="fullscreen" label="Pantalla completa" onPress={() => router.push('/clock')} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: Spacing.two },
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
  phase: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, maxWidth: 260 },
  elapsed: { alignItems: 'center', gap: 2 },
});
