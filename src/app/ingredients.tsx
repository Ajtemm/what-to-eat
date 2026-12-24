import { router, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IngredientGrid } from '@/components/ingredient-grid';
import { ShowDishesButton } from '@/components/show-dishes-button';
import { Chip } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { useCatalog } from '@/store/catalog';
import { toggleIngredient, useHome } from '@/store/home';
import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';
import type { Ingredient, IngredientCategory } from '@/types';

const CATEGORY_ORDER: IngredientCategory[] = [
  'vegetables', 'meat', 'dairy', 'grains', 'fruit', 'fish', 'legumes', 'nuts', 'spices', 'condiments', 'other',
];

/** Enough tiles for the first screenful. The rest wait until nothing moves, so the slide and the fade stay smooth. */
const FIRST = 18;
const FADE_MS = 180;
/** Only where the end of the slide isn't reported (web). Longer than any slide. */
const FALLBACK_MS = 1500;

/** Every ingredient, one group at a time. Slides in over Home; going back returns to the same spot. */
export default function IngredientsScreen() {
  const c = useTheme();
  const { t, lang } = useLang();
  const { ingredients } = useCatalog();
  const pantry = usePantry((s) => s.ids);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  const list = useRef<ScrollViewInstance>(null);
  // Nothing fades until a group is chosen: on opening, the slide is the only movement.
  const [chosen, setChosen] = useState<IngredientCategory | null>(null);
  const [settled, setSettled] = useState<IngredientCategory | null>(null);
  const navigation = useNavigation();

  const selected = new Set(pantry);
  const visible = assumeStaples ? ingredients.filter((i) => !i.isStaple) : ingredients;
  const categories = CATEGORY_ORDER.filter((k) => visible.some((i) => i.category === k));
  const category = chosen ?? categories[0];
  // The group on screen gets the rest of its tiles once the slide (on opening) or the fade (on choosing) is over.
  useEffect(() => {
    const finish = () => setSettled(category);
    const timer = setTimeout(finish, chosen ? FADE_MS + 40 : FALLBACK_MS);
    // 'transitionEnd' belongs to the native stack; the general navigation type doesn't list it.
    const unsubscribe = chosen ? undefined : navigation.addListener('transitionEnd' as never, finish);
    return () => {
      clearTimeout(timer);
      unsubscribe?.();
    };
  }, [chosen, category, navigation]);

  const label = (i: Ingredient) => i.name[lang] || i.name.sr;
  const items = visible.filter((i) => i.category === category).sort((a, b) => label(a).localeCompare(label(b), lang));

  const choose = (k: IngredientCategory) => {
    setChosen(k);
    list.current?.scrollTo({ y: 0, animated: false });
  };

  const showDishes = () => {
    useHome.getState().setPicking(false);
    router.dismissTo('/');
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles.flex, { backgroundColor: c.background }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.categories}>
        {categories.map((k) => (
          <Chip key={k} label={t(`ingCategory.${k}`)} selected={k === category} onPress={() => choose(k)} />
        ))}
      </ScrollView>
      <ScrollView ref={list} style={styles.flex} contentContainerStyle={styles.content}>
        <Animated.View key={category} entering={chosen ? FadeIn.duration(FADE_MS) : undefined}>
          <IngredientGrid items={settled === category ? items : items.slice(0, FIRST)} selected={selected} onToggle={toggleIngredient} />
        </Animated.View>
      </ScrollView>
      {pantry.length ? <ShowDishesButton onPress={showDishes} /> : <View style={styles.end} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { flexGrow: 0 },
  categories: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingTop: Spacing.one, paddingBottom: Spacing.three },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  end: { height: Spacing.two },
});
