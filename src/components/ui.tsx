import type { ComponentRef, ReactNode, Ref } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Pantalla con fondo, márgenes y scroll. `tab` añade el margen superior seguro (sin cabecera). */
export function Screen({
  children,
  tab = false,
  scroll = true,
}: {
  children: ReactNode;
  tab?: boolean;
  scroll?: boolean;
}) {
  const theme = useTheme();
  const content = (
    <Animated.View entering={FadeIn.duration(180)} style={[styles.content, !scroll && { flex: 1 }]}>
      {children}
    </Animated.View>
  );
  return (
    <SafeAreaView
      edges={tab ? ['top', 'left', 'right'] : ['left', 'right', 'bottom']}
      style={[styles.screen, { backgroundColor: theme.background }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        <View style={[styles.scroll, { flex: 1 }]}>{content}</View>
      )}
    </SafeAreaView>
  );
}

/** Título grande de las pestañas, con una acción opcional a la derecha. */
export function TabHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={styles.tabHeader}>
      <View style={{ flex: 1 }}>
        {subtitle ? (
          <ThemedText type="small" themeColor="textSecondary">
            {subtitle}
          </ThemedText>
        ) : null}
        <ThemedText type="title">{title}</ThemedText>
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, style]}>
      {children}
    </View>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  title,
  icon,
  variant = 'primary',
  style,
  disabled,
  ...rest
}: PressableProps & { title: string; icon?: string; variant?: ButtonVariant; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const bg = { primary: theme.primary, secondary: theme.primarySoft, danger: 'transparent', ghost: 'transparent' }[
    variant
  ];
  const fg = { primary: theme.onPrimary, secondary: theme.primary, danger: theme.danger, ghost: theme.primary }[
    variant
  ];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        variant === 'danger' && { borderWidth: 1, borderColor: theme.danger },
        style,
      ]}
      {...rest}>
      {icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <ThemedText type="smallBold" style={{ color: fg, fontSize: 16 }}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

/** Botón redondo solo con icono (cabeceras). */
export function IconButton({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconBtn,
        { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement, borderColor: theme.border },
      ]}>
      <Icon name={icon} size={22} color={theme.primary} />
    </Pressable>
  );
}

export function TextField({
  label,
  style,
  ref,
  ...rest
}: TextInputProps & { label?: string; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const theme = useTheme();
  return (
    <View style={{ gap: Spacing.one }}>
      {label ? (
        <ThemedText type="caption" themeColor="textSecondary">
          {label}
        </ThemedText>
      ) : null}
      <TextInput
        ref={ref}
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.input,
          { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border },
          rest.multiline && { minHeight: 120, textAlignVertical: 'top' },
          style,
        ]}
        {...rest}
      />
    </View>
  );
}

/** Fila pulsable de una lista. Aparece con una pequeña animación. */
export function ListRow({
  title,
  subtitle,
  left,
  right,
  onPress,
  index = 0,
}: {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  /** Posición en la lista, para escalonar la animación de entrada. */
  index?: number;
}) {
  const theme = useTheme();
  return (
    <Animated.View entering={FadeInDown.duration(220).delay(Math.min(index, 8) * 30)}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement, borderColor: theme.border },
        ]}>
        {left}
        <View style={{ flex: 1, gap: 2 }}>
          <ThemedText type="heading" numberOfLines={1} style={{ fontSize: 16 }}>
            {title}
          </ThemedText>
          {subtitle ? (
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
              {subtitle}
            </ThemedText>
          ) : null}
        </View>
        {right ?? (onPress ? <Icon name="chevron-right" size={22} color={theme.textSecondary} /> : null)}
      </Pressable>
    </Animated.View>
  );
}

