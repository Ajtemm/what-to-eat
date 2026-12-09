import { Image } from 'expo-image';
import { useState } from 'react';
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
  // Track which URL finished loading, so a recycled cell with a new URL shows the placeholder again.
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const showEmoji = !uri || loadedUri !== uri;
  return (
    <View style={[styles.box, { backgroundColor: c.primarySoft }, style]}>
      {/* Emoji sits underneath: it is the placeholder while the photo loads (or if it fails). */}
      {showEmoji ? (
        <Text style={[styles.emoji, uri ? styles.emojiLoading : null]} accessible={false}>
          {EMOJI[category] ?? '🍽️'}
        </Text>
      ) : null}
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          cachePolicy="disk"
          onLoad={() => setLoadedUri(uri)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', height: '100%', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 44 },
  emojiLoading: { opacity: 0.5 },
});
