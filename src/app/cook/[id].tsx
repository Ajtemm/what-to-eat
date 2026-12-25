import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IngredientTile } from '@/components/ingredient-image';
import { IngredientList } from '@/components/ingredient-list';
import { KeepAwake } from '@/components/keep-awake';
import { PhotoViewer } from '@/components/photo-viewer';
import { RecipeImage } from '@/components/recipe-image';
import { Button, IconButton, PressableScale, T, type IconName } from '@/components/ui';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useRecipeStatus } from '@/hooks/use-recipe-status';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { capitalize } from '@/lib/text';
import { findStepTimers, formatClock, secondsLeft } from '@/lib/step-timers';
import { useCatalog } from '@/store/catalog';
import { useCooking } from '@/store/cooking';
import { usePantry } from '@/store/pantry';
import { timerId, useTimers } from '@/store/timers';
import type { Recipe } from '@/types';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function CookScreen() {
  const params = useLocalSearchParams<{ id: string; servings?: string; step?: string }>();
  const { recipeById } = useCatalog();
  const recipe = params.id ? recipeById.get(params.id) : undefined;
  const c = useTheme();
  const { t } = useLang();
  if (!recipe) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <T variant="subtitle">{t('recipe.notFound')}</T>
        <Button title={t('recipe.goBack')} variant="secondary" onPress={close} />
      </View>
    );
  }
  const servings = Number(params.servings) || recipe.servings;
  return <Cooking key={`${recipe.id}:${params.step ?? ''}`} recipe={recipe} servings={servings} firstStep={params.step ? Number(params.step) || 0 : undefined} />;
}

/** Process photos spread over the steps; the finished dish belongs to the last one. */
function photoFor(recipe: Recipe, step: number, total: number): string | null {
  const g = recipe.gallery ?? [];
  if (!g.length || step === total - 1) return recipe.imageUrl;
  return g[Math.min(g.length - 1, Math.floor((step * g.length) / Math.max(1, total - 1)))];
}

function Cooking({ recipe, servings, firstStep }: { recipe: Recipe; servings: number; firstStep?: number }) {
  const c = useTheme();
  const { t, loc, locList } = useLang();
  const insets = useSafeAreaInsets();
  const steps = locList(recipe.steps);
  // Opened again after closing by accident, it goes on from the same step.
  const [step, setStepState] = useState(() =>
    Math.min(firstStep ?? useCooking.getState().progress[recipe.id]?.step ?? 0, Math.max(0, steps.length - 1)),
  );
  const setStep = (n: number) => {
    setStepState(n);
    useCooking.getState().save(recipe.id, n, servings);
  };
  const [listOpen, setListOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const { height } = useWindowDimensions();
  // A tall phone has room for a bigger photo; on a small one the text comes first.
  const photoHeight = height < 700 ? 150 : Math.round(Math.min(340, height * 0.32));

  if (finished) return <Finished recipe={recipe} />;

  const last = step === steps.length - 1;
  const text = steps[step] ?? '';
  const photo = photoFor(recipe, step, steps.length);
  const next = () => {
    if (!last) return setStep(step + 1);
    useTimers.getState().stopRecipe(recipe.id);
    useCooking.getState().finish(recipe.id);
    setFinished(true);
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.cook, paddingTop: insets.top + 8, paddingBottom: insets.bottom + Spacing.three }]}>
      <KeepAwake tag="cook" />
      <StatusBar style="light" />
      <View style={styles.column}>
        <View style={styles.topBar}>
          <RoundButton icon="close" label={t('cook.close')} onPress={close} />
          <Text numberOfLines={1} style={[styles.dish, { color: c.cookTextSoft }]}>
            {loc(recipe.title)}
          </Text>
          <RoundButton icon="list" label={t('cook.ingredients')} onPress={() => setListOpen(true)} />
        </View>

        <View style={styles.progress} accessible accessibilityRole="progressbar" accessibilityLabel={t('cook.stepOf', { n: step + 1, total: steps.length })}>
          {steps.map((_, i) => (
            <View key={i} style={[styles.bar, { backgroundColor: i <= step ? c.cookText : c.cookRaised }]} />
          ))}
        </View>

        <OtherTimers recipeId={recipe.id} step={step} onStep={setStep} />

        <ScrollView key={step} contentContainerStyle={styles.stepBody} showsVerticalScrollIndicator={false}>
          <Pressable
            disabled={!photo}
            onPress={() => setPhotoOpen(true)}
            accessibilityRole="imagebutton"
            accessibilityLabel={photo ? t('recipe.enlarge') : undefined}>
            <RecipeImage uri={photo} category={recipe.category} style={[styles.photo, { height: photoHeight }]} />
          </Pressable>
          <Text style={[styles.count, { color: c.cookTextSoft }]}>{t('cook.stepOf', { n: step + 1, total: steps.length })}</Text>
          <Text style={[styles.stepText, { color: c.cookText }]}>{text}</Text>
          <StepTimers recipeId={recipe.id} step={step} text={text} servings={servings} />
        </ScrollView>

        <View style={styles.actions}>
          {step > 0 ? <RoundButton big icon="arrow-back" label={t('cook.back')} onPress={() => setStep(step - 1)} /> : null}
          <PressableScaleFill onPress={next} title={last ? t('cook.finish') : t('cook.next')} />
        </View>
      </View>

      <PhotoViewer photos={photo ? [photo] : []} index={photoOpen ? 0 : null} onClose={() => setPhotoOpen(false)} />

      <Modal visible={listOpen} transparent animationType="slide" onRequestClose={() => setListOpen(false)} statusBarTranslucent>
        <View style={styles.sheetWrap}>
          <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={() => setListOpen(false)} accessibilityRole="button" accessibilityLabel={t('actions.close')} />
          <View style={[styles.sheet, { backgroundColor: c.background, paddingBottom: insets.bottom + Spacing.three }]}>
            <View style={styles.sheetHeader}>
              <T variant="subtitle">{t('cook.ingredients')}</T>
              <IconButton icon="close" label={t('actions.close')} onPress={() => setListOpen(false)} />
            </View>
            <ScrollView>
              <IngredientList recipe={recipe} factor={servings / recipe.servings} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function RoundButton({ icon, label, onPress, big }: { icon: IconName; label: string; onPress: () => void; big?: boolean }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [big ? styles.bigRound : styles.round, { backgroundColor: c.cookRaised, opacity: pressed ? 0.7 : 1 }]}>
      <Ionicons name={icon} size={big ? 26 : 24} color={c.cookText} />
    </Pressable>
  );
}

