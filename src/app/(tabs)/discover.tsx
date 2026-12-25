import { router } from 'expo-router';
import { memo, useCallback, useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { RecipeCard, TILE_STEP } from '@/components/recipe-card';
import { SearchField } from '@/components/search-field';
import { Button, Chip, EmptyState, ScreenHeader, SectionHeader, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { inGroup, pickRow, RECIPE_CATEGORIES, type Group } from '@/lib/browse';
import { dayNumber } from '@/lib/day';
import { buildRecipeIndex, searchRecipes } from '@/lib/recipe-search';
import { useCatalog } from '@/store/catalog';
import type { Recipe } from '@/types';

/** Dishes in one row; the rest is behind "See all". */
const ROW = 10;
const GROUPS: Group[] = ['domestic', ...RECIPE_CATEGORIES];
const ALL = '__all__';

/** Everything on the browse page is one list, so rows further down are built only when you scroll to them. */
type BrowseItem =
  | { kind: 'day'; key: string; recipe: Recipe }
  | { kind: 'row'; key: string; title: string; recipes: Recipe[]; group?: Group }
  | { kind: 'cuisines'; key: string }
  | { kind: 'recipe'; key: string; recipe: Recipe };

// One shared collator: localeCompare sets up a new one for every pair, which is slow on Android.
const collator = new Intl.Collator('sr');
const sortByTitle = (list: Recipe[], loc: (x: Recipe['title']) => string) => [...list].sort((a, b) => collator.compare(loc(a.title), loc(b.title)));

function openRecipe(id: string) {
  router.push({ pathname: '/recipe/[id]', params: { id } });
}

const tileLayout = (_: unknown, index: number) => ({ length: TILE_STEP, offset: TILE_STEP * index, index });

const TileRow = memo(function TileRow({ title, recipes, group }: { title: string; recipes: Recipe[]; group?: Group }) {
  const c = useTheme();
  const { t } = useLang();
  return (
    <View>
      <SectionHeader
        title={title}
        action={
          group ? (
            <Pressable
              onPress={() => router.push({ pathname: '/browse/[group]', params: { group } })}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel={`${t('discover.seeAll')}: ${title}`}
              style={({ pressed }) => [styles.seeAll, { opacity: pressed ? 0.6 : 1 }]}>
              <T color={c.primary} style={styles.seeAllText}>
                {t('discover.seeAll')}
              </T>
            </Pressable>
          ) : undefined
        }
      />
      <FlatList
        horizontal
        data={recipes}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => <RecipeCard recipe={item} variant="tile" />}
        showsHorizontalScrollIndicator={false}
        initialNumToRender={3}
        windowSize={3}
        getItemLayout={tileLayout}
      />
    </View>
  );
});

export default function DiscoverScreen() {
  const c = useTheme();
  const { t, loc } = useLang();
  const { recipes, ingredientById } = useCatalog();
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState<string>(ALL);

  const q = query.trim();
  const searching = Boolean(q);
  // Built at the first search, not while the page opens.
  const index = useMemo(() => (searching ? buildRecipeIndex(recipes, ingredientById) : []), [searching, recipes, ingredientById]);
  const results = useMemo(
    () => searchRecipes(q, index, (a, b) => collator.compare(loc(a.title), loc(b.title))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, index],
  );

  const sections = useMemo(() => {
    const catalogOnly = recipes.filter((r) => r.source !== 'user');
    const pool = catalogOnly.length ? catalogOnly : recipes;
    const sortedById = [...pool].sort((a, b) => (a.id < b.id ? -1 : 1));
    const dayPick = sortedById.length ? sortedById[(dayNumber() * 7919) % sortedById.length] : null;

    const newest = [...recipes].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)).slice(0, 10);
    // Other dishes every day, and no dish twice on the page while there are enough of them.
    const used = new Set([...newest.map((r) => r.id), ...(dayPick ? [dayPick.id] : [])]);
    const groups = GROUPS.map((group) => {
      const all = recipes.filter(inGroup(group));
      return { group, items: pickRow(all, dayNumber(), ROW, used), more: all.length > ROW };
    }).filter((x) => x.items.length > 0);

    const cuisineCounts = new Map<string, number>();
    for (const r of recipes) cuisineCounts.set(r.cuisine, (cuisineCounts.get(r.cuisine) ?? 0) + 1);
    const cuisines = [...cuisineCounts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    return { dayPick, newest, groups, cuisines };
  }, [recipes]);

  const cuisineList = useMemo(() => {
    const list = cuisine === ALL ? recipes : recipes.filter((r) => r.cuisine === cuisine);
    return sortByTitle(list, loc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipes, cuisine]);

  const browse = useMemo(() => {
    const items: BrowseItem[] = [];
    if (sections.dayPick) items.push({ kind: 'day', key: '#day', recipe: sections.dayPick });
    if (sections.newest.length) items.push({ kind: 'row', key: '#newest', title: t('discover.newest'), recipes: sections.newest });
    for (const { group, items: list, more } of sections.groups) {
      const title = t(group === 'domestic' ? 'discover.domestic' : `category.${group}`);
      items.push({ kind: 'row', key: `#${group}`, title, recipes: list, group: more ? group : undefined });
    }
    items.push({ kind: 'cuisines', key: '#cuisines' });
    for (const recipe of cuisineList) items.push({ kind: 'recipe', key: recipe.id, recipe });
    return items;
  }, [sections, cuisineList, t]);

  const surprise = useCallback(() => {
    if (!recipes.length) return;
    openRecipe(recipes[Math.floor(Math.random() * recipes.length)].id);
  }, [recipes]);

  let body: ReactNode;
  if (q) {
    body = (
        <FlatList
          key="results"
          data={results}
          keyExtractor={(r) => r.id}
          renderItem={({ item }) => <RecipeCard recipe={item} />}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={
            results.length ? <T variant="caption" style={{ marginBottom: Spacing.two }}>{t('discover.resultsCount', { count: results.length })}</T> : undefined
          }
          ListEmptyComponent={
            <EmptyState icon="search-outline" title={t('discover.noResults', { query: q })} text={t('discover.noResultsText')} />
          }
        />
    );
  } else if (!recipes.length) {
    body = <EmptyState icon="restaurant-outline" title={t('discover.empty')} />;
  } else {
    body = (
      <FlatList
        key="browse"
        data={browse}
        keyExtractor={(x) => x.key}
        renderItem={({ item }) => {
          switch (item.kind) {
            case 'day':
              return (
                <View style={styles.day}>
                  <SectionHeader title={t('discover.dishOfTheDay')} />
                  <RecipeCard recipe={item.recipe} variant="hero" />
                </View>
              );
            case 'row':
              return <TileRow title={item.title} recipes={item.recipes} group={item.group} />;
            case 'cuisines':
              return <Cuisines keys={sections.cuisines} value={cuisine} onChange={setCuisine} />;
            case 'recipe':
              return <RecipeCard recipe={item.recipe} />;
          }
        }}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={3}
        maxToRenderPerBatch={4}
        windowSize={5}
      />
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <ScreenHeader
        title={t('tabs.discover')}
        action={<Button title={t('discover.surpriseMe')} icon="shuffle" variant="secondary" onPress={surprise} style={styles.surprise} />}
      />
      <View style={styles.pad}>
        <SearchField value={query} onChangeText={setQuery} placeholder={t('discover.searchPlaceholder')} />
      </View>
      {body}
    </View>
  );
}

function Cuisines({ keys, value, onChange }: { keys: string[]; value: string; onChange: (k: string) => void }) {
  const { t } = useLang();
  const label = (k: string) => t(`cuisine.${k}`, { defaultValue: k.charAt(0).toUpperCase() + k.slice(1) });
  return (
    <View style={styles.cuisines}>
      <SectionHeader title={t('discover.byCuisine')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={t('discover.allCuisines')} selected={value === ALL} onPress={() => onChange(ALL)} />
        {keys.map((k) => (
          <Chip key={k} label={label(k)} selected={value === k} onPress={() => onChange(k)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  surprise: { minHeight: 40, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 14 },
  listContent: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.six },
  // The card's own bottom margin would double the space before the next heading.
  day: { marginBottom: -Spacing.three },
  seeAll: { minHeight: 32, justifyContent: 'center' },
  seeAllText: { fontSize: 15, fontWeight: '700' },
  chips: { gap: Spacing.two, paddingRight: Spacing.three },
  cuisines: { paddingBottom: Spacing.three },
});
