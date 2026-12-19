import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CLOCK_STYLES, LiveClock } from '@/components/clocks';
import { Icon } from '@/components/icon';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useStudyTimer } from '@/hooks/use-study-timer';

/** Siempre en oscuro: es un reloj para dejar a la vista mientras se estudia. */
const C = Colors.dark;
/** Sin tocar la pantalla este tiempo, los botones se ocultan y solo queda el reloj. */
const HIDE_AFTER_MS = 15_000;

export default function FullscreenClockScreen() {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const timer = useStudyTimer();
  const { state, clockStyle } = timer;
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Muestra los botones y reinicia la cuenta para ocultarlos. */
  const wake = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), HIDE_AFTER_MS);
  }, []);

  useEffect(() => {
    hideTimer.current = setTimeout(() => setControlsVisible(false), HIDE_AFTER_MS);
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  // Aquí se permite girar la pantalla (si el móvil tiene el giro automático activado).
  useEffect(() => {
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, []);

  const fade = useAnimatedStyle(() => ({ opacity: withTiming(controlsVisible ? 1 : 0, { duration: 400 }) }));

  const landscape = width > height;
  const size = landscape
    ? Math.min(height - insets.top - insets.bottom - Spacing.four * 2, width * 0.6)
    : Math.min(width - Spacing.four * 2, height * 0.55);

  const status = state?.status ?? 'idle';
  const styleIndex = CLOCK_STYLES.findIndex((s) => s.value === clockStyle);
  const nextStyle = CLOCK_STYLES[(styleIndex + 1) % CLOCK_STYLES.length];

  // Un toque mientras los botones están ocultos solo los vuelve a mostrar.
  const press = (action: () => void) => () => {
    if (!controlsVisible) return wake();
    wake();
    action();
  };

  return (
    <Pressable
      accessible={false}
      onPress={wake}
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

      <Animated.View style={[styles.topBar, fade]} pointerEvents={controlsVisible ? 'auto' : 'none'}>
        <RoundButton icon="fullscreen-exit" label="Salir de pantalla completa" onPress={press(() => router.back())} />
        <RoundButton
          icon={nextStyle.icon}
          label={`Cambiar a reloj ${nextStyle.label.toLowerCase()}`}
          onPress={press(() => timer.setClockStyle(nextStyle.value))}
        />
      </Animated.View>

      <View style={styles.body}>
        <LiveClock
          style={clockStyle}
          size={size}
          colors={{ face: C.backgroundElement, border: C.border, text: C.text, muted: C.textSecondary, accent: C.primary }}
        />
      </View>

      {state && (
        <Animated.View
          style={[styles.controls, fade, landscape && styles.controlsLandscape]}
          pointerEvents={controlsVisible ? 'auto' : 'none'}>
          {status === 'idle' ? (
            <MainButton icon="play" title="Empezar" color={C.primary} onPress={press(timer.start)} />
          ) : (
            <>
              <MainButton
                icon={status === 'running' ? 'pause' : 'play'}
                title={status === 'running' ? 'Pausar' : 'Reanudar'}
                color={C.backgroundSelected}
                textColor={C.text}
                onPress={press(status === 'running' ? timer.pause : timer.start)}
              />
              <MainButton icon="stop" title="Detener" color={C.danger} onPress={press(timer.stopClock)} />
            </>
          )}
        </Animated.View>
      )}
    </Pressable>
  );
}

function MainButton({
  icon,
  title,
  color,
  textColor = C.onPrimary,
  onPress,
}: {
  icon: string;
  title: string;
  color: string;
  textColor?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.mainButton, { backgroundColor: color, opacity: pressed ? 0.8 : 1 }]}>
      <Icon name={icon} color={textColor} />
      <Text style={[styles.mainButtonText, { color: textColor }]}>{title}</Text>
    </Pressable>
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
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.three },
  controlsLandscape: { position: 'absolute', right: Spacing.four, bottom: Spacing.four },
  mainButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 56,
    minWidth: 150,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
  },
  mainButtonText: { fontSize: 17, fontWeight: '700' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.backgroundElement,
  },
});
