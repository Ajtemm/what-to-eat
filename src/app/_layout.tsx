import '@/i18n';

import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Appearance, Platform, View } from 'react-native';

import { SnackbarHost } from '@/components/snackbar-host';
import { TimerHost } from '@/components/timer-host';
import { Fonts } from '@/constants/theme';
import { useHydrated } from '@/hooks/use-hydrated';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useCatalogStore } from '@/store/catalog';
import { useSettings } from '@/store/settings';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { t } = useTranslation();
  const dark = useIsDark();
  const c = useTheme();
  const mode = useSettings((s) => s.theme);
  const hydrated = useHydrated();
  const [fontsLoaded, fontError] = useFonts({ BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold });
  const ready = hydrated && (fontsLoaded || Boolean(fontError));

  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync();
    // Pull new recipes in the background; the app works from the local copy meanwhile.
    useCatalogStore.getState().sync();
  }, [ready]);

  // Native pieces (dialogs, keyboard, system bars) follow the theme chosen in the app too.
  useEffect(() => {
    if (ready && Platform.OS !== 'web') Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
  }, [ready, mode]);

  if (!ready) return null;

  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, primary: c.primary, background: c.background, card: c.background, text: c.text, border: c.border },
      }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <Stack
          screenOptions={{
            headerTintColor: c.text,
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            headerTitleStyle: { fontFamily: Fonts.displayMedium },
            contentStyle: { backgroundColor: c.background },
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="recipe/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="ingredients" options={{ title: t('home.allTitle'), animation: 'slide_from_right' }} />
          <Stack.Screen name="browse/[group]" options={{ title: '' }} />
          <Stack.Screen name="cook/[id]" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
          <Stack.Screen name="my-recipe/edit" options={{ presentation: 'modal', title: t('myRecipe.title') }} />
          <Stack.Screen name="settings" options={{ title: t('actions.settings') }} />
        </Stack>
        <TimerHost />
        <SnackbarHost />
      </View>
    </ThemeProvider>
  );
}
