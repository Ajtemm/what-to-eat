import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Chip, HeartIcon, PressableScale, T } from '@/components/ui';
import { RecipeImage } from '@/components/recipe-image';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import type { MatchResult } from '@/lib/matching';
import { useCatalog } from '@/store/catalog';
import { useFavorites, useIsFavorite } from '@/store/favorites';
import type { Recipe } from '@/types';

/**
 * Recipe card. `variant="row"` = full-width list item (search results, favorites),
 * `variant="tile"` = fixed-width card for horizontal carousels (Discover).
 * Pass `match` to show "you can make it" / "missing: ..." badges.
 */
export function RecipeCard({
  recipe,
  match,
  variant = 'row',
}: {
  recipe: Recipe;
  match?: MatchResult;
  variant?: 'row' | 'tile';
}) {
  const c = useTheme();
  const { t, loc } = useLang();
  const { ingredientById } = useCatalog();
  const missingNames = match?.toBuy.map((id) => loc(ingredientById.get(id)?.name) || id) ?? [];
  const tile = variant === 'tile';

  return (
    <View style={tile ? styles.tileOuter : styles.rowOuter}>
      <PressableScale
        onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
        accessibilityRole="button"
        accessibilityLabel={loc(recipe.title)}
        style={[styles.card, tile ? styles.tileInner : styles.rowInner, { backgroundColor: c.card, borderColor: c.border }]}>
        <RecipeImage
          uri={recipe.imageUrl}
          category={recipe.category}
          style={tile ? styles.tileImage : styles.rowImage}
        />
        <View style={styles.body}>
          <T variant={tile ? 'small' : 'body'} style={{ fontWeight: '700' }} numberOfLines={2}>
            {loc(recipe.title)}
          </T>
          <View style={styles.meta}>
            <Ionicons name="time-outline" size={13} color={c.textSecondary} />
            <T variant="caption">{t('minutes', { count: recipe.timeMin })}</T>
            <T variant="caption">· {t(`difficulty.${recipe.difficulty}`)}</T>
          </View>
          {match ? (
            <View style={styles.badges}>
              {match.canMakeNow ? (
                <Chip small tone="success" icon="checkmark-circle" label={t('card.canMake')} />
              ) : (
                <Chip
                  small
                  tone="warning"
                  icon="cart-outline"
                  label={`${t('card.missing')}: ${missingNames.join(', ')}`}
                />
              )}
              {match.substituted.length > 0 ? (
                <Chip small icon="swap-horizontal" label={t('card.withSubstitute')} />
              ) : null}
            </View>
          ) : null}
        </View>
      </PressableScale>
      {/* Sibling of the card button (not nested) so web doesn't get <button> inside <button>. */}
      <FavButton id={recipe.id} />
    </View>
  );
}

/** Heart toggle laid over the card's photo. */
function FavButton({ id }: { id: string }) {
  const c = useTheme();
  const { t } = useLang();
  const fav = useIsFavorite(id);
  const toggleFav = useFavorites((s) => s.toggle);
  return (
      <Pressable
        onPress={() => toggleFav(id)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={fav ? t('card.removeFavorite') : t('card.addFavorite')}
        style={[styles.heart, { backgroundColor: c.card }]}>
        <HeartIcon fav={fav} size={18} color={fav ? c.primary : c.text} />
      </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  rowOuter: { marginBottom: Spacing.three },
  rowInner: { flexDirection: 'row' },
  rowImage: { width: 112, minHeight: 112, alignSelf: 'stretch' },
  tileInner: {},
  tileOuter: { width: 180, marginRight: Spacing.three },
  tileImage: { width: '100%', height: 120 },
  body: { flex: 1, padding: Spacing.three, gap: Spacing.one },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one, marginTop: Spacing.one },
  heart: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
