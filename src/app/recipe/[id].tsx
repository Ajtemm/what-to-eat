import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RecipeImage } from '@/components/recipe-image';
import { Button, Chip, EmptyState, HeartIcon, SectionHeader, T, type IconName } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { matchRecipe, type SubstitutedItem } from '@/lib/matching';
import { useCatalog } from '@/store/catalog';
import { useFavorites, useIsFavorite } from '@/store/favorites';
import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';
import { useShopping } from '@/store/shopping';
import { useUserRecipes } from '@/store/userRecipes';
import type { Recipe } from '@/types';

type Status = 'have' | 'substitute' | 'missing' | 'staple' | 'optional';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recipeById } = useCatalog();
  const recipe = id ? recipeById.get(id) : undefined;
  if (!recipe) return <NotFound />;
  return <RecipeDetail recipe={recipe} />;
}

function NotFound() {
  const c = useTheme();
  const { t } = useLang();
  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <Stack.Screen options={{ title: '' }} />
      <EmptyState
        icon="help-circle-outline"
        title={t('recipe.notFound')}
        text={t('recipe.notFoundText')}
        action={<Button title={t('recipe.goBack')} variant="secondary" onPress={() => router.back()} />}
      />
    </View>
  );
}

function RecipeDetail({ recipe }: { recipe: Recipe }) {
  const c = useTheme();
  const { t, loc, locList } = useLang();
  const insets = useSafeAreaInsets();
  const { ingredientById, staples, substitutions } = useCatalog();
  const pantry = usePantry((s) => s.ids);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  const fav = useIsFavorite(recipe.id);
  const [added, setAdded] = useState(false);

  const { statusOf, subOf, toBuy } = useMemo(() => {
    const pantrySet = new Set(pantry);
    const match = matchRecipe(
      recipe,
      { pantry, staples, substitutions, assumeStaples, maxMissing: Infinity },
      pantrySet,
    );
    const subs = new Map<string, SubstitutedItem>(match?.substituted.map((s) => [s.ingredientId, s]) ?? []);
    const isStapleAssumed = (iid: string) => assumeStaples && staples.has(iid);
    // When nothing from the pantry is used, matchRecipe returns null: everything required is missing.
    const buy =
      match?.toBuy ??
      recipe.ingredients
        .filter((i) => !i.optional && !pantrySet.has(i.ingredientId) && !isStapleAssumed(i.ingredientId))
        .map((i) => i.ingredientId);
    const buySet = new Set(buy);

    const status = (iid: string, optional?: boolean): Status => {
      if (pantrySet.has(iid)) return 'have';
      if (isStapleAssumed(iid)) return 'staple';
      if (optional) return 'optional';
      if (subs.has(iid)) return 'substitute';
      return buySet.has(iid) ? 'missing' : 'have';
    };
    return { statusOf: status, subOf: (iid: string) => subs.get(iid), toBuy: buy };
  }, [recipe, pantry, staples, substitutions, assumeStaples]);

  const steps = locList(recipe.steps);
  const nameOf = (iid: string) => loc(ingredientById.get(iid)?.name) || iid;

  const addToShopping = () => {
    useShopping.getState().addIngredients(toBuy, recipe.id);
    setAdded(true);
  };

  const confirmDelete = () => {
    const doDelete = () => {
      useUserRecipes.getState().remove(recipe.id);
      router.back();
    };
    const title = t('recipe.deleteTitle');
    const message = t('recipe.deleteMessage', { title: loc(recipe.title) });
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${message}`)) doDelete();
      return;
    }
    Alert.alert(title, message, [
      { text: t('actions.cancel'), style: 'cancel' },
      { text: t('actions.delete'), style: 'destructive', onPress: doDelete },
    ]);
  };

  const meta: { icon: IconName; label: string }[] = [
    { icon: 'time-outline', label: t('minutes', { count: recipe.timeMin }) },
    { icon: 'speedometer-outline', label: t(`difficulty.${recipe.difficulty}`) },
    { icon: 'people-outline', label: t('servings', { count: recipe.servings }) },
    { icon: 'globe-outline', label: t(`cuisine.${recipe.cuisine}`, { defaultValue: recipe.cuisine }) },
    { icon: 'restaurant-outline', label: t(`category.${recipe.category}`) },
  ];

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable
              onPress={() => useFavorites.getState().toggle(recipe.id)}
              accessibilityRole="button"
              accessibilityLabel={fav ? t('card.removeFavorite') : t('card.addFavorite')}
              hitSlop={10}
              style={styles.headerHeart}>
              <HeartIcon fav={fav} size={22} color={fav ? c.primary : c.text} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.five }}>
        <View style={styles.hero}>
          <RecipeImage uri={recipe.imageUrl} category={recipe.category} />
        </View>

        <View style={styles.body}>
          <T variant="title">{loc(recipe.title)}</T>
          {recipe.imageCredit ? (
            <T variant="caption">{t('recipe.imageCredit', { credit: recipe.imageCredit })}</T>
          ) : null}

          <View style={styles.meta}>
            {meta.map((m) => (
              <View key={m.icon} style={styles.metaItem}>
                <Ionicons name={m.icon} size={15} color={c.textSecondary} />
                <T variant="small">{m.label}</T>
              </View>
            ))}
          </View>

          {recipe.tags.length > 0 ? (
            <View style={styles.chips}>
              {recipe.tags.map((tag) => (
                <Chip key={tag} small label={t(`tag.${tag}`)} />
              ))}
            </View>
          ) : null}

          {recipe.source === 'user' ? (
            <View style={styles.userActions}>
              <Button
                title={t('actions.edit')}
                icon="create-outline"
                variant="secondary"
                style={styles.flex}
                onPress={() => router.push({ pathname: '/my-recipe/edit', params: { id: recipe.id } })}
              />
              <Button
                title={t('actions.delete')}
                icon="trash-outline"
                variant="danger"
                style={styles.flex}
                onPress={confirmDelete}
              />
            </View>
          ) : null}

          <SectionHeader title={t('recipe.ingredients')} />
          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
            {recipe.ingredients.map((ing, idx) => {
              const status = statusOf(ing.ingredientId, ing.optional);
              const sub = status === 'substitute' ? subOf(ing.ingredientId) : undefined;
              return (
                <View
                  key={`${ing.ingredientId}-${idx}`}
                  style={[
                    styles.ingRow,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
                  ]}>
                  <StatusIcon status={status} />
                  <View style={styles.flex}>
                    <T color={status === 'missing' ? c.warning : undefined}>
                      {nameOf(ing.ingredientId)}
                      {ing.optional ? <T variant="caption">{`  (${t('recipe.optional')})`}</T> : null}
                    </T>
                    {sub ? (
                      <T variant="caption">
                        {t('recipe.substitute', { name: nameOf(sub.substituteId) })}
                        {loc(sub.note) ? ` — ${loc(sub.note)}` : ''}
                      </T>
                    ) : null}
                  </View>
                  <T variant="small" style={styles.amount}>
                    {loc(ing.amount)}
                  </T>
                </View>
              );
            })}
          </View>

          {toBuy.length > 0 ? (
            <Button
              title={added ? t('recipe.added') : t('recipe.addToShopping', { count: toBuy.length })}
              icon={added ? 'checkmark' : 'cart-outline'}
              variant="secondary"
              disabled={added}
              onPress={addToShopping}
              style={styles.shopButton}
            />
          ) : null}

          <SectionHeader title={t('recipe.steps')} />
          {steps.length === 0 ? (
            <T variant="small">{t('recipe.noSteps')}</T>
          ) : (
            steps.map((step, i) => (
              <View key={i} style={styles.step} accessibilityLabel={`${t('recipe.stepNumber', { n: i + 1 })}. ${step}`}>
                <View style={[styles.stepNum, { backgroundColor: c.primarySoft }]}>
                  <T variant="small" color={c.primaryStrong} style={styles.bold}>
                    {i + 1}
                  </T>
                </View>
                <T style={styles.flex}>{step}</T>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function StatusIcon({ status }: { status: Status }) {
  const c = useTheme();
  const { t } = useLang();
  const spec: Record<Status, { icon: IconName; color: string; label: string }> = {
    have: { icon: 'checkmark-circle', color: c.success, label: t('recipe.have') },
    substitute: { icon: 'swap-horizontal', color: c.primary, label: t('card.withSubstitute') },
    missing: { icon: 'cart-outline', color: c.warning, label: t('recipe.missing') },
    staple: { icon: 'ellipse', color: c.textSecondary, label: t('recipe.staple') },
    optional: { icon: 'ellipse-outline', color: c.textSecondary, label: t('recipe.optional') },
  };
  const s = spec[status];
  const small = status === 'staple' || status === 'optional';
  return (
    <View style={styles.statusIcon} accessible accessibilityLabel={s.label}>
      <Ionicons name={s.icon} size={small ? 10 : 20} color={s.color} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  hero: { width: '100%', height: 260 },
  body: {
    padding: Spacing.three,
    gap: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.three, rowGap: Spacing.one },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
  userActions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  card: { borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  ingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
  },
  headerHeart: { padding: Spacing.one },
  statusIcon: { width: 22, alignItems: 'center' },
  // Long amounts ("1 kašičica kajenskog bibera") wrap here instead of squeezing the ingredient name.
  amount: { maxWidth: '40%', textAlign: 'right' },
  shopButton: { marginTop: Spacing.two },
  step: { flexDirection: 'row', gap: Spacing.three, marginBottom: Spacing.three },
  stepNum: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