/** Encabezado de sección con una acción opcional ("+ Tema"). */
export function SectionHeader({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <ThemedText type="caption" themeColor="textSecondary" style={{ flex: 1 }}>
        {title}
      </ThemedText>
      {action ? (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={action.onPress} style={styles.sectionAction}>
          <Icon name="plus" size={18} color={theme.primary} />
          <ThemedText type="smallBold" style={{ color: theme.primary }}>
            {action.label}
          </ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ColorDot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export function Badge({ label, color }: { label: string; color?: string }) {
  const theme = useTheme();
  const c = color ?? theme.primary;
  return (
    <View style={[styles.badge, { backgroundColor: c + '22' }]}>
      <ThemedText type="smallBold" style={{ color: c, fontSize: 12, lineHeight: 16 }}>
        {label}
      </ThemedText>
    </View>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: string; title: string; text: string; action?: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.primarySoft }]}>
        <Icon name={icon} size={32} color={theme.primary} />
      </View>
      <ThemedText type="heading" style={{ textAlign: 'center' }}>
        {title}
      </ThemedText>
      {text ? (
        <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
          {text}
        </ThemedText>
      ) : null}
      {action}
    </View>
  );
}

/** Control para subir/bajar un número (ajustes). */
export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  format = String,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
}) {
  const theme = useTheme();
  const btn = (icon: string, label: string, next: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => onChange(next)}
      style={[styles.stepBtn, { backgroundColor: theme.primarySoft, opacity: disabled ? 0.35 : 1 }]}>
      <Icon name={icon} size={20} color={theme.primary} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {btn('minus', 'Reducir', Math.max(min, value - step), value <= min)}
      <ThemedText type="heading" style={{ minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {format(value)}
      </ThemedText>
      {btn('plus', 'Aumentar', Math.min(max, value + step), value >= max)}
    </View>
  );
}

/** Selector de opciones en forma de pestañas (p. ej. Material / Tarjetas). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; icon?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: theme.backgroundSelected }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && { backgroundColor: theme.backgroundElement }]}>
            {o.icon ? <Icon name={o.icon} size={18} color={active ? theme.primary : theme.textSecondary} /> : null}
            <ThemedText
              type="smallBold"
              themeColor={active ? 'text' : 'textSecondary'}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ flexShrink: 1 }}>
              {o.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Fila horizontal de opciones seleccionables (asignatura del Pomodoro, tema de una tarjeta...). */
export function ChipSelect<T extends string | number | null>({
  options,
  value,
  onChange,
  disabled = false,
}: {
  options: { value: T; label: string; color?: string; icon?: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.two }}>
      {options.map((o) => {
        const active = o.value === value;
        const color = o.color ?? theme.primary;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            disabled={disabled}
            onPress={() => onChange(o.value)}
            style={[
              styles.chip,
              {
                borderColor: active ? color : theme.border,
                backgroundColor: active ? color + '22' : theme.backgroundElement,
                opacity: disabled && !active ? 0.4 : 1,
              },
            ]}>
            {o.icon ? <Icon name={o.icon} size={16} color={active ? color : theme.textSecondary} /> : null}
            <ThemedText type="smallBold" style={active ? { color } : undefined}>
              {o.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Rejilla para elegir un color. */
export function ColorPicker({ colors, value, onChange }: { colors: string[]; value: string; onChange: (c: string) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.grid}>
      {colors.map((c) => (
        <Pressable
          key={c}
          accessibilityRole="radio"
          accessibilityState={{ selected: c === value }}
          accessibilityLabel={`Color ${c}`}
          onPress={() => onChange(c)}
          style={[styles.swatch, { backgroundColor: c, borderColor: c === value ? theme.text : 'transparent' }]}>
          {c === value ? <Icon name="check" size={20} color="#FFFFFF" /> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** Rejilla para elegir un icono. */
export function IconPicker({
  icons,
  value,
  color,
  onChange,
}: {
  icons: string[];
  value: string;
  color: string;
  onChange: (icon: string) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.grid}>
      {icons.map((name) => {
        const active = name === value;
        return (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Icono ${name}`}
            onPress={() => onChange(name)}
            style={[
              styles.swatch,
              {
                backgroundColor: active ? color : theme.backgroundElement,
                borderColor: active ? color : theme.border,
                borderWidth: 1,
              },
            ]}>
            <Icon name={name} size={22} color={active ? '#FFFFFF' : theme.textSecondary} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center', paddingBottom: Spacing.six },
  content: { width: '100%', maxWidth: MaxContentWidth, padding: Spacing.three, gap: Spacing.three },
  tabHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  card: { borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.three, gap: Spacing.two },
  button: {
    minHeight: 48,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.two },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  badge: { paddingHorizontal: Spacing.two, paddingVertical: 2, borderRadius: Radius.pill },
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.five, paddingHorizontal: Spacing.three },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  stepBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderRadius: Radius.pill, padding: 4 },
  segment: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two + 4 },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
