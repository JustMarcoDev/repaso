import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CLOCK_STYLES, LiveClock } from '@/components/clocks';
import { Icon } from '@/components/icon';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useStudyTimer } from '@/hooks/use-study-timer';
import { elapsedMs, formatClock } from '@/lib/pomodoro';

/** Siempre en oscuro: es un reloj para dejar a la vista mientras se estudia. */
const C = Colors.dark;

export default function FullscreenClockScreen() {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const timer = useStudyTimer();
  const { state, now, clockStyle } = timer;

  // Aquí se permite girar la pantalla (si el móvil tiene el giro automático activado).
  useEffect(() => {
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, []);

  const landscape = width > height;
  const size = landscape
    ? Math.min(height - insets.top - insets.bottom - Spacing.four * 2, width * 0.48)
    : Math.min(width - Spacing.four * 2, height * 0.5);

  const running = state?.status === 'running';
  const subject = timer.subjects.find((s) => s.id === state?.subjectId);
  const elapsed = state ? elapsedMs(state, now) : 0;
  const styleIndex = CLOCK_STYLES.findIndex((s) => s.value === clockStyle);
  const nextStyle = CLOCK_STYLES[(styleIndex + 1) % CLOCK_STYLES.length];

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + Spacing.two,
          paddingBottom: insets.bottom + Spacing.three,
          paddingLeft: insets.left + Spacing.four,
          paddingRight: insets.right + Spacing.four,
        },
      ]}>
      <StatusBar hidden style="light" />

      <View style={styles.topBar}>
        <RoundButton icon="fullscreen-exit" label="Salir de pantalla completa" onPress={() => router.back()} />
        <RoundButton
          icon={nextStyle.icon}
          label={`Cambiar a reloj ${nextStyle.label.toLowerCase()}`}
          onPress={() => timer.setClockStyle(nextStyle.value)}
        />
      </View>

      <View style={[styles.body, landscape && styles.bodyLandscape]}>
        <LiveClock
          style={clockStyle}
          size={size}
          colors={{ face: C.backgroundElement, border: C.border, text: C.text, muted: C.textSecondary, accent: C.primary }}
        />

        <View style={[styles.panel, landscape && { flex: 1, maxWidth: 360 }]}>
          <Text style={styles.caption} numberOfLines={1}>
            {running ? `Estudiando${subject ? ' · ' + subject.name : ''}` : 'Tiempo estudiado'}
          </Text>
          <Text style={styles.elapsed} accessibilityRole="timer">
            {formatClock(elapsed, false)}
          </Text>
          {state && (
            <Pressable
              accessibilityRole="button"
              onPress={running ? timer.stopClock : timer.start}
              style={({ pressed }) => [
                styles.mainButton,
                { backgroundColor: running ? C.danger : C.primary, opacity: pressed ? 0.8 : 1 },
              ]}>
              <Icon name={running ? 'stop' : 'play'} color={C.onPrimary} />
              <Text style={styles.mainButtonText}>{running ? 'Detener' : 'Empezar'}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

function RoundButton({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => [styles.round, { opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} color={C.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.background },
  topBar: { flexDirection: 'row', justifyContent: 'space-between' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.five },
  bodyLandscape: { flexDirection: 'row', gap: Spacing.five },
  panel: { alignItems: 'center', gap: Spacing.two, alignSelf: 'stretch' },
  caption: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  elapsed: { color: C.text, fontSize: 48, fontWeight: '800', fontVariant: ['tabular-nums'] },
  mainButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 56,
    minWidth: 220,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    marginTop: Spacing.two,
  },
  mainButtonText: { color: C.onPrimary, fontSize: 17, fontWeight: '700' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.backgroundElement,
  },
});
