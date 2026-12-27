import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';

import { AppThemeProvider } from '@/components/theme-provider';
import { SessionProvider, useSession } from '@/features/auth/session-provider';
import { defineBackupTask } from '@/features/backup/background';
import { checkWhatsNew } from '@/features/whats-new/storage';
import { useBrandFonts } from '@/hooks/use-brand-fonts';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { setActiveLanguage } from '@/i18n';
import { loadLanguage } from '@/i18n/storage';
import { AppQueryProvider, useCacheRestoring } from '@/lib/query/provider';
import { applyDirection } from '@/lib/rtl';

SplashScreen.preventAutoHideAsync();
// Android may start the app just for this task, so it is defined as the code loads.
defineBackupTask();
// Before anything is stored, so a fresh install is not taken for an update.
void checkWhatsNew();

function RootStack() {
  const { session, loading } = useSession();
  const restoring = useCacheRestoring();
  const ready = !loading && !restoring;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Keep the splash screen up until the stored session and the saved copy of the data are read,
  // so a signed-in user never sees the sign-in screen flash and screens open with their data.
  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

function ThemedApp() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SessionProvider>
        <AppQueryProvider>
          <RootStack />
        </AppQueryProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const fontsReady = useBrandFonts();
  const [languageReady, setLanguageReady] = useState(false);

  // The saved language (or the phone's) is read once. It sets the text language for this run and
  // stores the matching native direction, which React Native applies from the next start.
  useEffect(() => {
    let active = true;
    loadLanguage().then((language) => {
      if (!active) return;
      setActiveLanguage(language);
      applyDirection(language);
      setLanguageReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // The splash screen stays up (nothing renders) until the language and the fonts are ready;
  // RootStack then keeps it until the session is read.
  if (!fontsReady || !languageReady) return null;

  return (
    <AppThemeProvider>
      <ThemedApp />
    </AppThemeProvider>
  );
}
