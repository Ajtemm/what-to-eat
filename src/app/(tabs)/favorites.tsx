import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { RecipeCard } from '@/components/recipe-card';
import { Button, EmptyState, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { useCatalog } from '@/store/catalog';
import { useFavorites } from '@/store/favorites';
import { useUserRecipes } from '@/store/userRecipes';
import type { Recipe } from '@/types';

type Segment = 'favorites' | 'mine';

export default function FavoritesScreen() {
  const c = useTheme();
  const { t } = useLang();
  const [segment, setSegment] = useState<Segment>('favorites');
  const { recipeById } = useCatalog();
  const favIds = useFavorites((s) => s.ids);
  const mine = useUserRecipes((s) => s.recipes);

  const favorites = useMemo(
    () => favIds.map((id) => recipeById.get(id)).filter((r): r is Recipe => Boolean(r)),
    [favIds, recipeById],
  );

  const addMine = () => router.push('/my-recipe/edit');

  const segments: { key: Segment; label: string }[] = [
    { key: 'favorites', label: t('favorites.segFavorites') },
    { key: 'mine', label: t('favorites.segMine') },
  ];

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <View style={[styles.segmented, { backgroundColor: c.backgroundElement }]} accessibilityRole="tablist">
        {segments.map((s) => {
          const active = segment === s.key;
          return (
            <Pressable
              key={s.key}
              onPress={() => setSegment(s.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.segment, active && { backgroundColor: c.card }]}>
              <Text style={[styles.segmentText, { color: active ? c.text : c.textSecondary }]}>{s.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {segment === 'favorites' ? (
        <FlatList
          key="fav"
          data={favorites}
          keyExtractor={(r) => r.id}
          renderItem={({ item }) => <RecipeCard recipe={item} />}
          contentContainerStyle={[styles.listContent, !favorites.length && styles.grow]}
          ListEmptyComponent={
            <EmptyState icon="heart-outline" title={t('favorites.emptyTitle')} text={t('favorites.emptyText')} />
          }
        />
      ) : (
        <FlatList
          key="mine"
          data={mine}
          keyExtractor={(r) => r.id}
          renderItem={({ item }) => <RecipeCard recipe={item} />}
          contentContainerStyle={[styles.listContent, !mine.length && styles.grow]}
          ListHeaderComponent={
            mine.length ? (
              <View style={styles.mineHeader}>
                <Button title={t('favorites.addMine')} icon="add" onPress={addMine} />
                <T variant="caption" style={{ textAlign: 'center' }}>
                  {t('favorites.mineNote')}
                </T>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              icon="book-outline"
              title={t('favorites.mineEmptyTitle')}
              text={t('favorites.mineEmptyText')}
              action={<Button title={t('favorites.addMine')} icon="add" onPress={addMine} style={{ marginTop: Spacing.two }} />}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  segmented: {
    flexDirection: 'row',
    margin: Spacing.three,
    marginBottom: 0,
    padding: Spacing.one,
    borderRadius: Radius.md,
  },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: Radius.sm },
  segmentText: { fontSize: 15, fontWeight: '700' },
  listContent: { padding: Spacing.three, paddingBottom: Spacing.six },
  grow: { flexGrow: 1, justifyContent: 'center' },
  mineHeader: { gap: Spacing.two, marginBottom: Spacing.three },
});
