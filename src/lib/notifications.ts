import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Solo notificaciones locales (sin servidor). Funcionan en Expo Go y en la build final.
 * El aviso de fin de Pomodoro es "no exacto": Android puede retrasarlo un poco en
 * segundo plano. Así no hace falta pedir permisos de alarma exacta.
 */

const REMINDER_ID = 'daily-reminder';
const POMODORO_ID = 'pomodoro-end';
const CHANNEL_REMINDERS = 'recordatorios';
const CHANNEL_POMODORO = 'pomodoro';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * En Expo Go, crear canales falla siempre (error de Expo Go en Android), así que ni se
 * intenta: los avisos usan el canal por defecto. En la app instalada sí se crean.
 */
const IN_EXPO_GO = isRunningInExpoGo();

/** Canales de Android que se han podido crear. */
const readyChannels = new Set<string>();

/**
 * Crea un canal de Android. Si falla (en Expo Go ocurre en algunas versiones de Android),
 * no se rompe nada: el aviso se envía por el canal por defecto.
 */
async function ensureChannel(id: string, options: Notifications.NotificationChannelInput) {
  if (Platform.OS !== 'android' || IN_EXPO_GO || readyChannels.has(id)) return;
  try {
    await Notifications.setNotificationChannelAsync(id, options);
    readyChannels.add(id);
  } catch (e) {
    console.warn(`No se pudo crear el canal de notificaciones "${id}"; se usará el canal por defecto.`, e);
  }
}

async function ensureChannels() {
  await ensureChannel(CHANNEL_REMINDERS, {
    name: 'Recordatorio diario',
    importance: AndroidImportance.DEFAULT,
  });
  await ensureChannel(CHANNEL_POMODORO, {
    name: 'Pomodoro',
    importance: AndroidImportance.HIGH,
  });
}

/** El canal propio si existe; si no, ninguno (Android usa el canal por defecto). */
const channel = (id: string) => (readyChannels.has(id) ? { channelId: id } : {});

/** Pide permiso (los canales deben existir antes en Android 13+). Devuelve si está concedido. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await ensureChannels();
    const current = await Notifications.getPermissionsAsync();
    if (current.status === 'granted') return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.status === 'granted';
  } catch (e) {
    console.warn('No se pudo comprobar el permiso de notificaciones.', e);
    return false;
  }
}

export async function scheduleDailyReminder(hour: number, minute: number) {
  await cancelDailyReminder();
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: 'Es hora de repasar',
      body: 'Tus tarjetas te esperan. ¡Mantén viva tu racha!',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      ...channel(CHANNEL_REMINDERS),
    },
  });
}

export async function cancelDailyReminder() {
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
}

export async function schedulePomodoroEnd(at: number, phase: 'work' | 'break') {
  await cancelPomodoroEnd();
  if (at <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: POMODORO_ID,
    content:
      phase === 'work'
        ? { title: '¡Bloque de estudio completado! 🎉', body: 'Tómate un descanso.' }
        : { title: 'Fin del descanso ⏰', body: '¿Empezamos otro bloque?' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: at,
      ...channel(CHANNEL_POMODORO),
    },
  });
}

export async function cancelPomodoroEnd() {
  await Notifications.cancelScheduledNotificationAsync(POMODORO_ID).catch(() => {});
}

/**
 * Aviso inmediato al detener el modo tiempo. Devuelve false si no se pudo mostrar
 * (sin permiso o fallo de Expo Go), para que la pantalla lo enseñe de otra forma.
 */
export async function notifyStudied(title: string, body: string): Promise<boolean> {
  try {
    if (!(await ensureNotificationPermission())) return false;
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: readyChannels.has(CHANNEL_POMODORO) ? { channelId: CHANNEL_POMODORO } : null,
    });
    return true;
  } catch (e) {
    console.warn('No se pudo mostrar el aviso de tiempo estudiado.', e);
    return false;
  }
}
