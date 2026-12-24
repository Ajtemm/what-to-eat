import { useColorScheme } from 'react-native';

import { Colors, type ThemeColors } from '@/constants/theme';
import { useSettings } from '@/store/settings';

/** The theme chosen in Settings, or the phone's own when set to "system". */
export function useIsDark(): boolean {
  const system = useColorScheme();
  const mode = useSettings((s) => s.theme);
  return mode === 'system' ? system === 'dark' : mode === 'dark';
}

export function useTheme(): ThemeColors {
  return Colors[useIsDark() ? 'dark' : 'light'];
}
