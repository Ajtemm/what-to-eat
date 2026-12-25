import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilterSheet } from '@/components/filter-sheet';
import { FridgeStrip } from '@/components/fridge-strip';
import { HERO_OVERLAP, heroHeight, HeroStatusBar, HomeHero } from '@/components/home-hero';
import { RecipeCard } from '@/components/recipe-card';
import { Button, Chip, EmptyState, IconButton, PressableScale, ScreenHeader, Segmented, T } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { dayNumber, mealAt } from '@/lib/day';
import { applyFilters, countActiveFilters, matchRecipes } from '@/lib/matching';
import { suggest } from '@/lib/suggestions';
import { useCatalog } from '@/store/catalog';
import { useHome } from '@/store/home';
import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';

type Tab = 'now' | 'almost';

const SUGGESTIONS = 5;
/** Choices for how many ingredients may be missing; null = any number. */
const MAY_LACK = [1, 2, 3, 5, null];
const COLUMN_GAP = 14;

/** Home for someone who already told us what they have: food first, then the fridge, then every dish. */
export function DishesView() {
  const c = useTheme();
  const { t } = useLang();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { recipes, staples, substitutions } = useCatalog();
  const pantry = usePantry((s) => s.ids);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  const filters = useSettings((s) => s.filters);
  const maxMissing = useSettings((s) => s.maxMissing);
  const setMaxMissing = useSettings((s) => s.setMaxMissing);
  const setPicking = useHome((s) => s.setPicking);
  const [chosen, setChosen] = useState<Tab | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Once the photo has scrolled away, the clock needs a plain background.
  const [pastPhoto, setPastPhoto] = useState(false);
  const meal = mealAt();

  // Best first: the fewer ingredients are missing, the higher a dish stands.
  const { now, lacking } = useMemo(() => {
    const all = matchRecipes(applyFilters(recipes, filters), { pantry, staples, substitutions, assumeStaples, maxMissing: Infinity });
    return { now: all.filter((m) => m.canMakeNow), lacking: all.filter((m) => !m.canMakeNow) };
  }, [recipes, filters, pantry, staples, substitutions, assumeStaples]);

  const almost = useMemo(() => (maxMissing === null ? lacking : lacking.filter((m) => m.toBuy.length <= maxMissing)), [lacking, maxMissing]);

  const dishes = useMemo(() => suggest(now, lacking, meal, dayNumber(), SUGGESTIONS), [now, lacking, meal]);

  const tab: Tab = chosen ?? (now.length === 0 && lacking.length > 0 ? 'almost' : 'now');
  const data = tab === 'now' ? now : almost;
  const active = countActiveFilters(filters);
  const column = (Math.min(width, MaxContentWidth) - 2 * Spacing.three - COLUMN_GAP) / 2;
  const photoEnd = heroHeight(height) - HERO_OVERLAP - insets.top;

  /** Filters are the likely reason for an empty list, so then the way out is to reset them. */
  const filteredOut = active > 0 && !(tab === 'almost' && lacking.length);
  const count = (n: number) => (n ? ` ${n}` : '');

  return (
    <View style={styles.flex}>
      <FlatList
        data={data}
        numColumns={2}
        keyExtractor={(m) => m.recipe.id}
        renderItem={({ item }) => (
          <View style={{ width: column }}>
            <RecipeCard recipe={item.recipe} match={item} variant="grid" />
          </View>
        )}
        columnWrapperStyle={styles.columns}
        contentContainerStyle={styles.content}
        initialNumToRender={4}
        maxToRenderPerBatch={6}
        windowSize={5}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > photoEnd;
          if (past !== pastPhoto) setPastPhoto(past);
        }}
        ListHeaderComponent={
          <View>
            {dishes.length ? (
              <HomeHero title={t(`home.question.${meal}`)} dishes={dishes} height={heroHeight(height)} showStatus />
            ) : (
              <ScreenHeader
                title={t('home.dishesTitle')}
                action={<IconButton icon="settings-outline" size={24} label={t('actions.settings')} onPress={() => router.push('/settings')} />}
              />
            )}
            <View style={[styles.sheet, dishes.length ? [styles.sheetOver, { backgroundColor: c.background }] : null]}>
              <FridgeStrip ids={pantry} onPress={() => setPicking(true)} />
              <View style={styles.tabs}>
                <Segmented<Tab>
                  role="tablist"
                  value={tab}
                  onChange={setChosen}
                  options={[
                    { key: 'now', label: t('home.now') + count(now.length) },
                    { key: 'almost', label: t('home.almost') + count(almost.length) },
                  ]}
                  style={styles.flex}
                />
                <View>
                  <PressableScale
                    onPress={() => setFiltersOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel={active ? `${t('home.filters')}. ${t('home.activeFilters', { count: active })}` : t('home.filters')}
                    style={[styles.filter, { backgroundColor: c.backgroundElement }]}>
                    <Ionicons name="options-outline" size={22} color={c.text} />
                  </PressableScale>
                  {active ? (
                    <View pointerEvents="none" style={[styles.badge, { backgroundColor: c.success }]}>
                      <Text style={[styles.badgeText, { color: c.successText }]}>{active}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              {tab === 'almost' && lacking.length ? (
                <View style={styles.mayLack}>
                  <T variant="small" style={styles.mayLackText}>
                    {t('home.mayLack')}
                  </T>
                  {MAY_LACK.map((n) => (
                    <Chip
                      key={n ?? 'any'}
                      label={n === null ? t('home.mayLackAny') : String(n)}
                      accessibilityLabel={n === null ? t('home.mayLackAnyLabel') : t('home.mayLackUpTo', { n })}
                      selected={n === maxMissing}
                      onPress={() => setMaxMissing(n)}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="restaurant-outline"
            title={filteredOut ? t('home.noneFiltered') : tab === 'now' ? t('home.noneNow') : lacking.length ? t('home.noneAlmost') : t('home.noneOther')}
            text={filteredOut ? t('home.noneFilteredText') : tab === 'now' ? t('home.noneNowText') : t('home.noneAlmostText')}
            action={
              <View style={styles.emptyActions}>
                {filteredOut ? (
                  <Button title={t('home.resetFilters')} onPress={() => useSettings.getState().resetFilters()} />
                ) : (
                  <Button title={t('home.addIngredients')} onPress={() => setPicking(true)} />
                )}
                {tab === 'almost' && lacking.length ? (
                  <Button title={t('home.showAny')} variant="secondary" onPress={() => setMaxMissing(null)} />
                ) : tab === 'now' && lacking.length ? (
                  <Button title={t('home.seeAlmost')} variant="secondary" onPress={() => setChosen('almost')} />
                ) : null}
              </View>
            }
          />
        }
      />
      {dishes.length ? <HeroStatusBar past={pastPhoto} /> : null}
      <FilterSheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: Spacing.four },
  sheet: { gap: Spacing.three, paddingHorizontal: Spacing.three, paddingBottom: 20, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  sheetOver: { marginTop: -HERO_OVERLAP, paddingTop: Spacing.three, borderTopLeftRadius: HERO_OVERLAP, borderTopRightRadius: HERO_OVERLAP },
  columns: { gap: COLUMN_GAP, paddingHorizontal: Spacing.three, marginBottom: Spacing.four, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  tabs: { flexDirection: 'row', gap: Spacing.two },
  mayLack: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  mayLackText: { marginRight: 4 },
  filter: { width: 48, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 12, fontWeight: '800' },
  emptyActions: { gap: Spacing.two, marginTop: Spacing.three, alignSelf: 'stretch' },
});
