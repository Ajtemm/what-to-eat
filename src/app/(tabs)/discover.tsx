import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useCallback, useMemo, useState, type ReactNode } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { RecipeCard } from '@/components/recipe-card';
import { RecipeImage } from '@/components/recipe-image';
import { Button, Chip, EmptyState, IconButton, PressableScale, SectionHeader, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { normalizeText } from '@/lib/normalize';
import { useCatalog } from '@/store/catalog';
import type { Recipe, RecipeCategory } from '@/types';

const CATEGORY_ORDER: RecipeCategory[] = ['main', 'soup', 'salad', 'breakfast', 'side', 'snack', 'bread', 'dessert', 'drink'];
const ALL = '__all__';

function openRecipe(id: string) {
  router.push({ pathname: '/recipe/[id]', params: { id } });
}

/** Stable small hash of a string (for the deterministic "dish of the day"). */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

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
    hits.sort((a, b) => a.rank - b.rank || loc(a.r.title).localeCompare(loc(b.r.title)));
    return hits.map((h) => h.r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, index]);

  const sections = useMemo(() => {
    const catalogOnly = recipes.filter((r) => r.source !== 'user');
    const pool = catalogOnly.length ? catalogOnly : recipes;
    const sortedById = [...pool].sort((a, b) => (a.id < b.id ? -1 : 1));
    const dayPick = sortedById.length ? sortedById[hash(todayKey()) % sortedById.length] : null;

    const newest = [...recipes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);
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
    return [...list].sort((a, b) => loc(a.title).localeCompare(loc(b.title)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipes, cuisine]);

  const surprise = useCallback(() => {
    if (!recipes.length) return;
    openRecipe(recipes[Math.floor(Math.random() * recipes.length)].id);
  }, [recipes]);

  const cuisineLabel = (k: string) => t(`cuisine.${k}`, { defaultValue: k.charAt(0).toUpperCase() + k.slice(1) });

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
        data={cuisineList}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => <RecipeCard recipe={item} />}
        ListHeaderComponent={
          <BrowseHeaderView
            sections={sections}
            cuisine={cuisine}
            setCuisine={setCuisine}
            surprise={surprise}
            cuisineLabel={cuisineLabel}
          />
        }
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={6}
        windowSize={7}
      />
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <View style={styles.pad}>{searchBar}</View>
      {body}
    </View>
  );
}

function BrowseHeaderView({
  sections,
  cuisine,
  setCuisine,
  surprise,
  cuisineLabel,
}: {
  sections: {
    dayPick: Recipe | null;
    newest: Recipe[];
    domestic: Recipe[];
    byCategory: { cat: RecipeCategory; items: Recipe[] }[];
    cuisines: string[];
  };
  cuisine: string;
  setCuisine: (c: string) => void;
  surprise: () => void;
  cuisineLabel: (k: string) => string;
}) {
  const c = useTheme();
  const { t, loc } = useLang();
  const { dayPick } = sections;
  return (
    <View>
      {dayPick ? (
        <>
          <SectionHeader title={t('discover.dishOfTheDay')} />
          <PressableScale
            onPress={() => openRecipe(dayPick.id)}
            accessibilityRole="button"
            accessibilityLabel={`${t('discover.dishOfTheDay')}: ${loc(dayPick.title)}`}
            style={[styles.hero, { backgroundColor: c.card, borderColor: c.border }]}>
            <RecipeImage uri={dayPick.imageUrl} category={dayPick.category} />
            {/* Title on a dark scrim over the photo: reads as a featured dish, not one more card. */}
            <View style={styles.heroScrim}>
              <T variant="subtitle" color="#FFFFFF" numberOfLines={2}>
                {loc(dayPick.title)}
              </T>
              <View style={styles.meta}>
                <Ionicons name="time-outline" size={14} color="rgba(255,255,255,0.85)" />
                <T variant="small" color="rgba(255,255,255,0.85)">
                  {t('minutes', { count: dayPick.timeMin })} · {t(`difficulty.${dayPick.difficulty}`)} · {cuisineLabel(dayPick.cuisine)}
                </T>
              </View>
            </View>
          </PressableScale>
        </>
      ) : null}

      <Button title={t('discover.surpriseMe')} icon="shuffle" variant="secondary" onPress={surprise} style={{ marginTop: Spacing.three }} />

      <TileRow title={t('discover.newest')} recipes={sections.newest} />
      <TileRow title={t('discover.domestic')} recipes={sections.domestic} />
      {sections.byCategory.map(({ cat, items }) => (
        <TileRow key={cat} title={t(`category.${cat}`)} recipes={items} />
      ))}

      <SectionHeader title={t('discover.byCuisine')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={t('discover.allCuisines')} selected={cuisine === ALL} onPress={() => setCuisine(ALL)} />
        {sections.cuisines.map((k) => (
          <Chip key={k} label={cuisineLabel(k)} selected={cuisine === k} onPress={() => setCuisine(k)} />
        ))}
      </ScrollView>
      <View style={{ height: Spacing.three }} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.two },
  listContent: { padding: Spacing.three, paddingBottom: Spacing.six },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 10 },
  hero: { height: 260, borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  heroScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: Spacing.three,
    paddingTop: Spacing.four,
    gap: Spacing.one,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, flexWrap: 'wrap' },
  chips: { gap: Spacing.two, paddingRight: Spacing.three },
});
