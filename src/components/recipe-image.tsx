import { Image } from 'expo-image';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { RecipeCategory } from '@/types';

const EMOJI: Record<RecipeCategory, string> = {
  breakfast: '🍳',
  main: '🍲',
  soup: '🥣',
  salad: '🥗',
  side: '🥔',
  dessert: '🍰',
  snack: '🥨',
  bread: '🥖',
  drink: '🥤',
};

/**
 * Recipe photo with an emoji placeholder when there is no image.
 * `style` sizes the box (width/height); the image always fills it.
 */
export function RecipeImage({
  uri,
  category,
  style,
}: {
  uri: string | null;
  category: RecipeCategory;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: uri ? c.backgroundElement : c.primarySoft }, style]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} cachePolicy="disk" />
      ) : (
        <Text style={styles.emoji}>{EMOJI[category] ?? '🍽️'}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', height: '100%', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 44 },
});
