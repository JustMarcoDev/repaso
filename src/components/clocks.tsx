import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { timeInWords } from '@/lib/time-words';

export type ClockStyle = 'analog' | 'classic' | 'digital' | 'flip' | 'dots' | 'words' | 'minimal';

export const CLOCK_STYLES: { value: ClockStyle; label: string; icon: string }[] = [
  { value: 'analog', label: 'Analógico', icon: 'clock-time-four-outline' },
  { value: 'classic', label: 'Clásico', icon: 'roman-numeral-4' },
  { value: 'digital', label: 'Digital', icon: 'clock-digital' },
  { value: 'flip', label: 'Flip', icon: 'view-agenda-outline' },
  { value: 'dots', label: 'Puntos', icon: 'dots-circle' },
  { value: 'words', label: 'Palabras', icon: 'format-quote-close' },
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
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const BORDER = 2;

const pad = (n: number) => String(n).padStart(2, '0');
const localOffsetMs = () => -new Date().getTimezoneOffset() * 60_000;
const currentTime = () => Date.now();

function dateLabel(d: Date) {
  const day = DAYS[d.getDay()];
  return `${day[0].toUpperCase()}${day.slice(1)}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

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

interface ClockProps {
  size: number;
  colors: ClockColors;
  active: boolean;
}

/**
 * Reloj de la hora local en uno de varios estilos.
 * `active` = false lo congela (por ejemplo, cuando su pantalla no está a la vista).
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
  const props = { size, colors, active };
  switch (style) {
    case 'analog':
      return <AnalogClock {...props} />;
    case 'classic':
      return <AnalogClock {...props} roman />;
    case 'flip':
      return <FlipClock {...props} />;
    case 'dots':
      return <DotsClock {...props} />;
    case 'words':
      return <WordsClock {...props} />;
    case 'minimal':
      return <MinimalClock {...props} />;
    default:
      return <DigitalClock {...props} />;
  }
}

function DigitalClock({ size, colors, active }: ClockProps) {
  const date = new Date(useNow(active));
  const big = size * 0.27;
  return (
    <View style={[styles.textClock, { width: size, height: size }]} accessibilityLabel={spokenTime(date)}>
      <View style={styles.digitalRow}>
        <Text style={[styles.digital, { fontSize: big, lineHeight: big * 1.1, color: colors.text }]}>
          {pad(date.getHours())}:{pad(date.getMinutes())}
        </Text>
        <Text style={[styles.digital, { fontSize: big * 0.36, lineHeight: big * 0.5, color: colors.accent }]}>
          {pad(date.getSeconds())}
        </Text>
      </View>
      <Text style={[styles.date, { color: colors.muted, fontSize: Math.max(13, size * 0.055) }]}>
        {dateLabel(date)}
      </Text>
    </View>
  );
}

function MinimalClock({ size, colors, active }: ClockProps) {
  const date = new Date(useNow(active));
  const big = size * 0.42;
  const line = { fontSize: big, lineHeight: big * 1.02 };
  return (
    <View style={[styles.textClock, { width: size, height: size }]} accessibilityLabel={spokenTime(date)}>
      <Text style={[styles.minimal, line, { color: colors.text }]}>{pad(date.getHours())}</Text>
      <Text style={[styles.minimal, line, { color: colors.accent }]}>{pad(date.getMinutes())}</Text>
      <Text style={[styles.date, { color: colors.muted, fontSize: Math.max(13, size * 0.05) }]}>
        {dateLabel(date)}
      </Text>
    </View>
  );
}

/** Dos tarjetas tipo reloj de paletas, con la línea de pliegue en medio. */
function FlipClock({ size, colors, active }: ClockProps) {
  const date = new Date(useNow(active));
  const tileW = size * 0.44;
  const tileH = size * 0.5;
  const digits = size * 0.3;
  const tile = (value: string) => (
    <View
      style={[
        styles.tile,
        { width: tileW, height: tileH, borderRadius: size * 0.06, backgroundColor: colors.face, borderColor: colors.border },
      ]}>
      <Text style={[styles.digital, { fontSize: digits, lineHeight: digits * 1.15, color: colors.text }]}>{value}</Text>
      <View style={[styles.fold, { backgroundColor: colors.border }]} />
    </View>
  );
  return (
    <View style={[styles.textClock, { width: size, height: size }]} accessibilityLabel={spokenTime(date)}>
      <View style={[styles.digitalRow, { alignItems: 'center', gap: size * 0.04 }]}>
        {tile(pad(date.getHours()))}
        {tile(pad(date.getMinutes()))}
      </View>
      <Text style={[styles.date, { color: colors.muted, fontSize: Math.max(13, size * 0.05) }]}>
        {dateLabel(date)} · <Text style={{ color: colors.accent }}>{pad(date.getSeconds())}</Text>
      </Text>
    </View>
  );
}

/** Anillo de 60 puntos que se va llenando con los segundos, y la hora en el centro. */
function DotsClock({ size, colors, active }: ClockProps) {
  const date = new Date(useNow(active));
  const seconds = date.getSeconds();
  const r = size / 2;
  const ringR = r * 0.88;
  const big = size * 0.2;
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={spokenTime(date)}>
      {Array.from({ length: 60 }, (_, i) => {
        const angle = (i / 60) * Math.PI * 2;
        const major = i % 5 === 0;
        const dot = size * (i === seconds ? 0.045 : major ? 0.026 : 0.018);
        const lit = i <= seconds;
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              left: r + Math.sin(angle) * ringR - dot / 2,
              top: r - Math.cos(angle) * ringR - dot / 2,
              backgroundColor: lit ? colors.accent : colors.border,
              opacity: lit && i !== seconds ? 0.75 : 1,
            }}
          />
        );
      })}
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={[styles.digital, { fontSize: big, lineHeight: big * 1.15, color: colors.text }]}>
          {pad(date.getHours())}:{pad(date.getMinutes())}
        </Text>
        <Text style={[styles.date, { color: colors.muted, fontSize: Math.max(12, size * 0.045), marginTop: 2 }]}>
          {dateLabel(date)}
        </Text>
      </View>
    </View>
  );
}

/** La hora escrita como se dice: "Son las tres y cuarto de la tarde". */
function WordsClock({ size, colors, active }: ClockProps) {
  const date = new Date(useNow(active));
  const t = timeInWords(date.getHours(), date.getMinutes());
  const big = size * 0.13;
  return (
    <View style={[styles.textClock, { width: size, minHeight: size * 0.8 }]} accessibilityLabel={spokenTime(date)}>
      <Text style={[styles.wordsLead, { color: colors.muted, fontSize: big * 0.55 }]}>{t.lead}</Text>
      <Text style={[styles.words, { color: colors.text, fontSize: big, lineHeight: big * 1.15 }]}>{t.main}</Text>
      <Text style={[styles.wordsLead, { color: colors.accent, fontSize: big * 0.55 }]}>{t.period}</Text>
      <Text style={[styles.date, { color: colors.muted, fontSize: Math.max(13, size * 0.05) }]}>
        {pad(date.getHours())}:{pad(date.getMinutes())} · {dateLabel(date)}
      </Text>
    </View>
  );
}

function spokenTime(d: Date) {
  return `Son las ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function AnalogClock({ size, colors, active, roman = false }: ClockProps & { roman?: boolean }) {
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

  // Todo se dibuja dentro del borde, así que el centro está en la mitad del área interior.
  const inner = size - BORDER * 2;
  const r = inner / 2;
  const labels = roman ? ROMAN.map((label, i) => ({ label, i })) : [12, 3, 6, 9].map((n) => ({ label: String(n), i: n % 12 }));

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Reloj analógico con la hora local"
      style={[
        styles.face,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.face, borderColor: colors.border },
      ]}>
      {Array.from({ length: 60 }, (_, i) => {
        const major = i % 5 === 0;
        // El clásico solo marca los minutos: las horas las indican los números romanos.
        if (roman && major) return null;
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

      {labels.map(({ label, i }) => {
        const angle = (i / 12) * Math.PI * 2;
        const dist = r * (roman ? 0.76 : 0.62);
        const box = size * 0.18;
        const font = size * (roman ? 0.065 : 0.085);
        return (
          <Text
            key={label}
            style={{
              position: 'absolute',
              width: box,
              left: r + Math.sin(angle) * dist - box / 2,
              top: r - Math.cos(angle) * dist - font * 0.7,
              textAlign: 'center',
              fontSize: font,
              lineHeight: font * 1.4,
              fontWeight: roman ? '600' : '700',
              fontFamily: roman ? 'serif' : undefined,
              color: colors.text,
            }}>
            {label}
          </Text>
        );
      })}

      <Hand angle={hour} size={inner} length={0.26} width={size * (roman ? 0.02 : 0.028)} color={colors.text} />
      <Hand angle={minute} size={inner} length={0.38} width={size * (roman ? 0.012 : 0.018)} color={colors.text} />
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
  center: { alignItems: 'center', justifyContent: 'center' },
  textClock: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  digitalRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  digital: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  minimal: { fontWeight: '200', fontVariant: ['tabular-nums'], letterSpacing: -2 },
  date: { marginTop: 8, textAlign: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, overflow: 'hidden' },
  fold: { position: 'absolute', left: 0, right: 0, top: '50%', height: 2, marginTop: -1 },
  words: { fontWeight: '800', textAlign: 'center' },
  wordsLead: { fontWeight: '600', textAlign: 'center' },
});
