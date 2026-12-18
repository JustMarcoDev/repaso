import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { migrateDbIfNeeded } from '@/db/migrations';
import '@/lib/notifications';

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = Colors[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.primary, background: c.background, card: c.background, text: c.text, border: c.border },
  };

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
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="subject/[id]" options={{ title: '' }} />
          <Stack.Screen name="subject/edit" options={{ presentation: 'modal', title: 'Asignatura' }} />
          <Stack.Screen name="note/edit" options={{ title: 'Apunte' }} />
          <Stack.Screen name="card/edit" options={{ presentation: 'modal', title: 'Tarjeta' }} />
          <Stack.Screen name="review" options={{ title: 'Repaso', gestureEnabled: false }} />
          <Stack.Screen name="settings" options={{ title: 'Ajustes' }} />
        </Stack>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
