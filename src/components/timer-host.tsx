import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';

import { KeepAwake } from '@/components/keep-awake';
import { Button, T } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useFloatBottom } from '@/hooks/use-float-bottom';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { formatClock, secondsLeft } from '@/lib/step-timers';
import { useCatalog } from '@/store/catalog';
import { useSnackbar } from '@/store/snackbar';
import { useTimers, type CookTimer } from '@/store/timers';

/**
 * Lives above every screen: rings when a cooking timer runs out, and shows the running timer as a small
 * pill while you look at something else. Timers need the app open, so the screen stays on meanwhile.
 */
export function TimerHost() {
  const timers = useTimers((s) => s.timers);
  if (!timers.length) return null;
  return <ActiveTimers timers={timers} />;
}

function ActiveTimers({ timers }: { timers: CookTimer[] }) {
  const c = useTheme();
  const { t, loc } = useLang();
  const bottom = useFloatBottom();
  const message = useSnackbar((s) => Boolean(s.current));
  const path = usePathname();
  const { recipeById } = useCatalog();
  const now = useNow(true);
  // A timer that ran out keeps ringing until it's dismissed.
  const [ringing, setRinging] = useState<CookTimer | null>(null);

  const due = timers.find((x) => x.endsAt <= now);
  if (due && !ringing) setRinging(due);

  const ringingId = ringing?.id;
  useEffect(() => {
    if (!ringingId || Platform.OS === 'web') return;
    Vibration.vibrate([0, 700, 500], true);
    return () => Vibration.cancel();
  }, [ringingId]);

  const dismiss = () => {
    if (ringing) useTimers.getState().stop(ringing.id);
    setRinging(null);
  };

  const label = (x: CookTimer) =>
    t('cook.timerDoneStep', { title: loc(recipeById.get(x.recipeId)?.title), n: x.step + 1 });
  const next = [...timers].sort((a, b) => a.endsAt - b.endsAt)[0];
  const elsewhere = !path.startsWith('/cook/');

  return (
    <>
      <KeepAwake tag="timer" />
      {elsewhere && !ringing ? (
        <Pressable
          onPress={() => router.push({ pathname: '/cook/[id]', params: { id: next.recipeId, step: String(next.step), servings: String(next.servings) } })}
          accessibilityRole="button"
          accessibilityLabel={`${label(next)}, ${formatClock(secondsLeft(next, now))}`}
          style={[styles.pill, { bottom: bottom + (message ? 64 : 0), backgroundColor: c.success }]}>
          <Ionicons name="timer-outline" size={20} color={c.successText} />
          <Text style={[styles.pillText, { color: c.successText }]}>{formatClock(secondsLeft(next, now))}</Text>
        </Pressable>
      ) : null}
      <Modal visible={Boolean(ringing)} transparent animationType="fade" onRequestClose={dismiss} statusBarTranslucent>
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: c.background }]} accessibilityLiveRegion="assertive">
            <Ionicons name="alarm" size={52} color={c.primary} />
            <T variant="title" style={styles.centered}>
              {t('cook.timerDone')}
            </T>
            {ringing ? <T style={styles.centered}>{label(ringing)}</T> : null}
            <Button title={t('cook.ok')} onPress={dismiss} style={styles.ok} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    minHeight: 48,
  },
  pillText: { fontFamily: Fonts.display, fontSize: 18, fontVariant: ['tabular-nums'] },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,18,13,0.6)', alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  dialog: { width: '100%', maxWidth: 380, borderRadius: Radius.lg, padding: Spacing.four, gap: Spacing.two, alignItems: 'center' },
  centered: { textAlign: 'center' },
  ok: { alignSelf: 'stretch', marginTop: Spacing.three },
});
