import { usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useHome } from '@/store/home';

/** How high small floating things (running timer, short messages) stand, so they never cover the buttons at the bottom. */
export function useFloatBottom(): number {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const picking = useHome((s) => s.picking);
  // These two have a button above the tab bar.
  const raised = path === '/shopping' || (path === '/' && picking);
  return insets.bottom + (raised ? 150 : 96);
}
