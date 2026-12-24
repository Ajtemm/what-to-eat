import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { IngredientTile } from '@/components/ingredient-image';
import { Button, EmptyState, IconButton, PressableScale, ScreenHeader, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { useCatalog } from '@/store/catalog';
import { useShopping, type ShoppingItem } from '@/store/shopping';

export default function ShoppingScreen() {
  const c = useTheme();
  const { t, loc } = useLang();
  const { ingredientById, recipeById } = useCatalog();
  const items = useShopping((s) => s.items);
  const addText = useShopping((s) => s.addText);
  const toggle = useShopping((s) => s.toggle);
  const remove = useShopping((s) => s.remove);
  const clearChecked = useShopping((s) => s.clearChecked);
  const moveCheckedToPantry = useShopping((s) => s.moveCheckedToPantry);
  const [text, setText] = useState('');

  // Unchecked first, bought at the bottom; stable within each group.
  const sorted = useMemo(() => [...items.filter((i) => !i.checked), ...items.filter((i) => i.checked)], [items]);
  const anyChecked = items.some((i) => i.checked);

  const nameOf = (i: ShoppingItem) =>
    (i.ingredientId ? loc(ingredientById.get(i.ingredientId)?.name) : '') || i.text || i.ingredientId || '';

  const submit = () => {
    if (!text.trim()) return;
    addText(text);
    setText('');
  };

  const renderItem = ({ item }: { item: ShoppingItem }) => {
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
                {t('shopping.forRecipe', { title: loc(recipe.title) })}
              </T>
            ) : null}
          </View>
        </Pressable>
        <IconButton
          icon="trash-outline"
          size={20}
          color={c.textSecondary}
          label={t('shopping.removeLabel', { name })}
          onPress={() => remove(item.id)}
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
        data={sorted}
        keyExtractor={(i) => i.id}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.listContent, !sorted.length && styles.grow]}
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
        ListFooterComponent={
          anyChecked ? (
            <View style={styles.actions}>
              <Button title={t('shopping.moveToPantry')} icon="basket-outline" onPress={moveCheckedToPantry} />
              <Button title={t('shopping.clearBought')} icon="trash-outline" variant="ghost" onPress={clearChecked} />
            </View>
          ) : undefined
        }
      />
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
  actions: { gap: Spacing.two, marginTop: Spacing.four },
});
