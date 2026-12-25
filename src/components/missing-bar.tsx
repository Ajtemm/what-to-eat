import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useAddToList } from '@/hooks/use-add-to-list';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { useCatalog } from '@/store/catalog';
import { useShopping } from '@/store/shopping';

/** "Only missing butter" with one tap to put it on the shopping list. */
export function MissingBar({ ids, recipeId }: { ids: string[]; recipeId: string }) {
  const c = useTheme();
  const { t, loc } = useLang();
  const { ingredientById } = useCatalog();
  const addToList = useAddToList();
  const onList = useShopping((s) => ids.every((id) => s.items.some((i) => !i.checked && i.ingredientId === id)));
  const names = ids.map((id) => loc(ingredientById.get(id)?.name) || id);
  const text =
    names.length === 1
      ? t('missing.one', { name: names[0] })
      : names.length <= 3
        ? t('missing.many', { names: names.join(', ') })
        : t('missing.count', { count: names.length });
  return (
    <View style={[styles.bar, { backgroundColor: c.warningSoft }]}>
      <T color={c.warning} style={styles.text}>
        {text}
      </T>
      <PressableScale
        disabled={onList}
        onPress={() => addToList(ids, recipeId)}
        accessibilityRole="button"
        accessibilityLabel={onList ? t('missing.onList') : t('missing.toListLabel', { names: names.join(', ') })}
        accessibilityState={{ disabled: onList }}
        style={[styles.button, { backgroundColor: onList ? 'transparent' : c.primary }]}>
        <Ionicons name={onList ? 'checkmark' : 'cart'} size={16} color={onList ? c.success : c.primaryText} />
        <Text style={[styles.buttonText, { color: onList ? c.success : c.primaryText }]}>
          {onList ? t('missing.onList') : t('missing.toList')}
        </Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radius.md,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
  },
  text: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  button: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 12 },
  buttonText: { fontSize: 14, fontWeight: '700' },
});
