import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { LogBox, useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { migrateDbIfNeeded } from '@/db/migrations';
import '@/lib/notifications';

// Avisos de Expo Go sobre notificaciones push: la app solo usa notificaciones locales,
// que sí funcionan en Expo Go, así que no afectan a nada.
LogBox.ignoreLogs(['[expo-notifications]', '`expo-notifications` functionality is not fully supported in Expo Go']);

export default function RootLayout() {
  // La app va en vertical; solo el reloj a pantalla completa permite girar.
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = Colors[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.primary, background: c.background, card: c.background, text: c.text, border: c.border },
  };
  // Formularios: suben desde abajo, como una hoja. Pantallas de detalle: entran desde la derecha.
  const sheet = { presentation: 'modal', animation: 'slide_from_bottom' } as const;

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SQLiteProvider databaseName="repaso.db" onInit={migrateDbIfNeeded}>
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerTintColor: c.primary,
            headerTitleStyle: { color: c.text },
            headerStyle: { backgroundColor: c.background },
            contentStyle: { backgroundColor: c.background },
            headerBackButtonDisplayMode: 'minimal',
            animation: 'slide_from_right',
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="subject/[id]" options={{ title: '' }} />
          <Stack.Screen name="subject/edit" options={{ ...sheet, title: 'Asignatura' }} />
          <Stack.Screen name="topic/[id]" options={{ title: '' }} />
          <Stack.Screen name="topic/edit" options={{ ...sheet, title: 'Tema' }} />
          <Stack.Screen name="note/edit" options={{ title: 'Apunte' }} />
          <Stack.Screen name="card/edit" options={{ ...sheet, title: 'Tarjeta' }} />
          <Stack.Screen name="review" options={{ title: 'Repaso', gestureEnabled: false, animation: 'fade_from_bottom' }} />
          <Stack.Screen name="settings" options={{ title: 'Ajustes' }} />
          <Stack.Screen
            name="clock"
            options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }}
          />
          <Stack.Screen name="profile/edit" options={{ ...sheet, title: 'Editar perfil' }} />
        </Stack>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
