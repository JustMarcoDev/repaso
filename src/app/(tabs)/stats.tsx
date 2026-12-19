import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/icon';
import { Card, ColorDot, Screen, TabHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { cardStateCounts, getStreak, listSubjects, minutesByDay, reviewsByDay } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { clock } from '@/lib/clock';
import { addDays, dayKey, lastNDays } from '@/lib/dates';

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const HEATMAP_WEEKS = 6;
const CHART_HEIGHT = 140;

export default function StatsScreen() {
  const theme = useTheme();
  const { data } = useFocusQuery(async (db) => ({
    streak: await getStreak(db),
    minutes: await minutesByDay(db, 7),
    reviews: await reviewsByDay(db, HEATMAP_WEEKS * 7),
    cards: await cardStateCounts(db),
    subjects: await listSubjects(db),
    now: clock(),
  }));

  if (!data) return <Screen tab>{null}</Screen>;
  const { now } = data;

  // --- Minutos de los últimos 7 días, apilados por asignatura ---
  const days = lastNDays(7, now);
  const colorOf = (id: number | null) => data.subjects.find((s) => s.id === id)?.color ?? theme.textSecondary;
  const perDay = days.map((day) => data.minutes.filter((m) => m.day === day));
  const totals = perDay.map((rows) => rows.reduce((sum, r) => sum + r.minutes, 0));
  const maxMinutes = Math.max(30, ...totals);
  const weekTotal = totals.reduce((a, b) => a + b, 0);
  const usedSubjects = data.subjects.filter((s) => data.minutes.some((m) => m.subjectId === s.id));

  // --- Calendario de actividad: semanas completas de lunes a domingo ---
  const today = new Date(now);
  const mondayOffset = (today.getDay() + 6) % 7;
  const firstMonday = addDays(now, -mondayOffset - (HEATMAP_WEEKS - 1) * 7);
  const reviewsMap = new Map(data.reviews.map((r) => [r.day, r.count]));
  const minutesMap = new Map<string, number>();
  data.minutes.forEach((m) => minutesMap.set(m.day, (minutesMap.get(m.day) ?? 0) + m.minutes));
  const todayKey = dayKey(now);
  const weeks = Array.from({ length: HEATMAP_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => dayKey(addDays(firstMonday, w * 7 + d))),
  );
  const level = (key: string) => {
    const n = reviewsMap.get(key) ?? 0;
    if (n === 0) return 0;
    if (n < 10) return 1;
    if (n < 30) return 2;
    return 3;
  };

  // --- Estado de las tarjetas ---
  const { fresh, learning, young, mastered } = data.cards;
  const totalCards = fresh + learning + young + mastered;
  const segments = [
    { label: 'Nuevas', count: fresh, color: theme.easy },
    { label: 'Aprendiendo', count: learning, color: theme.hard },
    { label: 'En repaso', count: young, color: theme.primary },
    { label: 'Dominadas', count: mastered, color: theme.good },
  ];

  return (
    <Screen tab>
      <TabHeader title="Progreso" />

      <View style={{ flexDirection: 'row', gap: Spacing.three }}>
        <Card style={{ flex: 1 }}>
          <ThemedText type="caption" themeColor="textSecondary">
            Racha actual
          </ThemedText>
          <View style={styles.statValue}>
            <Icon name="fire" size={24} color={theme.streak} />
            <ThemedText type="subtitle" style={{ color: theme.streak }}>
              {data.streak.current}
            </ThemedText>
          </View>
        </Card>
        <Card style={{ flex: 1 }}>
          <ThemedText type="caption" themeColor="textSecondary">
            Mejor racha
          </ThemedText>
          <View style={styles.statValue}>
            <Icon name="trophy-outline" size={24} color={theme.hard} />
            <ThemedText type="subtitle">{data.streak.best}</ThemedText>
          </View>
        </Card>
      </View>

      <Card>
        <ThemedText type="heading">Tiempo de estudio</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {weekTotal} min en los últimos 7 días
        </ThemedText>
        <View style={styles.chart} accessibilityLabel={`Minutos por día: ${totals.join(', ')}`}>
          {perDay.map((rows, i) => (
            <View key={days[i]} style={styles.barCol}>
              <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                {totals[i] > 0 ? totals[i] : ''}
              </ThemedText>
              <View style={[styles.barTrack, { backgroundColor: theme.backgroundSelected }]}>
                {rows.map((r) => (
                  <View
                    key={String(r.subjectId)}
                    style={{ height: (r.minutes / maxMinutes) * CHART_HEIGHT, backgroundColor: colorOf(r.subjectId) }}
                  />
                ))}
              </View>
              <ThemedText
                type="smallBold"
                themeColor={days[i] === todayKey ? 'text' : 'textSecondary'}
                style={{ fontSize: 12 }}>
                {WEEKDAYS[(new Date(addDays(now, i - 6)).getDay() + 6) % 7]}
              </ThemedText>
            </View>
          ))}
        </View>
        {usedSubjects.length > 0 && (
          <View style={styles.legend}>
            {usedSubjects.map((s) => (
              <View key={s.id} style={styles.legendItem}>
                <ColorDot color={s.color} size={10} />
                <ThemedText type="small">{s.name}</ThemedText>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card>
        <ThemedText type="heading">Tarjetas</ThemedText>
        {totalCards === 0 ? (
          <ThemedText themeColor="textSecondary">Todavía no has creado tarjetas.</ThemedText>
        ) : (
          <>
            <View style={styles.stackBar}>
              {segments
                .filter((s) => s.count > 0)
                .map((s) => (
                  <View key={s.label} style={{ flex: s.count, backgroundColor: s.color }} />
                ))}
            </View>
            <View style={styles.legend}>
              {segments.map((s) => (
                <View key={s.label} style={styles.legendItem}>
                  <ColorDot color={s.color} size={10} />
                  <ThemedText type="small">
                    {s.label}: <ThemedText type="smallBold">{s.count}</ThemedText>
                  </ThemedText>
                </View>
              ))}
            </View>
          </>
        )}
      </Card>

      <Card>
        <ThemedText type="heading">Actividad</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Tarjetas repasadas por día, últimas {HEATMAP_WEEKS} semanas
        </ThemedText>
        <View style={styles.heatRow}>
          {WEEKDAYS.map((w) => (
            <ThemedText key={w} type="smallBold" themeColor="textSecondary" style={styles.heatLabel}>
              {w}
            </ThemedText>
          ))}
        </View>
        {weeks.map((week) => (
          <View key={week[0]} style={styles.heatRow}>
            {week.map((key) => {
              const future = key > todayKey;
              const l = level(key);
              const studied = (minutesMap.get(key) ?? 0) > 0;
              return (
                <View
                  key={key}
                  accessibilityLabel={`${key}: ${reviewsMap.get(key) ?? 0} repasos`}
                  style={[
                    styles.heatCell,
                    {
                      backgroundColor: future
                        ? 'transparent'
                        : l === 0
                          ? studied
                            ? theme.primarySoft
                            : theme.backgroundSelected
                          : theme.primary + ['', '77', 'B3', 'FF'][l],
                      borderColor: key === todayKey ? theme.text : 'transparent',
                    },
                  ]}
                />
              );
            })}
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statValue: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two, marginTop: Spacing.two },
  barCol: { flex: 1, alignItems: 'center', gap: Spacing.one },
  barTrack: {
    width: '100%',
    height: CHART_HEIGHT,
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three, marginTop: Spacing.two },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  stackBar: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', marginTop: Spacing.two },
  heatRow: { flexDirection: 'row', gap: 6 },
  heatLabel: { flex: 1, textAlign: 'center', fontSize: 11 },
  heatCell: { flex: 1, aspectRatio: 1, borderRadius: 6, borderWidth: 1.5 },
});
