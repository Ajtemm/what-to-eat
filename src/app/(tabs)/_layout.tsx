import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useShopping } from '@/store/shopping';

/** Outline icon, filled when the tab is open. */
const icon = (name: string) =>
  function TabIcon({ color, size, focused }: { color: unknown; size: number; focused: boolean }) {
    return <Ionicons name={(focused ? name : `${name}-outline`) as IconName} color={color as string} size={size} />;
  };
const homeIcon = icon('home');
const discoverIcon = icon('compass');
const savedIcon = icon('heart');
const shoppingIcon = icon('cart');

export default function TabsLayout() {
  const c = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const toBuy = useShopping((s) => s.items.filter((i) => !i.checked).length);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarStyle: { backgroundColor: c.background, borderTopColor: c.border, height: 62 + insets.bottom, paddingTop: 5 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        sceneStyle: { backgroundColor: c.background },
      }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: homeIcon }} />
      <Tabs.Screen name="discover" options={{ title: t('tabs.discover'), tabBarIcon: discoverIcon }} />
      <Tabs.Screen name="favorites" options={{ title: t('tabs.favorites'), tabBarIcon: savedIcon }} />
      <Tabs.Screen
        name="shopping"
        options={{
          title: t('tabs.shopping'),
          tabBarBadge: toBuy > 0 ? toBuy : undefined,
          tabBarBadgeStyle: { backgroundColor: c.primary, color: c.primaryText },
          tabBarIcon: shoppingIcon,
        }}
      />
    </Tabs>
  );
}
