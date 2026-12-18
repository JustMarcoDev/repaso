import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, ColorDot, EmptyState, ListRow, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { countReviewQueue, getStreak, listSubjects, minutesToday } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';

function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 6) return 'Buenas noches';
  if (h < 14) return 'Buenos días';
  if (h < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

export default function HomeScreen() {
  const theme = useTheme();
  const { data } = useFocusQuery(async (db) => ({
    due: await countReviewQueue(db),
    streak: await getStreak(db),
    minutes: await minutesToday(db),
    subjects: await listSubjects(db),
  }));

  if (!data) return <Screen tab>{null}</Screen>;
  const pending = data.subjects.filter((s) => s.dueCount + s.newCount > 0);

  return (
    <Screen tab>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <ThemedText type="small" themeColor="textSecondary">
            {greeting()}
          </ThemedText>
          <ThemedText type="title">Repaso</ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajustes"
          onPress={() => router.push('/settings')}
          style={[styles.iconBtn, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <ThemedText style={{ fontSize: 20 }}>⚙️</ThemedText>
        </Pressable>
      </View>

      <View style={styles.statsRow}>
        <Card style={styles.stat}>
          <ThemedText type="caption" themeColor="textSecondary">
            Racha
          </ThemedText>
          <ThemedText type="subtitle" style={{ color: theme.streak }}>
            🔥 {data.streak.current} {data.streak.current === 1 ? 'día' : 'días'}
          </ThemedText>
        </Card>
        <Card style={styles.stat}>
          <ThemedText type="caption" themeColor="textSecondary">
            Estudiado hoy
          </ThemedText>
          <ThemedText type="subtitle">{data.minutes} min</ThemedText>
        </Card>
      </View>

      {data.subjects.length === 0 ? (
        <Card>
          <EmptyState
            emoji="📚"
            title="Empieza creando una asignatura"
            text="Cada asignatura tiene sus apuntes y sus tarjetas de repaso."
            action={<Button title="Crear asignatura" onPress={() => router.push('/subject/edit')} />}
          />
        </Card>
      ) : (
        <Card style={[styles.hero, { backgroundColor: theme.primary, borderColor: theme.primary }]}>
          <ThemedText type="caption" style={{ color: theme.onPrimary, opacity: 0.85 }}>
            Para hoy
          </ThemedText>
          <ThemedText type="title" style={{ color: theme.onPrimary }}>
            {data.due === 0
              ? '¡Todo al día! ✨'
              : `${data.due} ${data.due === 1 ? 'tarjeta' : 'tarjetas'} para repasar`}
          </ThemedText>
          {data.due > 0 ? (
            <Button
              title="Empezar repaso"
              variant="secondary"
              style={{ alignSelf: 'flex-start', marginTop: Spacing.two }}
              onPress={() => router.push('/review')}
            />
          ) : (
            <ThemedText style={{ color: theme.onPrimary, opacity: 0.9 }}>
              Añade tarjetas nuevas o haz un Pomodoro para seguir avanzando.
            </ThemedText>
          )}
        </Card>
      )}

      {pending.length > 0 && (
        <View style={{ gap: Spacing.two }}>
          <ThemedText type="caption" themeColor="textSecondary">
            Asignaturas con repaso pendiente
          </ThemedText>
          {pending.map((s) => (
            <ListRow
              key={s.id}
              title={s.name}
              subtitle={`${s.dueCount} pendientes · ${s.newCount} nuevas`}
              left={<ColorDot color={s.color} />}
              onPress={() => router.push({ pathname: '/subject/[id]', params: { id: s.id } })}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: Spacing.two },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  statsRow: { flexDirection: 'row', gap: Spacing.three },
  stat: { flex: 1 },
  hero: { padding: Spacing.four, gap: Spacing.two },
});
