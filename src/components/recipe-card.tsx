import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MissingBar } from '@/components/missing-bar';
import { RecipeImage } from '@/components/recipe-image';
import { HeartIcon, PressableScale, T } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import type { MatchResult } from '@/lib/matching';
import { useCatalog } from '@/store/catalog';
import { useFavorites, useIsFavorite } from '@/store/favorites';
import { useShopping } from '@/store/shopping';
import type { Recipe } from '@/types';

const scrim = require('@/assets/images/scrim.png');

const open = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });

/**
 * One dish.
 *  - `hero`: large photo with the title on it (first dish on Home, dish of the day)
 *  - `row`:  small photo and title side by side (lists)
 *  - `tile`: fixed-width card for sideways rows (Discover)
 *  - `grid`: fills its column in a two-column list (Home)
 * With `match`, dishes that lack something say what, with one tap to put it on the shopping list.
 */
export const RecipeCard = memo(function RecipeCard({
  recipe,
  match,
  variant = 'row',
}: {
  recipe: Recipe;
  match?: MatchResult;
  variant?: 'hero' | 'row' | 'tile' | 'grid';
}) {
  const c = useTheme();
  const { t, loc } = useLang();
  const title = loc(recipe.title);
  const facts = `${t('minutes', { count: recipe.timeMin })}, ${t(`difficulty.${recipe.difficulty}`).toLowerCase()}`;
  const press = { onPress: () => open(recipe.id), accessibilityRole: 'button' as const, accessibilityLabel: `${title}, ${facts}` };
  const missing = match && match.toBuy.length > 0 ? <MissingBar ids={match.toBuy} recipeId={recipe.id} /> : null;

  if (variant === 'grid') {
    return (
      <View>
        <PressableScale {...press}>
          <RecipeImage uri={recipe.imageUrl} category={recipe.category} style={styles.gridImage} small />
          <Text numberOfLines={2} style={[styles.gridTitle, { color: c.text }]}>
            {title}
          </Text>
          <T variant="small">{facts}</T>
        </PressableScale>
        {match?.toBuy.length ? <MissingLine ids={match.toBuy} recipeId={recipe.id} /> : null}
        {match?.canMakeNow && match.substituted.length ? (
          <T variant="small" color={c.success}>
            {t('card.withSubstitute')}
          </T>
        ) : null}
        <FavButton id={recipe.id} style={styles.tileHeart} />
      </View>
    );
  }

  if (variant === 'tile') {
    return (
      <View style={styles.tile}>
        <PressableScale {...press}>
          <RecipeImage uri={recipe.imageUrl} category={recipe.category} style={styles.tileImage} small />
          <Text numberOfLines={2} style={[styles.tileTitle, { color: c.text }]}>
            {title}
          </Text>
          <T variant="small">{t('minutes', { count: recipe.timeMin })}</T>
        </PressableScale>
        <FavButton id={recipe.id} style={styles.tileHeart} />
      </View>
    );
  }

  if (variant === 'hero') {
    return (
      <View style={styles.block}>
        <View>
          <PressableScale {...press} style={styles.hero}>
            <RecipeImage uri={recipe.imageUrl} category={recipe.category} />
            <Image source={scrim} style={styles.scrim} contentFit="fill" />
            <View style={styles.heroText}>
              <Text numberOfLines={2} style={styles.heroTitle}>
                {title}
              </Text>
              <Text style={styles.heroFacts}>{facts}</Text>
            </View>
          </PressableScale>
          <FavButton id={recipe.id} style={styles.heroHeart} />
        </View>
        {missing}
      </View>
    );
  }

  return (
    <View style={styles.block}>
      <View style={styles.rowOuter}>
        <PressableScale {...press} style={styles.row}>
          <RecipeImage uri={recipe.imageUrl} category={recipe.category} style={styles.rowImage} small />
          <View style={styles.rowText}>
            <Text numberOfLines={2} style={[styles.rowTitle, { color: c.text }]}>
              {title}
            </Text>
            <T variant="small">{facts}</T>
            {match?.substituted.length ? (
              <View style={styles.sub}>
                <Ionicons name="swap-horizontal" size={14} color={c.success} />
                <T variant="small" color={c.success}>
                  {t('card.withSubstitute')}
                </T>
              </View>
            ) : null}
          </View>
        </PressableScale>
        <FavButton id={recipe.id} style={styles.rowHeart} plain />
      </View>
      {missing}
    </View>
  );
});

