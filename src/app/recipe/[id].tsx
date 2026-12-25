import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IngredientList } from '@/components/ingredient-list';
import { MissingBar } from '@/components/missing-bar';
import { GALLERY_HEIGHT, RecipeGallery } from '@/components/recipe-gallery';
import { Button, Chip, EmptyState, HeartIcon, PressableScale, SectionHeader, T } from '@/components/ui';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useRecipeStatus } from '@/hooks/use-recipe-status';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { confirmAction } from '@/lib/confirm';
import { openVideo, searchVideo, videoThumb } from '@/lib/video';
import { useCatalog } from '@/store/catalog';
import { useCooking } from '@/store/cooking';
import { useFavorites, useIsFavorite } from '@/store/favorites';
import { useUserRecipes } from '@/store/userRecipes';
import type { Recipe } from '@/types';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recipeById } = useCatalog();
  const { t } = useLang();
  const c = useTheme();
  const recipe = id ? recipeById.get(id) : undefined;
  if (recipe) return <RecipeDetail recipe={recipe} />;
  return (
    <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
      <EmptyState
        icon="help-circle-outline"
        title={t('recipe.notFound')}
        text={t('recipe.notFoundText')}
        action={<Button title={t('recipe.goBack')} variant="secondary" onPress={goBack} />}
      />
    </View>
  );
}

function RecipeDetail({ recipe }: { recipe: Recipe }) {
  const c = useTheme();
  const { t, loc, locList } = useLang();
  const insets = useSafeAreaInsets();
  const { toBuy } = useRecipeStatus(recipe);
  const fav = useIsFavorite(recipe.id);
  const dark = useIsDark();
  const [servings, setServings] = useState(() => useCooking.getState().progress[recipe.id]?.servings ?? recipe.servings);
  const stoppedAt = useCooking((s) => s.progress[recipe.id]?.step ?? 0);
  // Once the photo has scrolled away, a solid bar keeps the buttons and the clock readable.
  const [pastPhoto, setPastPhoto] = useState(false);
  const barHeight = insets.top + 60;
  const steps = locList(recipe.steps);
  const title = loc(recipe.title);

  const confirmDelete = () =>
    confirmAction({
      title: t('recipe.deleteTitle'),
      message: t('recipe.deleteMessage', { title }),
      cancel: t('actions.cancel'),
      confirm: t('actions.delete'),
      onConfirm: () => {
        useUserRecipes.getState().remove(recipe.id);
        goBack();
      },
    });

  const facts = [
    { value: t('minutes', { count: recipe.timeMin }), label: t('recipe.total') },
    { value: t(`difficulty.${recipe.difficulty}`), label: t('recipe.difficultyWord') },
    { value: String(servings), label: t('recipe.servingsWord', { count: servings }) },
  ];

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <StatusBar style={pastPhoto && !dark ? 'dark' : 'light'} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: Spacing.four }}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > GALLERY_HEIGHT - barHeight;
          if (past !== pastPhoto) setPastPhoto(past);
        }}>
        <RecipeGallery recipe={recipe} />

        <View style={styles.body}>
          <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
            {title}
          </Text>

          <View style={styles.facts}>
            {facts.map((f) => (
              <View key={f.label} style={styles.flex} accessible accessibilityLabel={`${f.value} ${f.label}`}>
                <Text style={[styles.factValue, { color: c.text }]}>{f.value}</Text>
                <T variant="small">{f.label}</T>
              </View>
            ))}
          </View>

          {toBuy.length ? (
            <MissingBar ids={toBuy} recipeId={recipe.id} />
          ) : (
            <View style={[styles.haveAll, { backgroundColor: c.successSoft }]}>
              <Ionicons name="checkmark-circle" size={22} color={c.success} />
              <T color={c.success} style={styles.bold}>
                {t('recipe.haveAll')}
              </T>
            </View>
          )}

          {/* With process photos the video is already the last small picture on top. */}
          {recipe.video && recipe.gallery?.length ? null : <VideoRow recipe={recipe} />}

          <SectionHeader
            title={t('recipe.ingredients')}
            action={<Servings value={servings} onChange={setServings} />}
          />
          <IngredientList recipe={recipe} factor={servings / recipe.servings} />

          <SectionHeader title={t('recipe.steps')} />
          {steps.length === 0 ? <T variant="small">{t('recipe.noSteps')}</T> : null}
          {steps.map((step, i) => (
            <View key={i} style={styles.step} accessible accessibilityLabel={`${t('recipe.stepNumber', { n: i + 1 })}. ${step}`}>
              <Text style={[styles.stepNum, { color: c.success }]}>{i + 1}</Text>
              <T style={styles.flex}>{step}</T>
            </View>
          ))}

          <View style={styles.tags}>
            <Chip small label={t(`category.${recipe.category}`)} />
            <Chip small label={t(`cuisine.${recipe.cuisine}`, { defaultValue: recipe.cuisine })} />
            {recipe.tags.map((tag) => (
              <Chip key={tag} small label={t(`tag.${tag}`)} />
            ))}
          </View>
          {recipe.imageCredit ? <T variant="caption">{recipe.imageCredit}</T> : null}
          {recipe.gallery?.length && recipe.video ? (
            <T variant="caption">{t('recipe.galleryCredit', { channel: recipe.video.channel })}</T>
          ) : null}

          {recipe.source === 'user' ? (
            <View style={styles.userActions}>
              <Button
                title={t('actions.edit')}
                icon="create-outline"
                variant="secondary"
                style={styles.flexButton}
                onPress={() => router.push({ pathname: '/my-recipe/edit', params: { id: recipe.id } })}
              />
              <Button title={t('actions.delete')} icon="trash-outline" variant="danger" style={styles.flexButton} onPress={confirmDelete} />
            </View>
          ) : null}
        </View>
      </ScrollView>

      {pastPhoto ? (
        <View style={[styles.bar, { height: barHeight, paddingTop: insets.top, backgroundColor: c.background, borderBottomColor: c.border }]}>
          <Text numberOfLines={1} style={[styles.barTitle, { color: c.text }]}>
            {title}
          </Text>
        </View>
      ) : null}
      <RoundButton icon="arrow-back" label={t('recipe.goBack')} onPress={goBack} style={{ top: insets.top + 8, left: 16 }} />
      <Pressable
        onPress={() => useFavorites.getState().toggle(recipe.id)}
        accessibilityRole="button"
        accessibilityLabel={fav ? t('card.removeFavorite') : t('card.addFavorite')}
        hitSlop={8}
        style={[styles.round, { top: insets.top + 8, right: 16, backgroundColor: c.background }]}>
        <HeartIcon fav={fav} size={22} color={fav ? c.primary : c.text} />
      </Pressable>

      {steps.length ? (
        <View style={[styles.footer, { backgroundColor: c.background, borderTopColor: c.border, paddingBottom: insets.bottom + Spacing.three }]}>
          <Button
            title={stoppedAt ? t('recipe.resume', { n: stoppedAt + 1 }) : t('recipe.cook')}
            icon="play"
            onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings) } })}
            style={styles.cookButton}
          />
        </View>
      ) : null}
    </View>
  );
}

