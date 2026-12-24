import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IngredientImage } from '@/components/ingredient-image';
import { PressableScale } from '@/components/ui';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { useCatalog } from '@/store/catalog';

/** Everything you have, latest first, in one row that slides sideways. Tap to change what's there. */
export function FridgeStrip({ ids, onPress }: { ids: string[]; onPress: () => void }) {
  const c = useTheme();
  const { t, loc } = useLang();
  const { ingredientById } = useCatalog();
  const items = [...ids].reverse().map((id) => ({ id, name: loc(ingredientById.get(id)?.name) || id, category: ingredientById.get(id)?.category }));
  return (
    <View style={[styles.strip, { backgroundColor: c.backgroundElement }]}>
      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={t('home.addIngredients')} style={styles.add}>
        <View style={styles.stand}>
          <View style={[styles.plus, { backgroundColor: c.primary }]}>
            <Ionicons name="add" size={26} color={c.primaryText} />
          </View>
        </View>
        <Text style={[styles.addText, { color: c.primary }]}>{t('home.add')}</Text>
      </PressableScale>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.items}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${t('home.myFridge')}: ${items.map((i) => i.name).join(', ')}`}
          style={styles.row}>
          {items.map((i) => (
            <View key={i.id} style={styles.item}>
              <View style={styles.stand}>
                <IngredientImage id={i.id} category={i.category} size={48} />
              </View>
              <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
                {i.name.charAt(0).toUpperCase() + i.name.slice(1)}
              </Text>
            </View>
          ))}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const STAND = 52;

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', borderRadius: 20, paddingVertical: 12, overflow: 'hidden' },
  stand: { height: STAND, alignItems: 'center', justifyContent: 'center' },
  add: { width: 76, alignItems: 'center' },
  plus: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: Fonts.displayMedium, fontSize: 14, lineHeight: 18, marginTop: 4 },
  items: { paddingRight: Spacing.two },
  row: { flexDirection: 'row' },
  item: { width: 68, alignItems: 'center' },
  name: { fontSize: 13, lineHeight: 18, marginTop: 4, paddingHorizontal: 2 },
});