/** What a dish in the grid lacks. Tap to put it on the shopping list. */
function MissingLine({ ids, recipeId }: { ids: string[]; recipeId: string }) {
  const c = useTheme();
  const { t, loc } = useLang();
  const { ingredientById } = useCatalog();
  const onList = useShopping((s) => ids.every((id) => s.items.some((i) => !i.checked && i.ingredientId === id)));
  const names = ids.map((id) => loc(ingredientById.get(id)?.name) || id).join(', ');
  // The number matters once the names no longer fit.
  const lacks = ids.length > 2 ? t('missing.several', { n: ids.length, names }) : t('missing.many', { names });
  return (
    <PressableScale
      disabled={onList}
      onPress={() => useShopping.getState().addIngredients(ids, recipeId)}
      accessibilityRole="button"
      accessibilityLabel={onList ? `${names}: ${t('missing.onList')}` : t('missing.toListLabel', { names })}
      accessibilityState={{ disabled: onList }}
      style={[styles.missing, { backgroundColor: onList ? c.successSoft : c.warningSoft }]}>
      <Text numberOfLines={2} style={[styles.missingText, { color: onList ? c.success : c.warning }]}>
        {onList ? t('missing.onList') : lacks}
      </Text>
      <Ionicons name={onList ? 'checkmark' : 'cart'} size={18} color={onList ? c.success : c.primary} />
    </PressableScale>
  );
}

/** Heart next to (never inside) the card's button, so web doesn't nest <button> in <button>. */
function FavButton({ id, style, plain }: { id: string; style: object; plain?: boolean }) {
  const c = useTheme();
  const { t } = useLang();
  const fav = useIsFavorite(id);
  return (
    <Pressable
      onPress={() => useFavorites.getState().toggle(id)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={fav ? t('card.removeFavorite') : t('card.addFavorite')}
      style={[styles.heart, !plain && { backgroundColor: c.background }, style]}>
      <HeartIcon fav={fav} size={plain ? 22 : 20} color={fav ? c.primary : plain ? c.textSecondary : c.text} />
    </Pressable>
  );
}

/** Space one `tile` takes in a sideways row, so lists can place tiles without measuring them. */
export const TILE_STEP = 172 + 14;

const styles = StyleSheet.create({
  block: { marginBottom: Spacing.three, gap: Spacing.two },
  hero: { height: 262, borderRadius: Radius.lg, overflow: 'hidden' },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%' },
  heroText: { position: 'absolute', left: 16, right: 16, bottom: 14, gap: Spacing.one },
  heroTitle: { fontFamily: Fonts.display, fontSize: 26, lineHeight: 29, letterSpacing: -0.5, color: '#FFFFFF' },
  heroFacts: { fontSize: 15, color: '#FFFFFF', fontWeight: '500' },
  heroHeart: { position: 'absolute', top: 10, right: 10 },
  rowOuter: { justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 48 },
  rowImage: { width: 104, height: 88, borderRadius: Radius.md },
  rowText: { flex: 1, gap: Spacing.one },
  rowTitle: { fontFamily: Fonts.displayMedium, fontSize: 18, lineHeight: 22, letterSpacing: -0.2 },
  rowHeart: { position: 'absolute', right: 0 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  tile: { width: 172, marginRight: 14 },
  tileImage: { width: '100%', height: 128, borderRadius: Radius.md },
  tileTitle: { fontFamily: Fonts.displayMedium, fontSize: 16, lineHeight: 20, marginTop: Spacing.two, marginBottom: 2 },
  gridImage: { width: '100%', height: 168, borderRadius: 20 },
  gridTitle: { fontFamily: Fonts.displayMedium, fontSize: 17, lineHeight: 21, letterSpacing: -0.2, marginTop: 10, marginBottom: 2 },
  missing: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, marginTop: Spacing.two },
  missingText: { flex: 1, fontSize: 14, lineHeight: 18, fontWeight: '600' },
  tileHeart: { position: 'absolute', top: 6, right: 6 },
  heart: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
