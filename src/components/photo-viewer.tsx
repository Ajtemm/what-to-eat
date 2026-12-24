import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useLang } from '@/i18n';
import { thumbUrl } from '@/lib/image-url';

interface Size {
  width: number;
  height: number;
}

/** Photos over the whole screen: swipe between them, pinch or double tap to zoom. Closed while `index` is null. */
export function PhotoViewer({ photos, index, onClose }: { photos: string[]; index: number | null; onClose: (last: number) => void }) {
  if (index === null || !photos.length) return null;
  return <OpenViewer photos={photos} first={Math.min(index, photos.length - 1)} onClose={onClose} />;
}

function OpenViewer({ photos, first, onClose }: { photos: string[]; first: number; onClose: (last: number) => void }) {
  const { t } = useLang();
  const insets = useSafeAreaInsets();
  const scroller = useRef<ScrollViewInstance>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [current, setCurrent] = useState(first);
  // A zoomed photo is moved with the finger, so swiping to the next one waits until it's small again.
  const [zoomed, setZoomed] = useState(false);
  const close = () => onClose(current);

  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent backdropColor="#000000">
      <GestureHandlerRootView
        style={styles.root}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setSize({ width, height });
        }}>
        {size ? (
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            scrollEnabled={!zoomed && photos.length > 1}
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: first * size.width, y: 0 }}
            onLayout={() => scroller.current?.scrollTo({ x: current * size.width, animated: false })}
            scrollEventThrottle={64}
            onScroll={(e) => {
              const i = Math.round(e.nativeEvent.contentOffset.x / size.width);
              if (i !== current && i >= 0 && i < photos.length) setCurrent(i);
            }}>
            {photos.map((uri, i) => (
              <ZoomablePhoto key={uri} uri={uri} size={size} label={t('recipe.photo', { n: i + 1 })} onZoom={setZoomed} />
            ))}
          </ScrollView>
        ) : null}
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t('actions.close')}
          hitSlop={8}
          style={({ pressed }) => [styles.close, { top: insets.top + 8, opacity: pressed ? 0.7 : 1 }]}>
          <Ionicons name="close" size={26} color="#FFFFFF" />
        </Pressable>
        {photos.length > 1 && !zoomed ? (
          <View pointerEvents="none" style={[styles.count, { bottom: insets.bottom + 20 }]}>
            <Text style={styles.countText}>{t('recipe.photoOf', { n: current + 1, total: photos.length })}</Text>
          </View>
        ) : null}
      </GestureHandlerRootView>
    </Modal>
  );
}

const MAX_SCALE = 4;
const TAP_SCALE = 2.5;

function ZoomablePhoto({ uri, size, label, onZoom }: { uri: string; size: Size; label: string; onZoom: (on: boolean) => void }) {
  const { width, height } = size;
  const [zoomed, setZoomed] = useState(false);
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  /** Where the current gesture began. */
  const from = useSharedValue({ scale: 1, x: 0, y: 0 });
  /** Width / height of the photo, known once it loads. */
  const ratio = useSharedValue(width / height);

  const zoomChanged = (on: boolean) => {
    setZoomed(on);
    onZoom(on);
  };

  /** Keeps the photo's edges at the screen's edges, so it can't be dragged out of sight. */
  const limit = (value: number, axis: 'x' | 'y', s: number) => {
    'worklet';
    const fitWidth = Math.min(width, height * ratio.get());
    const shown = axis === 'x' ? fitWidth * s : (fitWidth / ratio.get()) * s;
    const room = Math.max(0, (shown - (axis === 'x' ? width : height)) / 2);
    return Math.min(room, Math.max(-room, value));
  };

  const pinch = usePinchGesture({
    onActivate: () => {
      'worklet';
      from.set({ scale: scale.get(), x: x.get(), y: y.get() });
      scheduleOnRN(zoomChanged, true);
    },
    onUpdate: (e) => {
      'worklet';
      const start = from.get();
      const s = Math.min(MAX_SCALE, Math.max(1, start.scale * e.scale));
      const fx = e.focalX - width / 2;
      const fy = e.focalY - height / 2;
      scale.set(s);
      // The spot between the fingers stays between the fingers.
      x.set(limit(fx - ((fx - start.x) * s) / start.scale, 'x', s));
      y.set(limit(fy - ((fy - start.y) * s) / start.scale, 'y', s));
    },
    onDeactivate: () => {
      'worklet';
      if (scale.get() > 1.05) return;
      scale.set(withTiming(1, { duration: 150 }));
      x.set(withTiming(0, { duration: 150 }));
      y.set(withTiming(0, { duration: 150 }));
      scheduleOnRN(zoomChanged, false);
    },
  });

  const pan = usePanGesture({
    enabled: zoomed,
    maxPointers: 1,
    onActivate: () => {
      'worklet';
      from.set({ scale: scale.get(), x: x.get(), y: y.get() });
    },
    onUpdate: (e) => {
      'worklet';
      const start = from.get();
      x.set(limit(start.x + e.translationX, 'x', scale.get()));
      y.set(limit(start.y + e.translationY, 'y', scale.get()));
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: (e) => {
      'worklet';
      const zoomIn = scale.get() <= 1.05;
      const s = zoomIn ? TAP_SCALE : 1;
      const fx = e.x - width / 2;
      const fy = e.y - height / 2;
      scale.set(withTiming(s, { duration: 220 }));
      x.set(withTiming(zoomIn ? limit(fx - fx * s, 'x', s) : 0, { duration: 220 }));
      y.set(withTiming(zoomIn ? limit(fy - fy * s, 'y', s) : 0, { duration: 220 }));
      scheduleOnRN(zoomChanged, zoomIn);
    },
  });

  const gesture = useSimultaneousGestures(pinch, pan, doubleTap);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }] }));
  const thumb = thumbUrl(uri);

  return (
    <GestureDetector gesture={gesture}>
      <View style={[size, styles.page]} collapsable={false}>
        <Animated.View style={[size, moved]}>
          <Image
            source={{ uri }}
            placeholder={thumb !== uri ? { uri: thumb } : undefined}
            placeholderContentFit="contain"
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            // Full resolution, so a zoomed photo stays sharp.
            allowDownscaling={false}
            cachePolicy="memory-disk"
            accessible
            accessibilityLabel={label}
            onLoad={(e) => {
              if (e.source.width && e.source.height) ratio.set(e.source.width / e.source.height);
            }}
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  page: { overflow: 'hidden' },
  close: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(40,40,40,0.75)',
  },
  count: { position: 'absolute', alignSelf: 'center', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: 'rgba(40,40,40,0.75)' },
  countText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