function RoundButton({ icon, label, onPress, style }: { icon: 'arrow-back'; label: string; onPress: () => void; style: object }) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={[styles.round, { backgroundColor: c.background }, style]}>
      <Ionicons name={icon} size={22} color={c.text} />
    </Pressable>
  );
}

/** The video of this dish, or a YouTube search when we don't have one. */
function VideoRow({ recipe }: { recipe: Recipe }) {
  const c = useTheme();
  const { t, loc } = useLang();
  const { video } = recipe;
  const title = video ? t('recipe.watchVideo') : t('recipe.findVideo');
  const text = video ? video.channel : t('recipe.findVideoHint');
  return (
    <PressableScale
      onPress={() =>
        video ? openVideo(video, c.background) : searchVideo(t('recipe.videoQuery', { title: loc(recipe.title) }), c.background)
      }
      accessibilityRole="link"
      accessibilityLabel={`${title}. ${text}`}
      style={[styles.videoRow, { backgroundColor: c.backgroundElement }]}>
      <View style={[styles.videoThumb, { backgroundColor: c.backgroundSelected }]}>
        {video ? <Image source={{ uri: videoThumb(video) }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        <View style={[styles.play, { backgroundColor: c.primary }]}>
          <Ionicons name={video ? 'play' : 'search'} size={16} color={c.primaryText} style={video ? styles.playIcon : undefined} />
        </View>
      </View>
      <View style={styles.flex}>
        <T style={styles.bold}>{title}</T>
        <T variant="small" numberOfLines={1}>
          {text}
        </T>
      </View>
    </PressableScale>
  );
}

function Servings({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const c = useTheme();
  const { t } = useLang();
  const button = (icon: 'remove' | 'add', next: number, label: string) => {
    const disabled = next < 1 || next > 24;
    return (
      <Pressable
        onPress={() => onChange(next)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        hitSlop={4}
        style={({ pressed }) => [styles.stepperButton, { backgroundColor: c.background, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }]}>
        <Ionicons name={icon} size={20} color={c.text} />
      </Pressable>
    );
  };
  return (
    <View style={[styles.stepper, { backgroundColor: c.backgroundElement }]}>
      {button('remove', value - 1, t('recipe.fewer'))}
      <T style={styles.stepperText}>{t('servings', { count: value })}</T>
      {button('add', value + 1, t('recipe.moreServings'))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { justifyContent: 'center' },
  bold: { fontWeight: '600' },
  body: { padding: Spacing.three, gap: Spacing.two, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  title: { fontFamily: Fonts.display, fontSize: 29, lineHeight: 32, letterSpacing: -0.6 },
  facts: { flexDirection: 'row', gap: Spacing.two, marginVertical: Spacing.one },
  factValue: { fontFamily: Fonts.display, fontSize: 20, lineHeight: 26 },
  haveAll: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: Radius.md, paddingHorizontal: 14, minHeight: 52 },
  videoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: Radius.md, padding: 6 },
  videoThumb: { width: 84, height: 52, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  play: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  playIcon: { marginLeft: 2 },
  step: { flexDirection: 'row', gap: 14, marginBottom: Spacing.three },
  stepNum: { width: 22, fontFamily: Fonts.display, fontSize: 21, lineHeight: 25 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.two },
  userActions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.three },
  flexButton: { minWidth: 140 },
  round: { position: 'absolute', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, justifyContent: 'center', paddingHorizontal: 70, borderBottomWidth: StyleSheet.hairlineWidth },
  barTitle: { fontFamily: Fonts.displayMedium, fontSize: 18, textAlign: 'center' },
  footer: { paddingHorizontal: Spacing.three, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  cookButton: { minHeight: 56, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 4 },
  stepperButton: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  stepperText: { minWidth: 86, textAlign: 'center', fontSize: 15, fontWeight: '600' },
});
