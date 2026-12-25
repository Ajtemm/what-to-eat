import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { IngredientImage } from '@/components/ingredient-image';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { capitalize } from '@/lib/text';
import type { Ingredient } from '@/types';

const GAP = 10;
const PHOTO = 64;

/** Ingredients to tick, three in a row on a phone. A ticked one turns green all over, so a glance is enough. */
export function IngredientGrid({ items, selected, onToggle }: { items: Ingredient[]; selected: Set<string>; onToggle: (id: string) => void }) {
  const { width } = useWindowDimensions();
  const room = Math.min(width, MaxContentWidth) - 2 * Spacing.three;
  const columns = Math.max(3, Math.floor(room / 130));
  const size = Math.floor((room - GAP * (columns - 1)) / columns);
  return (
    <View style={styles.grid}>
      {items.map((i) => (
        <Tile key={i.id} ingredient={i} width={size} on={selected.has(i.id)} onToggle={onToggle} />
      ))}
    </View>
  );
}

const Tile = memo(function Tile({ ingredient, width, on, onToggle }: { ingredient: Ingredient; width: number; on: boolean; onToggle: (id: string) => void }) {
  const c = useTheme();
  const { loc } = useLang();
  const name = loc(ingredient.name);
  return (
    // Plain Pressable on purpose: dozens of these mount at once, and an animated box in each slows that down.
    <Pressable
      onPress={() => onToggle(ingredient.id)}
      accessibilityRole="checkbox"
      accessibilityLabel={name}
      aria-checked={on}
      style={({ pressed }) => [styles.tile, { width, backgroundColor: on ? c.success : c.backgroundElement }, pressed && styles.pressed]}>
      <View style={styles.photo}>
        <IngredientImage id={ingredient.id} category={ingredient.category} size={PHOTO} />
      </View>
      <Text numberOfLines={2} style={[styles.name, { color: on ? c.successText : c.text }]}>
        {capitalize(name)}
      </Text>
      {on ? (
        <View style={[styles.tick, { backgroundColor: c.successText }]}>
          <Ionicons name="checkmark-sharp" size={15} color={c.success} />
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { alignItems: 'center', minHeight: 130, borderRadius: 20, paddingTop: 14, paddingBottom: 10, paddingHorizontal: 6 },
  pressed: { transform: [{ scale: 0.97 }] },
  photo: { height: PHOTO, justifyContent: 'center' },
  // Two lines always fit, so every tile is the same height.
  name: { marginTop: 8, fontSize: 14, lineHeight: 17, fontWeight: '600', textAlign: 'center' },
  tick: { position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
