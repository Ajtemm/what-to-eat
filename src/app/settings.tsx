import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, SectionHeader, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { isSyncConfigured } from '@/lib/sync';
import { useCatalog, useCatalogStore } from '@/store/catalog';
import { useSettings } from '@/store/settings';
import type { Lang } from '@/types';

const LANGS: { key: Lang; label: string }[] = [
  { key: 'sr', label: 'Srpski' },
  { key: 'en', label: 'English' },
];

export default function SettingsScreen() {
  const c = useTheme();
  const { t, lang } = useLang();
  const setLang = useSettings((s) => s.setLang);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  const setAssumeStaples = useSettings((s) => s.setAssumeStaples);
  const showMissing = useSettings((s) => s.showMissing);
  const setShowMissing = useSettings((s) => s.setShowMissing);
  const { recipes } = useCatalog();
  const syncing = useCatalogStore((s) => s.syncing);
  const lastSync = useCatalogStore((s) => s.lastSync);
  const [result, setResult] = useState<{ kind: 'ok' | 'none' | 'error'; text: string } | null>(null);

  const configured = isSyncConfigured();

  const check = async () => {
    setResult(null);
    const n = await useCatalogStore.getState().sync();
    const err = useCatalogStore.getState().syncError;
    if (err) setResult({ kind: 'error', text: t('settings.syncError', { error: err }) });
    else if (n > 0) setResult({ kind: 'ok', text: t('settings.newRecipes', { count: n }) });
    else setResult({ kind: 'none', text: t('settings.noNew') });
  };

  const lastSyncText = lastSync
    ? t('settings.lastSync', {
        date: new Date(lastSync).toLocaleString(lang === 'sr' ? 'sr-Latn-RS' : 'en-GB', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      })
    : t('settings.neverSynced');

  const toggleRow = (label: string, value: boolean, onChange: (v: boolean) => void) => (
    <View style={[styles.toggleRow, { borderBottomColor: c.border }]}>
      <T style={styles.toggleLabel}>{label}</T>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: c.primary, false: c.backgroundSelected }}
        thumbColor="#FFFFFF"
      />
    </View>
  );

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles.flex, { backgroundColor: c.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionHeader title={t('settings.language')} />
        <View style={[styles.segmented, { backgroundColor: c.backgroundElement }]} accessibilityRole="radiogroup">
          {LANGS.map((l) => {
            const active = lang === l.key;
            return (
              <Pressable
                key={l.key}
                onPress={() => setLang(l.key)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.segment, active && { backgroundColor: c.card }]}>
                <Text style={[styles.segmentText, { color: active ? c.text : c.textSecondary }]}>{l.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <SectionHeader title={t('settings.preferences')} />
        {toggleRow(t('settings.assumeStaples'), assumeStaples, setAssumeStaples)}
        {toggleRow(t('settings.showMissing'), showMissing, setShowMissing)}

        <SectionHeader title={t('settings.recipes')} />
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
          <T>{t('settings.recipeCount', { count: recipes.length })}</T>
          {configured ? (
            <>
              <T variant="small">{lastSyncText}</T>
              <Button
                title={t('settings.checkNew')}
                icon="cloud-download-outline"
                variant="secondary"
                loading={syncing}
                onPress={check}
                style={{ marginTop: Spacing.two }}
              />
              {result ? (
                <T
                  variant="small"
                  color={result.kind === 'error' ? c.danger : result.kind === 'ok' ? c.success : c.textSecondary}
                  style={{ textAlign: 'center' }}>
                  {result.text}
                </T>
              ) : null}
            </>
          ) : (
            <T variant="small">{t('settings.syncNotConfigured')}</T>
          )}
        </View>

        <SectionHeader title={t('settings.about')} />
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
          <T variant="subtitle">{t('appName')}</T>
          <T variant="small">{t('settings.creditsMealdb')}</T>
          <T variant="small">{t('settings.creditsWikimedia')}</T>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, paddingTop: 0, paddingBottom: Spacing.six },
  segmented: { flexDirection: 'row', padding: Spacing.one, borderRadius: Radius.md },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: Radius.sm },
  segmentText: { fontSize: 15, fontWeight: '700' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toggleLabel: { flex: 1 },
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
