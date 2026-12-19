import Constants from 'expo-constants';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Card, Screen, Stepper } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getSettings, setSetting, type Settings } from '@/db/repo';
import { useTheme } from '@/hooks/use-theme';
import { cancelDailyReminder, ensureNotificationPermission, scheduleDailyReminder } from '@/lib/notifications';

const pad = (n: number) => String(n).padStart(2, '0');

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <ThemedText>{label}</ThemedText>
        {hint ? (
          <ThemedText type="small" themeColor="textSecondary">
            {hint}
          </ThemedText>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [s, setS] = useState<Settings | null>(null);

  useEffect(() => {
    getSettings(db).then(setS);
  }, [db]);

  if (!s) return null;

  const update = async <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setS((prev) => (prev ? { ...prev, [key]: value } : prev));
    await setSetting(db, key, value);
  };

  const setReminderTime = async (hour: number, minute: number) => {
    await update('reminderHour', hour);
    await update('reminderMinute', minute);
    if (s.reminderEnabled) await scheduleDailyReminder(hour, minute);
  };

  const toggleReminder = async (on: boolean) => {
    if (on) {
      if (!(await ensureNotificationPermission())) {
        Alert.alert(
          'Notificaciones desactivadas',
          'Activa las notificaciones de Repaso en los ajustes del teléfono para recibir el recordatorio.',
        );
        return;
      }
      await scheduleDailyReminder(s.reminderHour, s.reminderMinute);
    } else {
      await cancelDailyReminder();
    }
    await update('reminderEnabled', on);
  };

  const minutesOfDay = s.reminderHour * 60 + s.reminderMinute;

  return (
    <Screen>
      <ThemedText type="caption" themeColor="textSecondary">
        Recordatorio
      </ThemedText>
      <Card>
        <Row label="Recordatorio diario" hint="Un aviso para no romper la racha">
          <Switch
            value={s.reminderEnabled}
            onValueChange={toggleReminder}
            trackColor={{ true: theme.primary }}
            accessibilityLabel="Recordatorio diario"
          />
        </Row>
        {s.reminderEnabled && (
          <Row label="Hora">
            <Stepper
              value={minutesOfDay}
              min={0}
              max={23 * 60 + 45}
              step={15}
              format={(v) => `${pad(Math.floor(v / 60))}:${pad(v % 60)}`}
              onChange={(v) => setReminderTime(Math.floor(v / 60), v % 60)}
            />
          </Row>
        )}
      </Card>

      <ThemedText type="caption" themeColor="textSecondary">
        Estudio
      </ThemedText>
      <Card>
        <Row label="Tarjetas nuevas al día" hint="Cuántas tarjetas nuevas se añaden al repaso">
          <Stepper value={s.newPerDay} min={0} max={200} step={5} onChange={(v) => update('newPerDay', v)} />
        </Row>
        <Row label="Bloque de estudio">
          <Stepper
            value={s.pomodoroWork}
            min={5}
            max={90}
            step={5}
            format={(v) => `${v} min`}
            onChange={(v) => update('pomodoroWork', v)}
          />
        </Row>
        <Row label="Descanso">
          <Stepper
            value={s.pomodoroBreak}
            min={1}
            max={30}
            format={(v) => `${v} min`}
            onChange={(v) => update('pomodoroBreak', v)}
          />
        </Row>
      </Card>

      <ThemedText type="caption" themeColor="textSecondary">
        Acerca de
      </ThemedText>
      <Card>
        <View style={{ flexDirection: 'row', gap: Spacing.two }}>
          <Icon name="shield-lock-outline" color={theme.good} />
          <ThemedText style={{ flex: 1 }}>
            Tus datos se guardan solo en este teléfono. Repaso no tiene cuentas ni envía nada a internet.
          </ThemedText>
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          Versión {Constants.expoConfig?.version ?? '—'}
        </ThemedText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.one },
});
