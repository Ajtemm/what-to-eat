import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HERO_OVERLAP, HeroStatusBar, HomeHero, welcomeHeight } from '@/components/home-hero';
import { IngredientGrid } from '@/components/ingredient-grid';
import { IngredientTile } from '@/components/ingredient-image';
import { ShowDishesButton } from '@/components/show-dishes-button';
import { IconButton, ScreenHeader, T } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { confirmAction } from '@/lib/confirm';
import { dayNumber, mealAt } from '@/lib/day';
import { applyFilters } from '@/lib/matching';
import { searchIngredients } from '@/lib/normalize';
import { suggestIdeas } from '@/lib/suggestions';
import { useCatalog } from '@/store/catalog';
import { toggleIngredient, useHome } from '@/store/home';
import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';
import type { Ingredient } from '@/types';

/** What most kitchens have, chosen from the ingredients the recipes use most. */
const COMMON = ['egg', 'milk', 'cheese', 'butter', 'tomato', 'bell-pepper', 'carrot', 'chicken', 'potato', 'onion', 'garlic', 'rice'];

/**
 * First screen for a new user, and "+ Add" later: one question, one fridge, one button.
 * Opened with an empty fridge, it greets with a few dishes on top, the same way Home does.
 */
export function FridgeView() {
  const c = useTheme();
  const { t, loc } = useLang();
  const { recipes, ingredients, ingredientById } = useCatalog();
  const pantry = usePantry((s) => s.ids);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  const filters = useSettings((s) => s.filters);
  const setPicking = useHome((s) => s.setPicking);

  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const scroll = useRef<ScrollViewInstance>(null);
  // Decided on opening: the photo must not vanish under the finger at the first ticked ingredient.
  const [welcome] = useState(() => pantry.length === 0);
  const [pastPhoto, setPastPhoto] = useState(false);
  const [typing, setTyping] = useState(false);
  const meal = mealAt();
  const ideas = useMemo(
    () => (welcome ? suggestIdeas(applyFilters(recipes, filters), meal, dayNumber(), 5) : []),
    [welcome, recipes, filters, meal],
  );
  const hero = ideas.length > 0;
  const heroSize = welcomeHeight(height);
  const photoEnd = heroSize - HERO_OVERLAP - insets.top;

  const [query, setQuery] = useState('');
  // Things you have besides the common ones stand first. They keep their place when unticked.
  const [extras, setExtras] = useState(() => pantry.filter((id) => !COMMON.includes(id)));
  const selected = useMemo(() => new Set(pantry), [pantry]);

  // Ticked in the full list → already among your things when you come back.
  const added = pantry.filter((id) => !COMMON.includes(id) && !extras.includes(id));
  if (added.length) setExtras([...added, ...extras]);

  const visible = useMemo(
    () => (assumeStaples ? ingredients.filter((i) => !i.isStaple) : ingredients),
    [ingredients, assumeStaples],
  );
  const suggestions = useMemo(() => searchIngredients(query, visible, 12), [query, visible]);
  const pick = (id: string) => {
    if (!selected.has(id)) toggleIngredient(id);
    setQuery('');
  };

  const items = useMemo(
    () => [...extras, ...COMMON].map((id) => ingredientById.get(id)).filter((i): i is Ingredient => Boolean(i)),
    [extras, ingredientById],
  );

  const emptyFridge = () =>
    confirmAction({
      title: t('home.empty'),
      message: t('home.emptyConfirm'),
      cancel: t('actions.cancel'),
      confirm: t('home.emptyAction'),
      onConfirm: () => {
        setPicking(true);
        usePantry.getState().clear();
        setExtras([]);
      },
    });

  return (
    <View style={styles.flex}>
      {hero ? null : (
        <ScreenHeader
          title={t('home.fridgeTitle')}
          action={<IconButton icon="settings-outline" size={24} label={t('actions.settings')} onPress={() => router.push('/settings')} />}
        />
      )}
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollEventThrottle={32}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > photoEnd;
          if (past !== pastPhoto) setPastPhoto(past);
        }}>
        {hero ? <HomeHero title={t(`home.question.${meal}`)} dishes={ideas} height={heroSize} /> : null}
        <View
          style={[
            styles.content,
            hero && [styles.sheet, { backgroundColor: c.background }],
            // Room to keep the search field at the top while there are only a few results.
            hero && (typing || query) ? { minHeight: height } : null,
          ]}>
          {hero ? (
            <T variant="title" style={styles.question}>
              {t('home.fridgeTitle')}
            </T>
          ) : null}
          <View style={[styles.search, { backgroundColor: c.backgroundElement }]}>
            <Ionicons name="search" size={20} color={c.textSecondary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onFocus={() => {
                setTyping(true);
                // Lift the field above the keyboard, once the page has grown.
                if (hero) setTimeout(() => scroll.current?.scrollTo({ y: photoEnd + 1, animated: true }), 50);
              }}
              onBlur={() => setTyping(false)}
              placeholder={t('home.searchPlaceholder')}
              placeholderTextColor={c.textSecondary}
              style={[styles.input, { color: c.text }]}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={() => suggestions[0] && pick(suggestions[0].id)}
              accessibilityLabel={t('home.searchPlaceholder')}
            />
            {query ? (
              <IconButton icon="close-circle" size={20} color={c.textSecondary} label={t('home.clearSearch')} onPress={() => setQuery('')} />
            ) : null}
          </View>

          {query.trim() ? (
            suggestions.length ? (
              <View>
                {suggestions.map((ing) => {
                  const has = selected.has(ing.id);
                  return (
                    <Pressable
                      key={ing.id}
                      onPress={() => pick(ing.id)}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.suggestion, { borderBottomColor: c.border, opacity: pressed ? 0.6 : 1 }]}>
                      <IngredientTile id={ing.id} ingredient={ing} />
                      <T style={styles.flex}>{loc(ing.name)}</T>
                      {has ? <T variant="small" color={c.success}>{t('home.have')}</T> : null}
                      <Ionicons name={has ? 'checkmark-circle' : 'add-circle'} size={26} color={has ? c.success : c.primary} />
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <T style={styles.none}>{t('home.noSuggestions', { query: query.trim() })}</T>
            )
          ) : (
            <>
              <IngredientGrid items={items} selected={selected} onToggle={toggleIngredient} />
              <Pressable onPress={() => router.push('/ingredients')} accessibilityRole="button" style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}>
                <T style={styles.linkText}>{t('home.showAll')}</T>
                <Ionicons name="chevron-forward" size={18} color={c.text} />
              </Pressable>
              {pantry.length > 3 ? (
                <Pressable onPress={emptyFridge} accessibilityRole="button" style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}>
                  <T color={c.textSecondary}>{t('home.empty')}</T>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
      {hero ? <HeroStatusBar past={pastPhoto} /> : null}

      {hero && pantry.length === 0 ? null : <ShowDishesButton onPress={() => setPicking(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  sheet: { marginTop: -HERO_OVERLAP, paddingTop: 20, borderTopLeftRadius: HERO_OVERLAP, borderTopRightRadius: HERO_OVERLAP },
  question: { fontSize: 26, lineHeight: 30 },
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, borderRadius: Radius.md, minHeight: 52 },
  input: { flex: 1, fontSize: 16, paddingVertical: 12 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth },
  none: { textAlign: 'center', paddingVertical: Spacing.four },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40 },
  linkText: { fontWeight: '600' },
});
