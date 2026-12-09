import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilterSheet } from '@/components/filter-sheet';
import { RecipeCard } from '@/components/recipe-card';
import { Button, EmptyState, IconButton, SectionHeader, T } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { applyFilters, countActiveFilters, matchRecipes, type MatchResult } from '@/lib/matching';
import { useCatalog } from '@/store/catalog';
import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';

export default function ResultsScreen() {
  const c = useTheme();
  const { t } = useLang();
  const insets = useSafeAreaInsets();
  const { recipes, staples, substitutions } = useCatalog();
  const pantry = usePantry((s) => s.ids);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  const showMissing = useSettings((s) => s.showMissing);
  const filters = useSettings((s) => s.filters);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const results = useMemo(
    () =>
      matchRecipes(applyFilters(recipes, filters), {
        pantry,
        staples,
        substitutions,
        assumeStaples,
        maxMissing: showMissing ? 2 : 0,
      }),
    [recipes, filters, pantry, staples, substitutions, assumeStaples, showMissing],
  );

  const sections = useMemo(() => {
    const now = results.filter((r) => r.canMakeNow);
    const almost = results.filter((r) => !r.canMakeNow);
    return [
      { key: 'now', title: t('results.canMakeNow', { count: now.length }), data: now },
      { key: 'missing', title: t('results.missing', { count: almost.length }), data: almost },
    ].filter((s) => s.data.length > 0);
  }, [results, t]);

  const activeCount = countActiveFilters(filters);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View>
              <IconButton
                icon="options-outline"
                label={
                  activeCount
                    ? `${t('results.openFilters')}. ${t('results.activeFilters', { count: activeCount })}`
                    : t('results.openFilters')
                }
                onPress={() => setFiltersOpen(true)}
              />
              {activeCount > 0 ? (
                <View style={[styles.badge, { backgroundColor: c.primaryStrong }]} pointerEvents="none">
                  <T variant="caption" color={c.primaryText} style={styles.badgeText}>
                    {activeCount}
                  </T>
                </View>
              ) : null}
            </View>
          ),
        }}
      />

      <SectionList<MatchResult, { key: string; title: string; data: MatchResult[] }>
        sections={sections}
        keyExtractor={(m) => m.recipe.id}
        renderItem={({ item }) => <RecipeCard recipe={item.recipe} match={item} />}
        renderSectionHeader={({ section }) => <SectionHeader title={section.title} />}
        stickySectionHeadersEnabled={false}
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}
        initialNumToRender={8}
        ListEmptyComponent={
          <EmptyState
            icon="restaurant-outline"
            title={t('results.emptyTitle')}
            text={t('results.emptyText')}
            action={
              <View style={styles.emptyActions}>
                <Button title={t('results.addIngredients')} icon="basket-outline" onPress={() => router.back()} />
                {!showMissing ? (
                  <Button
                    title={t('results.enableMissing')}
                    variant="secondary"
                    onPress={() => useSettings.getState().setShowMissing(true)}
                  />
                ) : null}
                {activeCount > 0 ? (
                  <Button
                    title={t('results.resetFilters')}
                    variant="ghost"
                    onPress={() => useSettings.getState().resetFilters()}
                  />
                ) : null}
              </View>
            }
          />
        }
      />

      <FilterSheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, lineHeight: 12, fontWeight: '800' },
  emptyActions: { gap: Spacing.two, marginTop: Spacing.two, alignSelf: 'stretch' },
});
