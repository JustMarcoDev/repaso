import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';

export type ClockStyle = 'analog' | 'digital' | 'minimal';

export const CLOCK_STYLES: { value: ClockStyle; label: string; icon: string }[] = [
  { value: 'analog', label: 'Analógico', icon: 'clock-time-four-outline' },
  { value: 'digital', label: 'Digital', icon: 'clock-digital' },
  { value: 'minimal', label: 'Minimal', icon: 'format-letter-case' },
];

export const DEFAULT_CLOCK_STYLE: ClockStyle = 'analog';

export function isClockStyle(v: unknown): v is ClockStyle {
  return CLOCK_STYLES.some((s) => s.value === v);
}

export interface ClockColors {
  face: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
}

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const BORDER = 2;
const pad = (n: number) => String(n).padStart(2, '0');
const localOffsetMs = () => -new Date().getTimezoneOffset() * 60_000;
const currentTime = () => Date.now();

/** Hora actual, refrescada cada segundo mientras `active`. */
function useNow(active: boolean) {
  const [now, setNow] = useState(currentTime);
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [active]);
  return now;
}

/**
 * Reloj de la hora local en uno de varios estilos.
 * `active` = false lo congela (por ejemplo, cuando su pestaña no está a la vista).
 */
export function LiveClock({
  style,
  size,
  colors,
  active = true,
}: {
  style: ClockStyle;
  size: number;
  colors: ClockColors;
  active?: boolean;
}) {
  if (style === 'analog') return <AnalogClock size={size} colors={colors} active={active} />;
  return <TextClock minimal={style === 'minimal'} size={size} colors={colors} active={active} />;
}

function TextClock({
  minimal,
  size,
  colors,
  active,
}: {
  minimal: boolean;
  size: number;
  colors: ClockColors;
  active: boolean;
}) {
  const date = new Date(useNow(active));
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const day = DAYS[date.getDay()];
  const label = `${day[0].toUpperCase()}${day.slice(1)}, ${date.getDate()} de ${MONTHS[date.getMonth()]}`;

  if (minimal) {
    const big = size * 0.42;
    return (
      <View style={[styles.textClock, { width: size, height: size }]} accessibilityLabel={`Son las ${hh}:${mm}`}>
        <Text style={[styles.minimal, { fontSize: big, lineHeight: big * 1.02, color: colors.text }]}>{hh}</Text>
        <Text style={[styles.minimal, { fontSize: big, lineHeight: big * 1.02, color: colors.accent }]}>{mm}</Text>
        <Text style={[styles.date, { color: colors.muted, fontSize: Math.max(13, size * 0.05) }]}>{label}</Text>
      </View>
    );
  }

  const big = size * 0.27;
  return (
    <View style={[styles.textClock, { width: size, height: size }]} accessibilityLabel={`Son las ${hh}:${mm}`}>
      <View style={styles.digitalRow}>
        <Text style={[styles.digital, { fontSize: big, lineHeight: big * 1.1, color: colors.text }]}>
          {hh}:{mm}
        </Text>
        <Text style={[styles.digital, { fontSize: big * 0.36, lineHeight: big * 0.5, color: colors.accent }]}>
          {pad(date.getSeconds())}
        </Text>
      </View>
      <Text style={[styles.date, { color: colors.muted, fontSize: Math.max(13, size * 0.055) }]}>{label}</Text>
    </View>
  );
}

function AnalogClock({ size, colors, active }: { size: number; colors: ClockColors; active: boolean }) {
  const offset = useSharedValue(0);
  const hour = useSharedValue(0);
  const minute = useSharedValue(0);
  const second = useSharedValue(0);

  // Las agujas se calculan en cada fotograma: la de los segundos gira de forma continua.
  const frame = useFrameCallback(() => {
    'worklet';
    const t = Date.now() + offset.value;
    second.value = ((t % 60_000) / 60_000) * 360;
    minute.value = ((t % 3_600_000) / 3_600_000) * 360;
    hour.value = ((t % 43_200_000) / 43_200_000) * 360;
  }, false);

  useEffect(() => {
    offset.set(localOffsetMs());
    frame.setActive(active);
    return () => frame.setActive(false);
  }, [active, frame, offset]);

  const ticks = Array.from({ length: 60 }, (_, i) => i);
  // Todo se dibuja dentro del borde, así que el centro está en la mitad del área interior.
  const inner = size - BORDER * 2;
  const r = inner / 2;

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Reloj analógico con la hora local"
      style={[
        styles.face,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.face, borderColor: colors.border },
      ]}>
      {ticks.map((i) => {
        const major = i % 5 === 0;
        return (
          <View key={i} style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${i * 6}deg` }] }]}>
            <View
              style={{
                position: 'absolute',
                top: size * 0.04,
                left: r - (major ? 1.5 : 0.75),
                width: major ? 3 : 1.5,
                height: size * (major ? 0.07 : 0.03),
                borderRadius: 2,
                backgroundColor: major ? colors.text : colors.muted,
              }}
            />
          </View>
        );
      })}

      {[12, 3, 6, 9].map((n) => {
        const angle = (n / 12) * Math.PI * 2;
        const dist = r * 0.62;
        const box = size * 0.16;
        return (
          <Text
            key={n}
            style={{
              position: 'absolute',
              width: box,
              left: r + Math.sin(angle) * dist - box / 2,
              top: r - Math.cos(angle) * dist - size * 0.06,
              textAlign: 'center',
              fontSize: size * 0.085,
              lineHeight: size * 0.12,
              fontWeight: '700',
              color: colors.text,
            }}>
            {n}
          </Text>
        );
      })}

      <Hand angle={hour} size={inner} length={0.26} width={size * 0.028} color={colors.text} />
      <Hand angle={minute} size={inner} length={0.38} width={size * 0.018} color={colors.text} />
      <Hand angle={second} size={inner} length={0.42} tail={0.09} width={Math.max(2, size * 0.008)} color={colors.accent} />
      <View
        style={{
          position: 'absolute',
          width: size * 0.05,
          height: size * 0.05,
          borderRadius: size * 0.025,
          left: r - size * 0.025,
          top: r - size * 0.025,
          backgroundColor: colors.accent,
        }}
      />
    </View>
  );
}

function Hand({
  angle,
  size,
  length,
  width,
  color,
  tail = 0.05,
}: {
  angle: SharedValue<number>;
  size: number;
  length: number;
  width: number;
  color: string;
  tail?: number;
}) {
  const rotation = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  const r = size / 2;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, rotation]}>
      <View
        style={{
          position: 'absolute',
          left: r - width / 2,
          top: r - size * length,
          width,
          height: size * (length + tail),
          borderRadius: width / 2,
          backgroundColor: color,
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  face: { borderWidth: BORDER, overflow: 'hidden' },
  textClock: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  digitalRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  digital: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  minimal: { fontWeight: '200', fontVariant: ['tabular-nums'], letterSpacing: -2 },
  date: { marginTop: 8 },
});
