import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';

import { PhotoViewer } from '@/components/photo-viewer';
import { RecipeImage } from '@/components/recipe-image';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { openVideo, videoThumb } from '@/lib/video';
import type { Recipe } from '@/types';

export const GALLERY_HEIGHT = 300;
const scrimTop = require('@/assets/images/scrim-top.png');

/** The dish and how it's made: swipe the big photo or tap a small one. The video is the last tile. */
export function RecipeGallery({ recipe }: { recipe: Recipe }) {
  const c = useTheme();
  const { t } = useLang();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const photos: (string | null)[] = [recipe.imageUrl, ...(recipe.gallery ?? [])];
  const { video } = recipe;
  /** The photo shown over the whole screen, if any. */
  const [open, setOpen] = useState<number | null>(null);

  const show = (i: number, animated = true) => {
    setIndex(i);
    scroller.current?.scrollTo({ x: i * width, animated });
  };

  return (
    <View>
      <View style={{ height: GALLERY_HEIGHT }}>
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          scrollEnabled={photos.length > 1}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={64}
          onScroll={(e) => {
            const i = Math.round(e.nativeEvent.contentOffset.x / width);
            if (i !== index && i >= 0 && i < photos.length) setIndex(i);
          }}>
          {photos.map((uri, i) => (
            <Pressable
              key={uri ?? i}
              disabled={!uri}
              onPress={() => setOpen(i)}
              accessibilityRole="imagebutton"
              accessibilityLabel={uri ? t('recipe.enlarge') : undefined}>
              <RecipeImage uri={uri} category={recipe.category} style={{ width, height: GALLERY_HEIGHT }} />
            </Pressable>
          ))}
        </ScrollView>
        {photos[index] ? (
          <View pointerEvents="none" style={styles.expand}>
            <Ionicons name="expand" size={18} color="#FFFFFF" />
          </View>
        ) : null}
        <Image source={scrimTop} style={styles.scrim} contentFit="fill" pointerEvents="none" />
      </View>

      {photos.length > 1 || video ? (
        <View style={styles.thumbs}>
          {photos.length > 1
            ? photos.map((uri, i) => (
                <Pressable
                  key={uri ?? i}
                  onPress={() => show(i)}
                  accessibilityRole="button"
                  accessibilityLabel={t('recipe.photo', { n: i + 1 })}
                  accessibilityState={{ selected: i === index }}
                  style={[styles.thumb, { borderColor: i === index ? c.primary : 'transparent' }]}>
                  <RecipeImage uri={uri} category={recipe.category} small />
                </Pressable>
              ))
            : null}
          {video && photos.length > 1 ? (
            <Pressable
              onPress={() => openVideo(video, c.background)}
              accessibilityRole="button"
              accessibilityLabel={t('recipe.watchVideo')}
              style={[styles.thumb, styles.video]}>
              <Image source={{ uri: videoThumb(video) }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <View style={styles.shade} />
              <View style={[styles.play, { backgroundColor: '#FFFFFF' }]}>
                <Ionicons name="play" size={16} color="#C93F17" style={styles.playIcon} />
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <PhotoViewer
        photos={photos.filter((p): p is string => Boolean(p))}
        // Without a main photo the full-screen list is one shorter than this one.
        index={open === null ? null : open - (photos[0] ? 0 : 1)}
        onClose={(i) => {
          setOpen(null);
          // A frame later: on web, closing puts the focus (and the scroll) back on the photo that was tapped.
          requestAnimationFrame(() => show(i + (photos[0] ? 0 : 1), false));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, height: 110 },
  expand: { position: 'absolute', right: 12, bottom: 12, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,18,13,0.55)' },
  thumbs: { flexDirection: 'row', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  thumb: { flex: 1, maxWidth: 110, height: 58, borderRadius: 12, borderWidth: 3, overflow: 'hidden' },
  video: { borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,18,13,0.35)' },
  play: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  playIcon: { marginLeft: 2 },
});
