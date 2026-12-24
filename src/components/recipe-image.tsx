import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { thumbUrl } from '@/lib/image-url';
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
 * `small` loads the light copy (lists). A big photo shows that copy first, so it's never empty on opening.
 */
export function RecipeImage({
  uri,
  category,
  style,
  small,
}: {
  uri: string | null;
  category: RecipeCategory;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const c = useTheme();
  // Set when the light copy can't be loaded: then the original is used.
  const [noThumb, setNoThumb] = useState<string | null>(null);
  const thumb = uri && noThumb !== uri ? thumbUrl(uri) : uri;
  return (
    <View style={[styles.box, { backgroundColor: c.shelf }, style]}>
      {/* Emoji sits underneath: it is the placeholder while the photo loads (or if it fails). */}
      <Text style={[styles.emoji, uri ? styles.emojiLoading : null]} accessible={false}>
        {EMOJI[category] ?? '🍽️'}
      </Text>
      {uri ? (
        <Image
          source={{ uri: small && thumb ? thumb : uri }}
          placeholder={!small && thumb !== uri ? { uri: thumb ?? undefined } : undefined}
          placeholderContentFit="cover"
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={{ duration: 200, skipOnCacheHit: 'all' }}
          cachePolicy="memory-disk"
          onError={small && thumb !== uri ? () => setNoThumb(uri) : undefined}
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