function PressableScaleFill({ title, onPress }: { title: string; onPress: () => void }) {
  const c = useTheme();
  return (
    <View style={styles.flex}>
      <PressableScale onPress={onPress} accessibilityRole="button" style={[styles.next, { backgroundColor: c.cookAction }]}>
        <Text style={[styles.nextText, { color: c.cookActionText }]}>{title}</Text>
      </PressableScale>
    </View>
  );
}

/** "Simmer for 5 minutes" becomes a button that starts five minutes. */
function StepTimers({ recipeId, step, text, servings }: { recipeId: string; step: number; text: string; servings: number }) {
  const c = useTheme();
  const { t } = useLang();
  const running = useTimers((s) => s.timers);
  const now = useNow(running.length > 0);
  const durations = findStepTimers(text);
  if (!durations.length) return null;
  const anyHere = running.some((x) => x.recipeId === recipeId && x.step === step);
  return (
    <View style={styles.timers}>
      {durations.map((seconds) => {
        const timer = running.find((x) => x.id === timerId(recipeId, step, seconds));
        const time = t('minutes', { count: Math.round(seconds / 60) });
        return (
          <View key={seconds} style={[styles.timer, { backgroundColor: c.cookRaised }]}>
            <Ionicons name="timer-outline" size={26} color={c.cookText} />
            <Text style={[styles.clock, { color: c.cookText }]}>{formatClock(timer ? secondsLeft(timer, now) : seconds)}</Text>
            <Pressable
              onPress={() => (timer ? useTimers.getState().stop(timer.id) : useTimers.getState().start(recipeId, step, seconds, servings))}
              accessibilityRole="button"
              accessibilityLabel={timer ? t('cook.stopTimer') : t('cook.startTimerLabel', { time })}
              style={({ pressed }) => [styles.timerButton, { backgroundColor: timer ? 'transparent' : c.cookAction, borderColor: timer ? c.cookTextSoft : c.cookAction, opacity: pressed ? 0.7 : 1 }]}>
              <Text style={[styles.timerButtonText, { color: timer ? c.cookText : c.cookActionText }]}>
                {timer ? t('cook.stopTimer') : t('cook.startTimer')}
              </Text>
            </Pressable>
          </View>
        );
      })}
      {anyHere ? <Text style={[styles.note, { color: c.cookTextSoft }]}>{t('cook.timerNote')}</Text> : null}
    </View>
  );
}

