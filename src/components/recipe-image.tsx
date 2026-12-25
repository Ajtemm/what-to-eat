import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { IconName } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { thumbUrl } from '@/lib/image-url';
import type { RecipeCategory } from '@/types';

const ICON: Record<RecipeCategory, IconName> = {
  breakfast: 'cafe-outline',
  main: 'restaurant-outline',
  soup: 'restaurant-outline',
  salad: 'leaf-outline',
  side: 'restaurant-outline',
  dessert: 'ice-cream-outline',
  snack: 'pizza-outline',
  bread: 'restaurant-outline',
  drink: 'wine-outline',
};

/**
 * Recipe photo. While it loads there is only a calm tint; an icon stands in when there is no photo or it can't be loaded.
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
  const [failed, setFailed] = useState<string | null>(null);
  const thumb = uri && noThumb !== uri ? thumbUrl(uri) : uri;
  return (
    <View style={[styles.box, { backgroundColor: c.shelf }, style]}>
      {!uri || failed === uri ? <Ionicons name={ICON[category] ?? 'restaurant-outline'} size={34} color={c.textSecondary} style={styles.icon} /> : null}
      {uri ? (
        <Image
          source={{ uri: small && thumb ? thumb : uri }}
          placeholder={!small && thumb !== uri ? { uri: thumb ?? undefined } : undefined}
          placeholderContentFit="cover"
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={{ duration: 200, skipOnCacheHit: 'all' }}
          cachePolicy="memory-disk"
          onError={() => (small && thumb !== uri ? setNoThumb(uri) : setFailed(uri))}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', height: '100%', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  icon: { opacity: 0.6 },
});
