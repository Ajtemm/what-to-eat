import { useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, IconButton, T } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { applyFilters, matchRecipes, type RecipeFilters } from '@/lib/matching';
import { useCatalog } from '@/store/catalog';
import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';
import type { RecipeCategory, RecipeSource, RecipeTag } from '@/types';

const TIMES: (number | undefined)[] = [15, 30, 60, undefined];
const DIFFICULTIES = [1, 2, 3];
const CATEGORIES: RecipeCategory[] = ['breakfast', 'main', 'soup', 'salad', 'side', 'dessert', 'snack', 'bread', 'drink'];
const TAGS: RecipeTag[] = ['vegetarian', 'vegan', 'posno', 'gluten-free', 'quick', 'spicy'];
const SOURCES: RecipeSource[] = ['domace', 'mealdb', 'user'];

function toggle<V>(list: V[] | undefined, v: V): V[] | undefined {
  const cur = list ?? [];
  const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
  return next.length ? next : undefined;
}

/** Bottom-sheet style modal editing the recipe filters stored in settings. */
export function FilterSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useTheme();
  const { t } = useLang();
  const insets = useSafeAreaInsets();
  const filters = useSettings((s) => s.filters);
  const setFilters = useSettings((s) => s.setFilters);
  const [draft, setDraft] = useState<RecipeFilters>(filters);

  // Start from the saved filters every time the sheet opens (state adjusted during render, no effect).
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(filters);
  }

  // The same dishes Home would show in its two lists, so nobody has to close the sheet to find out it's none.
  const { recipes, staples, substitutions } = useCatalog();
  const pantry = usePantry((s) => s.ids);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  const maxMissing = useSettings((s) => s.maxMissing) ?? Infinity;
  const count = useMemo(
    () => (visible ? matchRecipes(applyFilters(recipes, draft), { pantry, staples, substitutions, assumeStaples, maxMissing }).length : 0),
    [visible, recipes, draft, pantry, staples, substitutions, assumeStaples, maxMissing],
  );

  const apply = () => {
    setFilters(draft);
    onClose();
  };
  const reset = () => {
    setFilters({});
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdropWrap}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('actions.close')}
        />
        <View style={[styles.sheet, { backgroundColor: c.background, paddingBottom: insets.bottom + Spacing.three }]}>
          <View style={styles.header}>
            <T variant="subtitle">{t('filters.title')}</T>
            <IconButton icon="close" label={t('actions.close')} onPress={onClose} />
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            <Group title={t('filters.maxTime')}>
              {TIMES.map((m) => (
                <Chip
                  key={m ?? 'any'}
                  label={m === undefined ? t('filters.anyTime') : t('filters.upTo', { count: m })}
                  selected={draft.maxTime === m}
                  onPress={() => setDraft((d) => ({ ...d, maxTime: m }))}
                />
              ))}
            </Group>

            <Group title={t('filters.difficulty')}>
              {DIFFICULTIES.map((d) => (
                <Chip
                  key={d}
                  label={t(`difficulty.${d}`)}
                  selected={!!draft.difficulty?.includes(d)}
                  onPress={() => setDraft((s) => ({ ...s, difficulty: toggle(s.difficulty, d) }))}
                />
              ))}
            </Group>

            <Group title={t('filters.categories')}>
              {CATEGORIES.map((cat) => (
                <Chip
                  key={cat}
                  label={t(`category.${cat}`)}
                  selected={!!draft.categories?.includes(cat)}
                  onPress={() => setDraft((s) => ({ ...s, categories: toggle(s.categories, cat) }))}
                />
              ))}
            </Group>

            <Group title={t('filters.tags')} hint={t('filters.tagsHint')}>
              {TAGS.map((tag) => (
                <Chip
                  key={tag}
                  label={t(`tag.${tag}`)}
                  selected={!!draft.tags?.includes(tag)}
                  onPress={() => setDraft((s) => ({ ...s, tags: toggle(s.tags, tag) }))}
                />
              ))}
            </Group>

            <Group title={t('filters.source')}>
              {SOURCES.map((src) => (
                <Chip
                  key={src}
                  label={t(`source.${src}`)}
                  selected={!!draft.sources?.includes(src)}
                  onPress={() => setDraft((s) => ({ ...s, sources: toggle(s.sources, src) }))}
                />
              ))}
            </Group>
          </ScrollView>

          <View style={styles.footer}>
            <Button title={t('filters.reset')} variant="secondary" onPress={reset} style={styles.flex} />
            <Button title={t('filters.apply', { count })} onPress={apply} style={styles.apply} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <T variant="small" style={styles.groupTitle}>
        {title}
      </T>
      {hint ? <T variant="caption">{hint}</T> : null}
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdropWrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    maxHeight: '88%',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingTop: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
  },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  group: { marginTop: Spacing.three, gap: Spacing.one },
  groupTitle: { fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.one },
  footer: { flexDirection: 'row', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  flex: { flex: 1 },
  apply: { flex: 2, paddingHorizontal: Spacing.two },
});
