import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RecipeCard } from '@/components/recipe-card';
import { EmptyState } from '@/components/ui';
import { Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { useLang } from '@/i18n';
import { inGroup, isGroup } from '@/lib/browse';
import { useCatalog } from '@/store/catalog';

const GAP = 14;
const collator = new Intl.Collator('sr');

/** "See all" of one row on Discover. */
export default function BrowseScreen() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const { t, lang } = useLang();
  const insets = useSafeAreaInsets();
  const { recipes } = useCatalog();
  const { width } = useWindowDimensions();
  const column = (Math.min(width, MaxContentWidth) - 2 * Spacing.three - GAP) / 2;
  const list = useMemo(() => {
    if (!isGroup(group)) return [];
    return recipes.filter(inGroup(group)).sort((a, b) => collator.compare(a.title[lang], b.title[lang]));
  }, [recipes, group, lang]);
  const title = isGroup(group) ? t(group === 'domestic' ? 'discover.domestic' : `category.${group}`) : '';

  return (
    <>
      <Stack.Title style={{ fontFamily: Fonts.displayMedium }}>{title}</Stack.Title>
      <FlatList
        data={list}
        numColumns={2}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => (
          <View style={{ width: column }}>
            <RecipeCard recipe={item} variant="grid" />
          </View>
        )}
        columnWrapperStyle={styles.columns}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        ListEmptyComponent={<EmptyState icon="restaurant-outline" title={t('discover.empty')} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, paddingTop: Spacing.one, gap: 22, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  columns: { gap: GAP },
});
