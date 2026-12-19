import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon, IconBadge } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Card, ListRow, Screen, TabHeader } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { getProfileStats, getSettings } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { computeAchievements } from '@/lib/achievements';

function hours(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  return `${(minutes / 60).toFixed(1).replace('.', ',')} h`;
}

export default function ProfileScreen() {
  const theme = useTheme();
  const { data } = useFocusQuery(async (db) => ({
    settings: await getSettings(db),
    stats: await getProfileStats(db),
  }));

  if (!data) return <Screen tab>{null}</Screen>;
  const { settings, stats } = data;
  const achievements = computeAchievements(stats);
  const unlocked = achievements.filter((a) => a.unlocked).length;

  const totals = [
    { icon: 'clock-outline', label: 'Estudiado', value: hours(stats.studyMinutes) },
    { icon: 'repeat', label: 'Repasos', value: String(stats.reviews) },
    { icon: 'cards-outline', label: 'Tarjetas', value: String(stats.cards) },
    { icon: 'brain', label: 'Dominadas', value: String(stats.mastered) },
    { icon: 'calendar-check-outline', label: 'Días activos', value: String(stats.activeDays) },
    { icon: 'trophy-outline', label: 'Mejor racha', value: `${stats.bestStreak} d` },
  ];

  return (
    <Screen tab>
      <TabHeader title="Perfil" />

      <Card style={styles.identity}>
        <IconBadge name={settings.profileIcon} color={settings.profileColor} size={72} solid />
        <View style={{ flex: 1, gap: 2 }}>
          <ThemedText type="subtitle" numberOfLines={1}>
            {settings.profileName.trim() || 'Estudiante'}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {unlocked} de {achievements.length} logros · racha de {stats.currentStreak}{' '}
            {stats.currentStreak === 1 ? 'día' : 'días'}
          </ThemedText>
        </View>
      </Card>
      <ListRow
        title="Editar perfil"
        left={<Icon name="account-edit-outline" color={theme.primary} />}
        onPress={() => router.push('/profile/edit')}
      />

      <ThemedText type="caption" themeColor="textSecondary">
        Resumen
      </ThemedText>
      <View style={styles.totals}>
        {totals.map((t) => (
          <Card key={t.label} style={styles.total}>
            <Icon name={t.icon} size={20} color={theme.primary} />
            <ThemedText type="heading">{t.value}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t.label}
            </ThemedText>
          </Card>
        ))}
      </View>

      <ThemedText type="caption" themeColor="textSecondary">
        Logros · {unlocked}/{achievements.length}
      </ThemedText>
      <Card style={{ gap: Spacing.three }}>
        {achievements.map((a) => (
          <View key={a.id} style={styles.achievement} accessibilityLabel={`${a.title}: ${a.description}`}>
            <View
              style={[
                styles.medal,
                { backgroundColor: a.unlocked ? theme.streak + '26' : theme.backgroundSelected },
              ]}>
              <Icon name={a.icon} size={24} color={a.unlocked ? theme.streak : theme.textSecondary} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.one }}>
                <ThemedText type="smallBold" themeColor={a.unlocked ? 'text' : 'textSecondary'}>
                  {a.title}
                </ThemedText>
                {a.unlocked ? <Icon name="check-decagram" size={16} color={theme.good} /> : null}
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                {a.description}
              </ThemedText>
              {!a.unlocked && (
                <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
                  <View style={[styles.fill, { width: `${a.progress * 100}%`, backgroundColor: theme.primary }]} />
                </View>
              )}
            </View>
            {!a.unlocked && (
              <ThemedText type="small" themeColor="textSecondary" style={{ fontVariant: ['tabular-nums'] }}>
                {a.value}/{a.goal}
              </ThemedText>
            )}
          </View>
        ))}
      </Card>

      <ThemedText type="caption" themeColor="textSecondary">
        App
      </ThemedText>
      <ListRow
        title="Ajustes"
        subtitle="Recordatorio, temporizador y tarjetas nuevas"
        left={<Icon name="cog-outline" color={theme.primary} />}
        onPress={() => router.push('/settings')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  total: { width: '31.5%', flexGrow: 1, gap: 2, padding: Spacing.two + 4 },
  achievement: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  medal: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  track: { height: 6, borderRadius: Radius.pill, overflow: 'hidden', marginTop: 2 },
  fill: { height: '100%', borderRadius: Radius.pill },
});
