import { useDeferredValue, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useLang } from '@/i18n';
import { applyFilters, matchRecipes } from '@/lib/matching';
import { useCatalog } from '@/store/catalog';
import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';

/** Button under the ingredients: how many dishes the ticked ones already give, and the way to them. */
export function ShowDishesButton({ onPress }: { onPress: () => void }) {
  const { t } = useLang();
  const { recipes, staples, substitutions } = useCatalog();
  const pantry = usePantry((s) => s.ids);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  const filters = useSettings((s) => s.filters);
  // Counting may lag a moment behind; ticking must not.
  const settled = useDeferredValue(pantry);
  const count = useMemo(
    () =>
      settled.length
        ? matchRecipes(applyFilters(recipes, filters), { pantry: settled, staples, substitutions, assumeStaples, maxMissing: 0 }).length
        : 0,
    [settled, recipes, filters, staples, substitutions, assumeStaples],
  );
  return (
    <View style={styles.footer}>
      <Button
        title={count ? t('home.showDishesCount', { count }) : t('home.showDishes')}
        disabled={pantry.length === 0}
        onPress={onPress}
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.three },
  button: { minHeight: 56, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});