/** Timers of other steps keep running while you read this one, so they stay in sight. Tap to go to that step. */
function OtherTimers({ recipeId, step, onStep }: { recipeId: string; step: number; onStep: (step: number) => void }) {
  const c = useTheme();
  const { t, loc } = useLang();
  const { recipeById } = useCatalog();
  const timers = useTimers((s) => s.timers);
  const others = timers.filter((x) => x.recipeId !== recipeId || x.step !== step).sort((a, b) => a.endsAt - b.endsAt);
  const now = useNow(others.length > 0);
  if (!others.length) return null;
  return (
    <View style={styles.others}>
      {others.map((x) => {
        const here = x.recipeId === recipeId;
        const title = loc(recipeById.get(x.recipeId)?.title);
        const time = formatClock(secondsLeft(x, now));
        return (
          <Pressable
            key={x.id}
            onPress={() =>
              here
                ? onStep(x.step)
                : router.push({ pathname: '/cook/[id]', params: { id: x.recipeId, step: String(x.step), servings: String(x.servings) } })
            }
            accessibilityRole="button"
            accessibilityLabel={t('cook.goToTimer', { title, n: x.step + 1, time })}
            style={({ pressed }) => [styles.other, { backgroundColor: c.cookRaised, opacity: pressed ? 0.7 : 1 }]}>
            <Ionicons name="timer-outline" size={18} color={c.cookText} />
            <Text numberOfLines={1} style={[styles.otherText, { color: c.cookTextSoft }]}>
              {here ? t('cook.stepShort', { n: x.step + 1 }) : title}
            </Text>
            <Text style={[styles.otherClock, { color: c.cookText }]}>{time}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** After cooking: what's gone from the fridge? Nothing is ticked, because amounts aren't tracked. */
function Finished({ recipe }: { recipe: Recipe }) {
  const c = useTheme();
  const dark = useIsDark();
  const { t, loc } = useLang();
  const insets = useSafeAreaInsets();
  const { ingredientById } = useCatalog();
  const { fromFridge } = useRecipeStatus(recipe);
  const [used, setUsed] = useState<string[]>([]);

  const done = () => {
    used.forEach((id) => usePantry.getState().remove(id));
    router.dismissTo('/');
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={[styles.finished, { paddingTop: insets.top + Spacing.three }]}>
        <RecipeImage uri={recipe.imageUrl} category={recipe.category} style={styles.finishedPhoto} />
        <T variant="title" style={styles.big}>
          {t('cook.doneTitle')}
        </T>
        {fromFridge.length ? (
          <>
            <T variant="subtitle" style={styles.question}>
              {t('cook.usedUp')}
            </T>
            <T color={c.textSecondary}>{t('cook.usedUpText')}</T>
            {fromFridge.map((id) => {
              const on = used.includes(id);
              const ing = ingredientById.get(id);
              const name = loc(ing?.name) || id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setUsed((u) => (on ? u.filter((x) => x !== id) : [...u, id]))}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={name}
                  style={[styles.usedRow, { borderBottomColor: c.border }]}>
                  <IngredientTile id={id} ingredient={ing} style={{ opacity: on ? 0.45 : 1 }} />
                  <T style={[styles.flex, on && styles.struck]} color={on ? c.textSecondary : c.text}>
                    {capitalize(name)}
                  </T>
                  <Ionicons name={on ? 'checkbox' : 'square-outline'} size={26} color={on ? c.success : c.textSecondary} />
                </Pressable>
              );
            })}
          </>
        ) : (
          <T color={c.textSecondary}>{t('cook.nothingUsed')}</T>
        )}
      </ScrollView>
      <View style={[styles.finishFooter, { paddingBottom: insets.bottom + Spacing.three }]}>
        <Button
          title={used.length ? t('cook.removeUsed', { count: used.length }) : fromFridge.length ? t('cook.keepAll') : t('cook.finishPlain')}
          onPress={done}
          style={styles.finishButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  column: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dish: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '600' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bigRound: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  progress: { flexDirection: 'row', gap: 6, marginTop: Spacing.three, marginBottom: Spacing.three },
  bar: { flex: 1, height: 5, borderRadius: 3 },
  stepBody: { paddingBottom: Spacing.three },
  photo: { borderRadius: Radius.lg },
  count: { fontSize: 15, marginTop: 20, marginBottom: 6, fontWeight: '600' },
  stepText: { fontFamily: Fonts.displayMedium, fontSize: 26, lineHeight: 34, letterSpacing: -0.3 },
  others: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginBottom: Spacing.three },
  other: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, maxWidth: '100%', borderRadius: 14, paddingHorizontal: 14 },
  otherText: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
  otherClock: { fontFamily: Fonts.displayMedium, fontSize: 17, fontVariant: ['tabular-nums'] },
  timers: { gap: Spacing.two, marginTop: Spacing.four },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingLeft: Spacing.three, paddingRight: Spacing.two, paddingVertical: Spacing.two },
  clock: { flex: 1, fontFamily: Fonts.display, fontSize: 28, fontVariant: ['tabular-nums'] },
  timerButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: Spacing.three, borderRadius: 14, borderWidth: 1.5 },
  timerButtonText: { fontSize: 16, fontWeight: '700' },
  note: { fontSize: 14, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: 12, paddingTop: 12 },
  next: { minHeight: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.three },
  nextText: { fontFamily: Fonts.displayMedium, fontSize: 20 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { backgroundColor: 'rgba(8,18,13,0.5)' },
  sheet: { width: '100%', maxWidth: MaxContentWidth, maxHeight: '80%', borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg, padding: Spacing.three },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.two },
  finished: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.four, gap: Spacing.two, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  finishedPhoto: { height: 220, borderRadius: Radius.lg },
  big: { marginTop: Spacing.two },
  question: { marginTop: Spacing.two },
  usedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: StyleSheet.hairlineWidth },
  struck: { textDecorationLine: 'line-through' },
  finishFooter: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  finishButton: { minHeight: 56, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});
