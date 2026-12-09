import '@/i18n';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Colors } from '@/constants/theme';
import { useCatalogStore } from '@/store/catalog';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  const { t } = useTranslation();
  const c = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;

  useEffect(() => {
    SplashScreen.hideAsync();
    // Pull new recipes in the background; the app works from the local copy meanwhile.
    useCatalogStore.getState().sync();
  }, []);

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, primary: c.primary, background: c.background, card: c.background, text: c.text, border: c.border },
      }}>
      <Stack
        screenOptions={{
          headerTintColor: c.text,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          headerTitleStyle: { fontWeight: '800' },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="results" options={{ title: t('results.title') }} />
        <Stack.Screen name="recipe/[id]" options={{ title: '' }} />
        <Stack.Screen name="my-recipe/edit" options={{ presentation: 'modal', title: t('myRecipe.title') }} />
        <Stack.Screen name="settings" options={{ title: t('actions.settings') }} />
      </Stack>
    </ThemeProvider>
  );
}
