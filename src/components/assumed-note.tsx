import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { assumedMatches } from '@/lib/normalize';
import { capitalize } from '@/lib/text';
import { useCatalog } from '@/store/catalog';
import { useSettings } from '@/store/settings';

/** Someone searches for flour or salt: those aren't offered, because they already count as at home. */
export function useAssumed(query: string): string {
  const { loc } = useLang();
  const { ingredients } = useCatalog();
  const assumeStaples = useSettings((s) => s.assumeStaples);
  return assumeStaples ? assumedMatches(query, ingredients).map((i) => capitalize(loc(i.name))).join(', ') : '';
}

export function AssumedNote({ names }: { names: string }) {
  const c = useTheme();
  const { t } = useLang();
  if (!names) return null;
  return (
    <View style={[styles.box, { backgroundColor: c.successSoft }]}>
      <Ionicons name="checkmark-circle" size={20} color={c.success} />
      <T variant="small" color={c.success} style={styles.text}>
        {t('home.assumed', { names })}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: Radius.md, paddingHorizontal: 14, paddingVertical: 12, marginBottom: Spacing.two },
  text: { flex: 1, fontWeight: '600' },
});
