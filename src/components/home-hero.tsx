import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RecipeImage } from '@/components/recipe-image';
import { HeartIcon } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import type { MatchResult } from '@/lib/matching';
import { splitTitle } from '@/lib/text';
import { useCatalog } from '@/store/catalog';
import { useFavorites, useIsFavorite } from '@/store/favorites';

const scrim = require('@/assets/images/scrim.png');
const scrimTop = require('@/assets/images/scrim-top.png');

/** How far the page below slides over the bottom of the photo. */
export const HERO_OVERLAP = 28;
export const heroHeight = (windowHeight: number) => Math.round(Math.min(520, Math.max(360, windowHeight * 0.54)));
/** Shorter, so the first shelves of the fridge show below it. */
export const welcomeHeight = (windowHeight: number) => Math.round(Math.min(400, Math.max(270, windowHeight * 0.4)));

/** Clock and battery over the photo: white on the photo, then the theme's own colors once it has scrolled away. */
export function HeroStatusBar({ past }: { past: boolean }) {
  const c = useTheme();
  const dark = useIsDark();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  return (
    <>
      {focused ? <StatusBar style={past && !dark ? 'dark' : 'light'} /> : null}
      {past ? <View pointerEvents="none" style={[styles.clock, { height: insets.top, backgroundColor: c.background }]} /> : null}
    </>
  );
}

/**
 * The answer to "what should I eat?": a few dishes as photos from edge to edge. Swipe for the next one.
 * `showStatus` says what you have or lack; without it (empty fridge) the dishes are just ideas.
 */
export function HomeHero({ title, dishes, height, showStatus }: { title: string; dishes: MatchResult[]; height: number; showStatus?: boolean }) {
  const { t } = useLang();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const shown = Math.min(index, dishes.length - 1);

  return (
    <View style={{ height }}>
      <ScrollView
        horizontal
        pagingEnabled
        scrollEnabled={dishes.length > 1}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={64}
        onScroll={(e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / width);
          if (i !== index && i >= 0 && i < dishes.length) setIndex(i);
        }}>
        {dishes.map((m, i) => (
          // Photos load one page ahead, not all at once.
          <Slide key={m.recipe.id} match={m} width={width} height={height} load={Math.abs(i - shown) <= 1} showStatus={showStatus} />
        ))}
      </ScrollView>

      <Image source={scrimTop} style={[styles.scrimTop, { height: insets.top + 130 }]} contentFit="fill" pointerEvents="none" />
      <View pointerEvents="box-none" style={[styles.top, { top: insets.top + Spacing.three }]}>
        <Text accessibilityRole="header" style={styles.question}>
          {title}
        </Text>
        <Pressable
          onPress={() => router.push('/settings')}
          accessibilityRole="button"
          accessibilityLabel={t('actions.settings')}
          hitSlop={10}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <Ionicons name="settings-outline" size={24} color="#FFFFFF" />
        </Pressable>
      </View>

      {dishes.length > 1 ? (
        <View pointerEvents="none" style={styles.dots}>
          {dishes.map((m, i) => (
            <View key={m.recipe.id} style={[styles.dot, i === shown && styles.dotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Slide({ match, width, height, load, showStatus }: { match: MatchResult; width: number; height: number; load: boolean; showStatus?: boolean }) {
  const { t, loc } = useLang();
  const { ingredientById } = useCatalog();
  const { recipe, toBuy, substituted } = match;
  const title = loc(recipe.title);
  // "Rapi pita (akadska pita od krompira…)": the explanation can wait for the recipe itself.
  const { name } = splitTitle(title);
  const names = toBuy.map((id) => loc(ingredientById.get(id)?.name) || id);
  const status = names.length === 1 ? t('missing.one', { name: names[0] }) : names.length ? t(names.length > 2 ? 'missing.several' : 'missing.many', { n: names.length, names: names.join(', ') }) : substituted.length ? t('home.withSwap') : t('home.haveAll');
  const facts = `${t('minutes', { count: recipe.timeMin })}, ${t(`difficulty.${recipe.difficulty}`).toLowerCase()}`;
  return (
    <View style={{ width, height }}>
      <Pressable
        onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
        accessibilityRole="button"
        accessibilityLabel={[title, showStatus && status, facts].filter(Boolean).join('. ')}
        style={styles.fill}>
        <RecipeImage uri={load ? recipe.imageUrl : null} category={recipe.category} style={styles.photo} />
        <Image source={scrim} style={styles.scrim} contentFit="fill" />
        <View style={styles.text}>
          <Text numberOfLines={3} style={[styles.dish, name.length > 24 && styles.dishLong]}>
            {name}
          </Text>
          {showStatus ? (
            <View style={styles.status}>
              <Ionicons name={names.length ? 'cart' : 'checkmark-circle'} size={18} color={names.length ? '#FFD08A' : '#8FE3B4'} />
              <Text numberOfLines={1} style={styles.statusText}>
                {status}
              </Text>
            </View>
          ) : null}
          <Text style={styles.facts}>{facts}</Text>
        </View>
      </Pressable>
      <Heart id={recipe.id} />
    </View>
  );
}

function Heart({ id }: { id: string }) {
  const c = useTheme();
  const { t } = useLang();
  const fav = useIsFavorite(id);
  return (
    <Pressable
      onPress={() => useFavorites.getState().toggle(id)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={fav ? t('card.removeFavorite') : t('card.addFavorite')}
      style={[styles.heart, { backgroundColor: c.background }]}>
      <HeartIcon fav={fav} size={24} color={fav ? c.primary : c.text} />
    </Pressable>
  );
}

const BOTTOM = HERO_OVERLAP + 34;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Dark in both themes: the white text stays readable while the photo loads, or offline.
  photo: { backgroundColor: '#17402E' },
  clock: { position: 'absolute', top: 0, left: 0, right: 0 },
  scrimTop: { position: 'absolute', top: 0, left: 0, right: 0 },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '72%' },
  top: { position: 'absolute', left: Spacing.three, right: Spacing.three, flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  question: { flex: 1, fontFamily: Fonts.displayMedium, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, color: '#FFFFFF' },
  text: { position: 'absolute', left: Spacing.three, right: 84, bottom: BOTTOM },
  dish: { fontFamily: Fonts.display, fontSize: 38, lineHeight: 40, letterSpacing: -1, color: '#FFFFFF', marginBottom: 10 },
  dishLong: { fontSize: 29, lineHeight: 32, letterSpacing: -0.6 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusText: { flexShrink: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: '#FFFFFF' },
  facts: { fontSize: 15, lineHeight: 21, color: '#FFFFFF' },
  heart: { position: 'absolute', right: Spacing.three, bottom: BOTTOM, width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', left: Spacing.three, bottom: HERO_OVERLAP + 14, flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: Radius.pill, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotOn: { width: 22, backgroundColor: '#FFFFFF' },
});
