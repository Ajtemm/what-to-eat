import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { Button, Chip, SectionHeader, T } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { applyFilters, matchRecipes } from '@/lib/matching';
import { searchIngredients } from '@/lib/normalize';
import { useCatalog } from '@/store/catalog';
import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';
import type { Ingredient, IngredientCategory } from '@/types';

const CATEGORY_ORDER: IngredientCategory[] = [
  'vegetables',
  'meat',
  'dairy',
  'grains',
  'fruit',
  'fish',
  'legumes',
  'nuts',
  'spices',
  'condiments',
  'other',
];

export default function PantryScreen() {
  const c = useTheme();
  const { t, loc, lang } = useLang();
  const { recipes, ingredients, ingredientById, staples, substitutions } = useCatalog();
  const pantry = usePantry((s) => s.ids);
  const togglePantry = usePantry((s) => s.toggle);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  const showMissing = useSettings((s) => s.showMissing);
  const setShowMissing = useSettings((s) => s.setShowMissing);
  const filters = useSettings((s) => s.filters);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<IngredientCategory>('vegetables');
  const pantrySet = useMemo(() => new Set(pantry), [pantry]);

  // Ingredients shown for browsing/search (staples hidden when they're assumed).
  const visible = useMemo(
    () => (assumeStaples ? ingredients.filter((i) => !i.isStaple) : ingredients),
    [ingredients, assumeStaples],
  );

  const suggestions = useMemo(() => searchIngredients(query, visible, 20), [query, visible]);

  const stapleNames = useMemo(
    () =>
      ingredients
        .filter((i) => i.isStaple)
        .map((i) => loc(i.name))
        .join(', '),
    [ingredients, loc],
  );

  const byCategory = useMemo(() => {
    const groups = new Map<IngredientCategory, Ingredient[]>();
    for (const ing of visible) {
      const list = groups.get(ing.category) ?? [];
      list.push(ing);
      groups.set(ing.category, list);
    }
    const label = (i: Ingredient) => i.name[lang] || i.name.sr;
    for (const list of groups.values()) list.sort((a, b) => label(a).localeCompare(label(b), lang));
    return groups;
  }, [visible, lang]);

  const categories = CATEGORY_ORDER.filter((k) => byCategory.has(k));
  const activeCategory = byCategory.has(category) ? category : categories[0];

  // Live count of matching recipes (same computation as the results screen).
  const deferredPantry = useDeferredValue(pantry);
  const matchCount = useMemo(
    () =>
      deferredPantry.length === 0
        ? 0
        : matchRecipes(applyFilters(recipes, filters), {
            pantry: deferredPantry,
            staples,
            substitutions,
            assumeStaples,
            maxMissing: showMissing ? 2 : 0,
          }).length,
    [deferredPantry, recipes, filters, staples, substitutions, assumeStaples, showMissing],
  );

  const nameOf = (id: string) => loc(ingredientById.get(id)?.name) || id;

  const pick = (ing: Ingredient) => {
    if (!pantrySet.has(ing.id)) usePantry.getState().add([ing.id]);
    setQuery('');
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <View style={[styles.search, { backgroundColor: c.backgroundElement, borderColor: c.border }]}>
          <Ionicons name="search" size={18} color={c.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('pantry.searchPlaceholder')}
            placeholderTextColor={c.textSecondary}
            style={[styles.input, { color: c.text }]}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="done"
            onSubmitEditing={() => suggestions[0] && pick(suggestions[0])}
            accessibilityLabel={t('pantry.searchPlaceholder')}
          />
          {query ? (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('pantry.clearSearch')}>
              <Ionicons name="close-circle" size={18} color={c.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {query.trim() ? (
          <View style={[styles.suggestions, { backgroundColor: c.card, borderColor: c.border }]}>
            {suggestions.length === 0 ? (
              <T variant="small" style={styles.suggestionRow}>
                {t('pantry.noSuggestions', { query: query.trim() })}
              </T>
            ) : (
              suggestions.map((ing, idx) => {
                const has = pantrySet.has(ing.id);
                return (
                  <Pressable
                    key={ing.id}
                    onPress={() => pick(ing)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.suggestionRow,
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
                      { backgroundColor: pressed ? c.backgroundSelected : 'transparent' },
                    ]}>
                    <Ionicons
                      name={has ? 'checkmark-circle' : 'add-circle-outline'}
                      size={20}
                      color={has ? c.success : c.primary}
                    />
                    <T style={styles.flex}>{loc(ing.name)}</T>
                    <T variant="caption">{has ? t('pantry.inPantry') : t(`ingCategory.${ing.category}`)}</T>
                  </Pressable>
                );
              })
            )}
          </View>
        ) : null}

        <SectionHeader
          title={t('pantry.have', { count: pantry.length })}
          action={
            pantry.length > 0 ? (
              <Button
                title={t('pantry.clearAll')}
                variant="ghost"
                onPress={() => usePantry.getState().clear()}
                style={styles.clearButton}
              />
            ) : null
          }
        />
        {/* One fixed-height row (scrolls sideways) so picking ingredients never pushes the list below. */}
        <View style={styles.haveRow}>
          {pantry.length === 0 ? (
            <T variant="small">{t('pantry.emptyPantry')}</T>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bleed}
              contentContainerStyle={styles.hScroll}
              keyboardShouldPersistTaps="handled">
              {[...pantry].reverse().map((id) => (
                <Chip key={id} label={nameOf(id)} selected icon="close" onPress={() => togglePantry(id)} />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={[styles.switchRow, { borderColor: c.border }]}>
          <T variant="small" style={styles.flex}>
            {t('pantry.showMissing')}
          </T>
          <Switch
            value={showMissing}
            onValueChange={setShowMissing}
            trackColor={{ true: c.primary, false: c.backgroundSelected }}
            thumbColor="#FFFFFF"
            accessibilityLabel={t('pantry.showMissing')}
          />
        </View>

        <SectionHeader title={t('pantry.browse')} />
        {assumeStaples && staples.size > 0 ? (
          <T variant="caption" style={styles.note}>
            {t('pantry.staplesNote', { list: stapleNames })}
          </T>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.bleed}
          contentContainerStyle={[styles.hScroll, styles.categoryBar]}
          keyboardShouldPersistTaps="handled">
          {categories.map((k) => (
            <Chip
              key={k}
              label={t(`ingCategory.${k}`)}
              selected={k === activeCategory}
              onPress={() => setCategory(k)}
            />
          ))}
        </ScrollView>

        <View style={styles.chips}>
          {(activeCategory ? byCategory.get(activeCategory) ?? [] : []).map((ing) => {
            const has = pantrySet.has(ing.id);
            return (
              <Chip
                key={ing.id}
                label={loc(ing.name)}
                selected={has}
                icon={has ? 'checkmark' : undefined}
                onPress={() => togglePantry(ing.id)}
              />
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: c.background, borderTopColor: c.border }]}>
        <Button
          title={pantry.length ? t('pantry.findRecipes', { count: matchCount }) : t('pantry.findRecipesEmpty')}
          icon="restaurant-outline"
          disabled={pantry.length === 0}
          onPress={() => router.push('/results')}
          style={styles.footerButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 12 },
  suggestions: {
    marginTop: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.four,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  note: { marginBottom: Spacing.two },
  // Horizontal rows run edge to edge (Android pattern) so a cut-off chip reads as "scrolls sideways".
  bleed: { marginHorizontal: -Spacing.three },
  hScroll: { gap: Spacing.two, paddingHorizontal: Spacing.three, alignItems: 'center' },
  haveRow: { minHeight: 40, justifyContent: 'center' },
  clearButton: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.two },
  categoryBar: { paddingBottom: Spacing.three },
  footer: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerButton: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});
