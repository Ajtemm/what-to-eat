import { StyleSheet, View } from 'react-native';

import { IngredientTile } from '@/components/ingredient-image';
import { T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useRecipeStatus } from '@/hooks/use-recipe-status';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { scaleAmount } from '@/lib/amounts';
import { useCatalog } from '@/store/catalog';
import type { Recipe } from '@/types';

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Ingredients with photos and amounts for the chosen number of servings. */
export function IngredientList({ recipe, factor }: { recipe: Recipe; factor: number }) {
  const c = useTheme();
  const { t, loc, lang } = useLang();
  const { ingredientById } = useCatalog();
  const { missing, substitutes } = useRecipeStatus(recipe);
  const nameOf = (id: string) => loc(ingredientById.get(id)?.name) || id;
  return (
    <View>
      {recipe.ingredients.map((ing, idx) => {
        const lacks = missing.has(ing.ingredientId) && !ing.optional;
        const sub = ing.optional ? undefined : substitutes.get(ing.ingredientId);
        const note = lacks
          ? t('recipe.missing')
          : sub
            ? [t('recipe.substitute', { name: nameOf(sub.substituteId) }), loc(sub.note)].filter(Boolean).join('. ')
            : ing.optional
              ? t('recipe.optional')
              : '';
        return (
          <View key={`${ing.ingredientId}-${idx}`} style={[styles.row, { borderBottomColor: c.border }]}>
            <IngredientTile id={ing.ingredientId} ingredient={ingredientById.get(ing.ingredientId)} />
            <View style={styles.flex}>
              <T style={styles.name}>{capitalize(nameOf(ing.ingredientId))}</T>
              {note ? (
                <T variant="small" color={lacks ? c.warning : sub ? c.success : undefined}>
                  {note}
                </T>
              ) : null}
            </View>
            <T style={styles.amount} color={c.textSecondary}>
              {scaleAmount(loc(ing.amount), factor, lang)}
            </T>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { fontWeight: '600' },
  // Long amounts wrap here instead of squeezing the name.
  amount: { maxWidth: '44%', textAlign: 'right', fontSize: 15, lineHeight: 20 },
});
