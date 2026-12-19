import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon, IconBadge } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, EmptyState, ListRow, Screen, TabHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { countReviewable, getSettings, getStreak, listSubjects, minutesToday } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { clock } from '@/lib/clock';

function greeting(hour: number) {
  if (hour < 6) return 'Buenas noches';
  if (hour < 14) return 'Buenos días';
  if (hour < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

export default function HomeScreen() {
  const theme = useTheme();
  const { data } = useFocusQuery(async (db) => ({
    due: await countReviewable(db),
    streak: await getStreak(db),
    minutes: await minutesToday(db),
    subjects: await listSubjects(db),
    settings: await getSettings(db),
    hour: new Date(clock()).getHours(),
  }));

  if (!data) return <Screen tab>{null}</Screen>;
  const { settings } = data;
  const pending = data.subjects.filter((s) => s.dueCount + s.newCount > 0);
  const name = settings.profileName.trim();

  return (
    <Screen tab>
      <TabHeader
        subtitle={name ? `${greeting(data.hour)}, ${name}` : greeting(data.hour)}
        title="Repaso"
        right={<IconBadge name={settings.profileIcon} color={settings.profileColor} size={44} solid />}
      />

      <View style={styles.statsRow}>
        <Card style={styles.stat}>
          <View style={styles.statLabel}>
            <Icon name="fire" size={18} color={theme.streak} />
            <ThemedText type="caption" themeColor="textSecondary">
              Racha
            </ThemedText>
          </View>
          <ThemedText type="subtitle" style={{ color: theme.streak }}>
            {data.streak.current} {data.streak.current === 1 ? 'día' : 'días'}
          </ThemedText>
        </Card>
        <Card style={styles.stat}>
          <View style={styles.statLabel}>
            <Icon name="clock-outline" size={18} color={theme.primary} />
            <ThemedText type="caption" themeColor="textSecondary">
              Hoy
            </ThemedText>
          </View>
          <ThemedText type="subtitle">{data.minutes} min</ThemedText>
        </Card>
      </View>

      {data.subjects.length === 0 ? (
        <Card>
          <EmptyState
            icon="bookshelf"
            title="Empieza creando una asignatura"
            text="Cada asignatura tiene sus temas, PDFs, notas y tarjetas de repaso."
            action={<Button title="Crear asignatura" icon="plus" onPress={() => router.push('/subject/edit')} />}
          />
        </Card>
      ) : (
        <Card style={[styles.hero, { backgroundColor: theme.primary, borderColor: theme.primary }]}>
          <View style={styles.statLabel}>
            <Icon name="cards-outline" size={18} color={theme.onPrimary} />
            <ThemedText type="caption" style={{ color: theme.onPrimary, opacity: 0.85 }}>
              Para hoy
            </ThemedText>
          </View>
          <ThemedText type="title" style={{ color: theme.onPrimary }}>
            {data.due === 0
              ? '¡Todo al día!'
              : `${data.due} ${data.due === 1 ? 'tarjeta' : 'tarjetas'} para repasar`}
          </ThemedText>
          {data.due > 0 ? (
            <Button
              title="Empezar repaso"
              icon="play"
              variant="secondary"
              style={{ alignSelf: 'flex-start', marginTop: Spacing.two }}
              onPress={() => router.push('/review')}
            />
          ) : (
            <ThemedText style={{ color: theme.onPrimary, opacity: 0.9 }}>
              Añade tarjetas nuevas o haz una sesión de enfoque para seguir avanzando.
            </ThemedText>
          )}
        </Card>
      )}

      {pending.length > 0 && (
        <View style={{ gap: Spacing.two }}>
          <ThemedText type="caption" themeColor="textSecondary">
            Asignaturas con repaso pendiente
          </ThemedText>
          {pending.map((s, i) => (
            <ListRow
              key={s.id}
              index={i}
              title={s.name}
              subtitle={`${s.dueCount} pendientes · ${s.newCount} nuevas`}
              left={<IconBadge name={s.icon} color={s.color} size={40} />}
              onPress={() => router.push({ pathname: '/subject/[id]', params: { id: s.id } })}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: Spacing.three },
  stat: { flex: 1 },
  statLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  hero: { padding: Spacing.four, gap: Spacing.two },
});
