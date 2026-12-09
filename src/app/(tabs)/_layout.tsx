import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { IconButton } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useShopping } from '@/store/shopping';

export default function TabsLayout() {
  const c = useTheme();
  const { t } = useTranslation();
  const toBuy = useShopping((s) => s.items.filter((i) => !i.checked).length);

  const settingsButton = () => (
    <IconButton icon="settings-outline" label={t('actions.settings')} onPress={() => router.push('/settings')} />
  );

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarStyle: { backgroundColor: c.background, borderTopColor: c.border },
        headerStyle: { backgroundColor: c.background },
        headerShadowVisible: false,
        headerTintColor: c.text,
        headerTitleStyle: { fontWeight: '800' },
        headerRight: settingsButton,
        headerRightContainerStyle: { paddingRight: 12 },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.pantry'),
          headerTitle: t('appName'),
          tabBarIcon: ({ color, size }) => <Ionicons name="basket-outline" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="discover"
        options={{
          title: t('tabs.discover'),
          tabBarIcon: ({ color, size }) => <Ionicons name="compass-outline" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="favorites"
        options={{
          title: t('tabs.favorites'),
          tabBarIcon: ({ color, size }) => <Ionicons name="heart-outline" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="shopping"
        options={{
          title: t('tabs.shopping'),
          tabBarBadge: toBuy > 0 ? toBuy : undefined,
          tabBarBadgeStyle: { backgroundColor: c.primaryStrong, color: c.primaryText },
          tabBarIcon: ({ color, size }) => <Ionicons name="cart-outline" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
