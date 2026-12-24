import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useCallback, useMemo, useState, type ReactNode } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { RecipeCard, TILE_STEP } from '@/components/recipe-card';
import { Button, Chip, EmptyState, IconButton, ScreenHeader, SectionHeader, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { dayNumber } from '@/lib/day';
import { normalizeText } from '@/lib/normalize';
import { useCatalog } from '@/store/catalog';
import type { Recipe, RecipeCategory } from '@/types';

const CATEGORY_ORDER: RecipeCategory[] = ['main', 'soup', 'salad', 'breakfast', 'side', 'snack', 'bread', 'dessert', 'drink'];
const ALL = '__all__';

/** Everything on the browse page is one list, so rows further down are built only when you scroll to them. */
type BrowseItem =
  | { kind: 'day'; key: string; recipe: Recipe }
  | { kind: 'row'; key: string; title: string; recipes: Recipe[] }
  | { kind: 'cuisines'; key: string }
  | { kind: 'recipe'; key: string; recipe: Recipe };

// One shared collator: localeCompare sets up a new one for every pair, which is slow on Android.
const collator = new Intl.Collator('sr');
const sortByTitle = (list: Recipe[], loc: (x: Recipe['title']) => string) => [...list].sort((a, b) => collator.compare(loc(a.title), loc(b.title)));

function openRecipe(id: string) {
  router.push({ pathname: '/recipe/[id]', params: { id } });
}

const tileLayout = (_: unknown, index: number) => ({ length: TILE_STEP, offset: TILE_STEP * index, index });

const TileRow = memo(function TileRow({ title, recipes }: { title: string; recipes: Recipe[] }) {
  if (!recipes.length) return null;
  return (
    <View>
      <SectionHeader title={title} />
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
  const { recipes } = useCatalog();
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState<string>(ALL);

  // Search index over both languages.
  const index = useMemo(
    () => recipes.map((r) => ({ r, key: `${normalizeText(r.title.sr)} | ${normalizeText(r.title.en)}` })),
    [recipes],
  );

  const q = normalizeText(query);
  const results = useMemo(() => {
    if (!q) return [];
    const hits: { r: Recipe; rank: number }[] = [];
    for (const { r, key } of index) {
      const pos = key.indexOf(q);
      if (pos < 0) continue;
      const wordStart = pos === 0 || key[pos - 1] === ' ';
      hits.push({ r, rank: pos === 0 ? 0 : wordStart ? 1 : 2 });
    }
    hits.sort((a, b) => a.rank - b.rank || collator.compare(loc(a.r.title), loc(b.r.title)));
    return hits.map((h) => h.r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, index]);

  const sections = useMemo(() => {
    const catalogOnly = recipes.filter((r) => r.source !== 'user');
    const pool = catalogOnly.length ? catalogOnly : recipes;
    const sortedById = [...pool].sort((a, b) => (a.id < b.id ? -1 : 1));
    const dayPick = sortedById.length ? sortedById[(dayNumber() * 7919) % sortedById.length] : null;

    const newest = [...recipes].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)).slice(0, 10);
    const domestic = recipes.filter((r) => r.source === 'domace');
    const byCategory = CATEGORY_ORDER.map((cat) => ({
      cat,
      items: recipes.filter((r) => r.category === cat),
    })).filter((x) => x.items.length > 0);

    const cuisineCounts = new Map<string, number>();
    for (const r of recipes) cuisineCounts.set(r.cuisine, (cuisineCounts.get(r.cuisine) ?? 0) + 1);
    const cuisines = [...cuisineCounts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    return { dayPick, newest, domestic, byCategory, cuisines };
  }, [recipes]);

  const cuisineList = useMemo(() => {
    const list = cuisine === ALL ? recipes : recipes.filter((r) => r.cuisine === cuisine);
    return sortByTitle(list, loc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipes, cuisine]);

  const browse = useMemo(() => {
    const items: BrowseItem[] = [];
    const row = (key: string, title: string, list: Recipe[]) => list.length && items.push({ kind: 'row', key, title, recipes: list });
    if (sections.dayPick) items.push({ kind: 'day', key: '#day', recipe: sections.dayPick });
    row('#newest', t('discover.newest'), sections.newest);
    row('#domestic', t('discover.domestic'), sections.domestic);
    for (const { cat, items: list } of sections.byCategory) row(`#${cat}`, t(`category.${cat}`), list);
    items.push({ kind: 'cuisines', key: '#cuisines' });
    for (const recipe of cuisineList) items.push({ kind: 'recipe', key: recipe.id, recipe });
    return items;
  }, [sections, cuisineList, t]);

  const surprise = useCallback(() => {
    if (!recipes.length) return;
    openRecipe(recipes[Math.floor(Math.random() * recipes.length)].id);
  }, [recipes]);

  const searchBar = (
    <View style={[styles.search, { backgroundColor: c.backgroundElement }]}>
      <Ionicons name="search" size={18} color={c.textSecondary} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('discover.searchPlaceholder')}
        placeholderTextColor={c.textSecondary}
        style={[styles.searchInput, { color: c.text }]}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel={t('discover.searchPlaceholder')}
      />
      {query ? (
        <IconButton icon="close-circle" size={18} color={c.textSecondary} label={t('discover.clearSearch')} onPress={() => setQuery('')} />
      ) : null}
    </View>
  );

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
            <EmptyState icon="search-outline" title={t('discover.noResults', { query: query.trim() })} text={t('discover.noResultsText')} />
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
                <View>
                  <SectionHeader title={t('discover.dishOfTheDay')} />
                  <RecipeCard recipe={item.recipe} variant="hero" />
                </View>
              );
            case 'row':
              return <TileRow title={item.title} recipes={item.recipes} />;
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
      <View style={styles.pad}>{searchBar}</View>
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
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    minHeight: 52,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 10 },
  chips: { gap: Spacing.two, paddingRight: Spacing.three },
  cuisines: { paddingBottom: Spacing.three },
});
