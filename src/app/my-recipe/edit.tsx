import { Ionicons } from '@expo/vector-icons';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RecipeImage } from '@/components/recipe-image';
import { Button, Chip, EmptyState, IconButton, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { confirmAction } from '@/lib/confirm';
import { searchIngredients } from '@/lib/normalize';
import { putBack, takeOut } from '@/lib/removed';
import { capitalize } from '@/lib/text';
import { useCatalog } from '@/store/catalog';
import { useSnackbar } from '@/store/snackbar';
import { useUserRecipes, type UserRecipeInput } from '@/store/userRecipes';
import type { RecipeCategory, RecipeTag } from '@/types';

const CATEGORIES: RecipeCategory[] = ['main', 'soup', 'salad', 'breakfast', 'side', 'snack', 'bread', 'dessert', 'drink'];
const TAGS: RecipeTag[] = ['vegetarian', 'vegan', 'posno', 'gluten-free', 'quick', 'spicy'];
const DIFFICULTIES = [1, 2, 3] as const;

type FormIngredient = { ingredientId: string; amount: string };

/** Copies a picked photo into the app's document directory so it survives cache clearing. */
async function persistPhoto(uri: string): Promise<string> {
  if (Platform.OS === 'web') return uri;
  const dir = new Directory(Paths.document, 'recipe-photos');
  dir.create({ idempotent: true, intermediates: true });
  const ext = /\.(jpe?g|png|webp|heic|heif)$/i.exec(uri.split('?')[0])?.[1]?.toLowerCase() ?? 'jpg';
  const dest = new File(dir, `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${ext}`);
  await new File(uri).copy(dest);
  return dest.uri;
}

/** Best effort: delete a photo we copied earlier (ignored on web / for foreign URIs). */
function deletePhoto(uri: string | null) {
  if (!uri || Platform.OS === 'web' || !uri.includes('recipe-photos')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // ignore
  }
}

export default function EditMyRecipeScreen() {
  const c = useTheme();
  const { t, loc } = useLang();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useUserRecipes((s) => (id ? s.recipes.find((r) => r.id === id) : undefined));
  const add = useUserRecipes((s) => s.add);
  const update = useUserRecipes((s) => s.update);
  const removeRecipe = useUserRecipes((s) => s.remove);
  const { ingredients: catalog, ingredientById } = useCatalog();

  const [title, setTitle] = useState(() => (existing ? existing.title.sr || existing.title.en : ''));
  const [imageUrl, setImageUrl] = useState<string | null>(() => existing?.imageUrl ?? null);
  const [category, setCategory] = useState<RecipeCategory>(() => existing?.category ?? 'main');
  const [timeMin, setTimeMin] = useState(() => String(existing?.timeMin ?? 30));
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(() => existing?.difficulty ?? 1);
  const [servings, setServings] = useState(() => String(existing?.servings ?? 4));
  const [tags, setTags] = useState<RecipeTag[]>(() => existing?.tags ?? []);
  const [items, setItems] = useState<FormIngredient[]>(
    () => existing?.ingredients.map((i) => ({ ingredientId: i.ingredientId, amount: i.amount.sr || i.amount.en })) ?? [],
  );
  const [steps, setSteps] = useState<string[]>(() => {
    const s = existing ? (existing.steps.sr.length ? existing.steps.sr : existing.steps.en) : [];
    return s.length ? s : [''];
  });
  const [ingQuery, setIngQuery] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const fieldY = useRef({ title: 0, ingredients: 0, steps: 0 });
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busyPhoto, setBusyPhoto] = useState(false);

  const isEdit = Boolean(id);

  const content = JSON.stringify([title, imageUrl, category, timeMin, difficulty, servings, tags, items, steps]);
  const [original] = useState(content);
  const [leaving, setLeaving] = useState(false);
  // Cancel, the arrow on top and the phone's back button all ask first when something would be lost.
  const allowLeaving = usePreventRemove(!leaving && content !== original, ({ repeat }) =>
    confirmAction({
      title: t('myRecipe.discardTitle'),
      message: t('myRecipe.discardText'),
      cancel: t('myRecipe.discardStay'),
      confirm: t('myRecipe.discardLeave'),
      onConfirm: () => {
        if (imageUrl !== existing?.imageUrl) deletePhoto(imageUrl);
        setLeaving(true);
        repeat();
      },
    }),
  );
  const leave = (go: () => void) => {
    setLeaving(true);
    allowLeaving();
    go();
  };

  const suggestions = useMemo(() => {
    if (!ingQuery.trim()) return [];
    const taken = new Set(items.map((i) => i.ingredientId));
    return searchIngredients(ingQuery, catalog, 20)
      .filter((i) => !taken.has(i.id))
      .slice(0, 8);
  }, [ingQuery, catalog, items]);

  const cleanSteps = steps.map((s) => s.trim()).filter(Boolean);
  const errors = {
    title: !title.trim() ? t('myRecipe.errTitle') : null,
    ingredients: items.length === 0 ? t('myRecipe.errIngredients') : null,
    steps: cleanSteps.length === 0 ? t('myRecipe.errSteps') : null,
  };
  const valid = !errors.title && !errors.ingredients && !errors.steps;

  if (isEdit && !existing) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <EmptyState icon="alert-circle-outline" title={t('myRecipe.notFound')} />
      </View>
    );
  }

  const pickPhoto = async () => {
    setPhotoError(null);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
      });
      if (res.canceled || !res.assets?.length) return;
      setBusyPhoto(true);
      const uri = await persistPhoto(res.assets[0].uri);
      // Replace a photo picked earlier in this session (but keep the saved one until Save).
      if (imageUrl && imageUrl !== existing?.imageUrl) deletePhoto(imageUrl);
      setImageUrl(uri);
    } catch {
      setPhotoError(t('myRecipe.photoError'));
    } finally {
      setBusyPhoto(false);
    }
  };

  const toggleTag = (tag: RecipeTag) =>
    setTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));

  const addIngredient = (ingredientId: string) => {
    setItems((prev) => [...prev, { ingredientId, amount: '' }]);
    setIngQuery('');
  };

  const save = () => {
    setSubmitted(true);
    if (!valid) {
      // Bring the first field with a problem into view; the message under it says what to do.
      const first = errors.title ? 'title' : errors.ingredients ? 'ingredients' : 'steps';
      scroll.current?.scrollTo({ y: Math.max(0, fieldY.current[first] - Spacing.two), animated: true });
      return;
    }
    const name = title.trim();
    const input: UserRecipeInput = {
      title: { sr: name, en: name },
      imageUrl,
      category,
      cuisine: existing?.cuisine ?? 'serbian',
      timeMin: Math.max(1, parseInt(timeMin, 10) || 30),
      difficulty,
      servings: Math.max(1, parseInt(servings, 10) || 1),
      tags,
      ingredients: items.map((i) => {
        const a = i.amount.trim();
        return { ingredientId: i.ingredientId, amount: { sr: a, en: a } };
      }),
      steps: { sr: cleanSteps, en: cleanSteps },
    };
    if (existing) {
      if (existing.imageUrl && existing.imageUrl !== imageUrl) deletePhoto(existing.imageUrl);
      update(existing.id, input);
    } else {
      add(input);
    }
    leave(() => router.back());
  };

  const doDelete = () => {
    if (!existing) return;
    deletePhoto(existing.imageUrl);
    if (imageUrl !== existing.imageUrl) deletePhoto(imageUrl);
    // Back past the page of the recipe that no longer exists.
    leave(() => (router.canDismiss() ? router.dismissAll() : router.replace('/')));
    removeRecipe(existing.id);
  };

  const confirmDelete = () => {
    const name = title.trim() || loc(existing?.title);
    confirmAction({
      title: t('myRecipe.deleteConfirmTitle'),
      message: t('myRecipe.deleteConfirmText', { title: name }),
      cancel: t('actions.cancel'),
      confirm: t('actions.delete'),
      onConfirm: doDelete,
    });
  };

  const removeIngredient = (item: FormIngredient, name: string) => {
    const { rest, removed } = takeOut(items, (x) => x === item);
    setItems(rest);
    useSnackbar.getState().show(t('myRecipe.ingredientRemoved', { name }), () => setItems((now) => putBack(now, removed)));
  };

  const removeStep = (idx: number) => {
    const text = steps[idx];
    setSteps((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : ['']));
    if (!text.trim()) return;
    useSnackbar.getState().show(t('myRecipe.stepRemoved', { n: idx + 1 }), () =>
      // The only step leaves an empty field behind: the text goes back into it.
      setSteps((now) => (now.length === 1 && !now[0].trim() ? [text] : [...now.slice(0, idx), text, ...now.slice(idx)])),
    );
  };

  const inputStyle = [styles.input, { backgroundColor: c.backgroundElement, color: c.text }];
  const field = (props: TextInputProps) => (
    <TextInput placeholderTextColor={c.textSecondary} {...props} style={[inputStyle, props.style]} />
  );
  const errorText = (msg: string | null) =>
    submitted && msg ? (
      <T variant="small" color={c.danger}>
        {msg}
      </T>
    ) : null;

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles.flex, { backgroundColor: c.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
        <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Title */}
          <Label text={t('myRecipe.titleLabel')} onY={(y) => (fieldY.current.title = y)} />
          {field({
            value: title,
            onChangeText: setTitle,
            placeholder: t('myRecipe.titlePlaceholder'),
            accessibilityLabel: t('myRecipe.titleLabel'),
            returnKeyType: 'next',
          })}
          {errorText(errors.title)}

          {/* Photo */}
          <Label text={t('myRecipe.photo')} />
          {imageUrl ? (
            <View style={styles.photo}>
              <RecipeImage uri={imageUrl} category={category} />
            </View>
          ) : null}
          <View style={styles.rowWrap}>
            <Button
              title={imageUrl ? t('myRecipe.changePhoto') : t('myRecipe.pickPhoto')}
              icon="image-outline"
              variant="secondary"
              loading={busyPhoto}
              onPress={pickPhoto}
              style={styles.flex}
            />
            {imageUrl ? (
              <IconButton
                icon="trash-outline"
                color={c.danger}
                label={t('myRecipe.removePhoto')}
                onPress={() => {
                  if (imageUrl !== existing?.imageUrl) deletePhoto(imageUrl);
                  setImageUrl(null);
                }}
              />
            ) : null}
          </View>
          {photoError ? (
            <T variant="small" color={c.danger}>
              {photoError}
            </T>
          ) : null}

          {/* Category */}
          <Label text={t('myRecipe.category')} />
          <View style={styles.chips}>
            {CATEGORIES.map((cat) => (
              <Chip key={cat} label={t(`category.${cat}`)} selected={category === cat} onPress={() => setCategory(cat)} />
            ))}
          </View>

          {/* Time / servings */}
          <View style={styles.twoCols}>
            <View style={styles.col}>
              <Label text={t('myRecipe.time')} />
              {field({
                value: timeMin,
                onChangeText: (v) => setTimeMin(v.replace(/[^0-9]/g, '')),
                keyboardType: 'number-pad',
                maxLength: 4,
                accessibilityLabel: t('myRecipe.time'),
              })}
            </View>
            <View style={styles.col}>
              <Label text={t('myRecipe.servingsLabel')} />
              {field({
                value: servings,
                onChangeText: (v) => setServings(v.replace(/[^0-9]/g, '')),
                keyboardType: 'number-pad',
                maxLength: 3,
                accessibilityLabel: t('myRecipe.servingsLabel'),
              })}
            </View>
          </View>

          {/* Difficulty */}
          <Label text={t('myRecipe.difficultyLabel')} />
          <View style={styles.chips}>
            {DIFFICULTIES.map((d) => (
              <Chip key={d} label={t(`difficulty.${d}`)} selected={difficulty === d} onPress={() => setDifficulty(d)} />
            ))}
          </View>

          {/* Tags */}
          <Label text={t('myRecipe.tags')} />
          <View style={styles.chips}>
            {TAGS.map((tag) => (
              <Chip
                key={tag}
                label={t(`tag.${tag}`)}
                selected={tags.includes(tag)}
                icon={tags.includes(tag) ? 'checkmark' : undefined}
                onPress={() => toggleTag(tag)}
              />
            ))}
          </View>

          {/* Ingredients */}
          <Label text={t('myRecipe.ingredients')} onY={(y) => (fieldY.current.ingredients = y)} />
          {items.map((it, idx) => {
            const name = capitalize(loc(ingredientById.get(it.ingredientId)?.name) || it.ingredientId);
            return (
              <View key={it.ingredientId} style={[styles.ingRow, { borderColor: c.border, backgroundColor: c.card }]}>
                <T style={styles.ingName} numberOfLines={2}>
                  {name}
                </T>
                <TextInput
                  value={it.amount}
                  onChangeText={(v) => setItems((prev) => prev.map((p, i) => (i === idx ? { ...p, amount: v } : p)))}
                  placeholder={t('myRecipe.amountPlaceholder')}
                  placeholderTextColor={c.textSecondary}
                  accessibilityLabel={`${name}: ${t('myRecipe.amountPlaceholder')}`}
                  style={[styles.amount, { backgroundColor: c.backgroundElement, color: c.text }]}
                />
                <IconButton
                  icon="close"
                  size={20}
                  color={c.textSecondary}
                  label={t('myRecipe.removeIngredient', { name })}
                  onPress={() => removeIngredient(it, name)}
                />
              </View>
            );
          })}
          <View style={[styles.search, { backgroundColor: c.backgroundElement }]}>
            <Ionicons name="search" size={18} color={c.textSecondary} />
            <TextInput
              value={ingQuery}
              onChangeText={setIngQuery}
              placeholder={t('myRecipe.ingredientSearch')}
              placeholderTextColor={c.textSecondary}
              autoCorrect={false}
              accessibilityLabel={t('myRecipe.addIngredient')}
              style={[styles.searchInput, { color: c.text }]}
            />
          </View>
          {ingQuery.trim() ? (
            suggestions.length ? (
              <View style={styles.chips}>
                {suggestions.map((ing) => (
                  <Chip key={ing.id} icon="add" label={capitalize(loc(ing.name))} onPress={() => addIngredient(ing.id)} />
                ))}
              </View>
            ) : (
              <T variant="small">{t('myRecipe.noIngredientMatch')}</T>
            )
          ) : null}
          {errorText(errors.ingredients)}

          {/* Steps */}
          <Label text={t('myRecipe.steps')} onY={(y) => (fieldY.current.steps = y)} />
          {steps.map((s, idx) => (
            <View key={idx} style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: c.primarySoft }]}>
                <T variant="small" color={c.primary} style={{ fontWeight: '800' }}>
                  {idx + 1}
                </T>
              </View>
              <TextInput
                value={s}
                onChangeText={(v) => setSteps((prev) => prev.map((p, i) => (i === idx ? v : p)))}
                placeholder={t('myRecipe.stepPlaceholder', { n: idx + 1 })}
                placeholderTextColor={c.textSecondary}
                multiline
                accessibilityLabel={t('myRecipe.stepPlaceholder', { n: idx + 1 })}
                style={[inputStyle, styles.stepInput]}
              />
              <IconButton
                icon="close"
                size={20}
                color={c.textSecondary}
                label={t('myRecipe.removeStep', { n: idx + 1 })}
                onPress={() => removeStep(idx)}
              />
            </View>
          ))}
          <Button title={t('myRecipe.addStep')} icon="add" variant="ghost" onPress={() => setSteps((p) => [...p, ''])} />
          {errorText(errors.steps)}

          {isEdit ? (
            <Button
              title={t('myRecipe.deleteRecipe')}
              icon="trash-outline"
              variant="danger"
              onPress={confirmDelete}
              style={{ marginTop: Spacing.five }}
            />
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: c.border, backgroundColor: c.background }]}>
          <Button title={t('actions.cancel')} variant="ghost" onPress={() => router.back()} style={styles.flex} />
          <Button
            title={t('actions.save')}
            icon="checkmark"
            onPress={save}
            style={styles.flex}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Label({ text, onY }: { text: string; onY?: (y: number) => void }) {
  return (
    <View onLayout={onY ? (e) => onY(e.nativeEvent.layout.y) : undefined}>
      <T variant="small" style={styles.label}>
        {text}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, paddingBottom: Spacing.six, gap: Spacing.two },
  label: { fontWeight: '700', marginTop: Spacing.three },
  input: { fontSize: 16, paddingHorizontal: Spacing.three, paddingVertical: 12, borderRadius: Radius.md },
  photo: { width: '100%', height: 200, borderRadius: Radius.md, overflow: 'hidden' },
  rowWrap: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  col: { flex: 1, gap: Spacing.two },
  twoCols: { flexDirection: 'row', gap: Spacing.three },
  ingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    paddingLeft: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ingName: { flex: 1, fontWeight: '600' },
  amount: { flex: 1, fontSize: 15, paddingHorizontal: Spacing.two, paddingVertical: 8, borderRadius: Radius.sm },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 10 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  stepNum: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  stepInput: { flex: 1, minHeight: 64, textAlignVertical: 'top' },
  footer: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
