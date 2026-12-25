import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { IngredientTile } from '@/components/ingredient-image';
import { Button, EmptyState, IconButton, PressableScale, ScreenHeader, SectionHeader, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { findIngredient, normalizeText } from '@/lib/normalize';
import { capitalize, splitTitle } from '@/lib/text';
import { useCatalog } from '@/store/catalog';
import { useShopping, type ShoppingItem } from '@/store/shopping';
import { useSnackbar } from '@/store/snackbar';

/** Stands for the "Bought" heading in the list. */
const BOUGHT = '#bought' as const;

export default function ShoppingScreen() {
  const c = useTheme();
  const { t, loc } = useLang();
  const { ingredients, ingredientById, recipeById } = useCatalog();
  const say = useSnackbar((s) => s.show);
  const items = useShopping((s) => s.items);
  const addText = useShopping((s) => s.addText);
  const toggle = useShopping((s) => s.toggle);
  const remove = useShopping((s) => s.remove);
  const clearChecked = useShopping((s) => s.clearChecked);
  const moveCheckedToPantry = useShopping((s) => s.moveCheckedToPantry);
  const [text, setText] = useState('');

  // What is left to buy first, then a heading and what is bought; stable within each group.
  const bought = useMemo(() => items.filter((i) => i.checked), [items]);
  const rows = useMemo<(ShoppingItem | typeof BOUGHT)[]>(
    () => [...items.filter((i) => !i.checked), ...(bought.length ? [BOUGHT, ...bought] : [])],
    [items, bought],
  );
  // Only things the app knows as ingredients can go to the fridge.
  const forFridge = bought.some((i) => i.ingredientId);

  const nameOf = (i: ShoppingItem) =>
    capitalize(i.text || (i.ingredientId ? loc(ingredientById.get(i.ingredientId)?.name) || i.ingredientId : ''));

  const submit = () => {
    if (!text.trim()) return;
    const same = items.find((i) => !i.checked && normalizeText(nameOf(i)) === normalizeText(text));
    if (same) say(t('shopping.already', { name: nameOf(same) }));
    else addText(text, findIngredient(text, ingredients)?.id);
    setText('');
  };

  const renderItem = ({ item }: { item: ShoppingItem | typeof BOUGHT }) => {
    if (item === BOUGHT) {
      return (
        <SectionHeader
          title={`${t('shopping.bought')} (${bought.length})`}
          action={
            <Pressable
              onPress={() => say(t('shopping.cleared', { count: bought.length }), clearChecked())}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel={t('shopping.clearBought')}
              style={({ pressed }) => [styles.clear, { opacity: pressed ? 0.6 : 1 }]}>
              <T color={c.primary} style={styles.clearText}>
                {t('actions.delete')}
              </T>
            </Pressable>
          }
        />
      );
    }
    const name = nameOf(item);
    const recipe = item.recipeId ? recipeById.get(item.recipeId) : undefined;
    return (
      <View style={[styles.row, { borderBottomColor: c.border }]}>
        <Pressable
          onPress={() => toggle(item.id)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.checked }}
          accessibilityLabel={name}
          accessibilityHint={item.checked ? t('shopping.uncheck') : t('shopping.check')}
          style={styles.rowMain}>
          <Ionicons
            name={item.checked ? 'checkbox' : 'square-outline'}
            size={24}
            color={item.checked ? c.success : c.textSecondary}
          />
          {item.ingredientId ? (
            <IngredientTile
              id={item.ingredientId}
              ingredient={ingredientById.get(item.ingredientId)}
              style={{ opacity: item.checked ? 0.45 : 1 }}
            />
          ) : null}
          <View style={styles.rowText}>
            <T
              color={item.checked ? c.textSecondary : c.text}
              style={item.checked ? styles.struck : undefined}
              numberOfLines={2}>
              {name}
            </T>
            {recipe ? (
              <T variant="caption" numberOfLines={1}>
                {t('shopping.forRecipe', { title: splitTitle(loc(recipe.title)).name })}
              </T>
            ) : null}
          </View>
        </Pressable>
        <IconButton
          icon="trash-outline"
          size={20}
          color={c.textSecondary}
          label={t('shopping.removeLabel', { name })}
          onPress={() => say(t('shopping.removed', { name }), remove(item.id))}
        />
      </View>
    );
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <ScreenHeader title={t('tabs.shopping')} />
      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          placeholder={t('shopping.placeholder')}
          placeholderTextColor={c.textSecondary}
          returnKeyType="done"
          submitBehavior="submit"
          accessibilityLabel={t('shopping.placeholder')}
          style={[styles.input, { backgroundColor: c.backgroundElement, color: c.text }]}
        />
        <PressableScale
          onPress={submit}
          disabled={!text.trim()}
          accessibilityRole="button"
          accessibilityLabel={t('shopping.addLabel')}
          accessibilityState={{ disabled: !text.trim() }}
          style={[styles.addBtn, { backgroundColor: text.trim() ? c.primary : c.backgroundSelected }]}>
          <Ionicons name="add" size={26} color={text.trim() ? c.primaryText : c.textSecondary} />
        </PressableScale>
      </View>

      <FlatList
        style={styles.flex}
        data={rows}
        keyExtractor={(i) => (i === BOUGHT ? i : i.id)}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.listContent, !rows.length && styles.grow]}
        ListEmptyComponent={
          <EmptyState
            icon="cart-outline"
            title={t('shopping.emptyTitle')}
            text={t('shopping.emptyText')}
            action={
              <Button
                title={t('shopping.emptyAction')}
                icon="basket-outline"
                variant="secondary"
                onPress={() => router.navigate('/')}
                style={{ marginTop: Spacing.two }}
              />
            }
          />
        }
      />
      {forFridge ? (
        <View style={[styles.footer, { borderTopColor: c.border }]}>
          <Button title={t('shopping.moveToPantry')} icon="basket-outline" onPress={() => say(t('shopping.moved', { count: bought.filter((i) => i.ingredientId).length }), moveCheckedToPantry())} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inputRow: { flexDirection: 'row', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  input: { flex: 1, fontSize: 16, paddingHorizontal: Spacing.three, minHeight: 52, borderRadius: Radius.md },
  addBtn: { width: 52, height: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.six },
  grow: { flexGrow: 1, justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.two,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46 },
  rowText: { flex: 1 },
  struck: { textDecorationLine: 'line-through' },
  clear: { minHeight: 32, justifyContent: 'center' },
  clearText: { fontSize: 15, fontWeight: '700' },
  footer: { paddingHorizontal: Spacing.three, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
