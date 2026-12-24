import { Image } from 'expo-image';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { ingredientImages } from '@/lib/ingredient-images';
import type { Ingredient, IngredientCategory } from '@/types';

const EMOJI: Record<IngredientCategory, string> = {
  vegetables: '🥬',
  fruit: '🍎',
  meat: '🥩',
  fish: '🐟',
  dairy: '🧀',
  grains: '🌾',
  legumes: '🌱',
  nuts: '🥜',
  spices: '🌿',
  condiments: '🍯',
  other: '🧺',
};

/** Closer pictures for ingredients that have no photo. */
const EMOJI_BY_ID: Record<string, string> = {
  'sweet-potato': '🍠',
  cauliflower: '🥦',
  okra: '🌿',
  'parsley-root': '🌿',
  nettle: '🌿',
  sorrel: '🌿',
  quince: '🍐',
  plum: '🍑',
  'sour-cherry': '🍒',
  grapes: '🍇',
  'sour-milk': '🥛',
};

/** Cut-out photo of an ingredient; an emoji of its group when there is no photo. */
export function IngredientImage({ id, category, size }: { id: string; category?: IngredientCategory; size: number }) {
  const source = ingredientImages[id];
  if (!source) {
    return (
      <Text accessible={false} style={{ fontSize: size * 0.6, lineHeight: size * 0.82 }}>
        {EMOJI_BY_ID[id] ?? EMOJI[category ?? 'other']}
      </Text>
    );
  }
  return <Image source={source} style={{ width: size, height: size }} contentFit="contain" />;
}

/** The same photo on a small tinted square, for lists. */
export function IngredientTile({ ingredient, id, size = 42, style }: { ingredient?: Ingredient; id: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.29, backgroundColor: c.shelf }, style]}>
      <IngredientImage id={id} category={ingredient?.category} size={size * 0.76} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
});
