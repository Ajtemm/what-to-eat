import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useFloatBottom } from '@/hooks/use-float-bottom';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';
import { useSnackbar } from '@/store/snackbar';

/** Long enough to read the message and reach for "Undo". */
const SHOW_MS = 6000;

/** Lives above every screen: says what just happened and lets you take it back. */
export function SnackbarHost() {
  const c = useTheme();
  const { t } = useLang();
  const bottom = useFloatBottom();
  const current = useSnackbar((s) => s.current);
  const key = current?.key;

  useEffect(() => {
    if (key === undefined) return;
    const timer = setTimeout(() => useSnackbar.getState().hide(), SHOW_MS);
    return () => clearTimeout(timer);
  }, [key]);

  if (!current) return null;
  const { message, undo } = current;
  return (
    <View pointerEvents="box-none" style={[styles.place, { bottom }]}>
      <Animated.View key={key} entering={FadeIn.duration(150)} style={[styles.box, { backgroundColor: c.text }]}>
        <Text accessibilityLiveRegion="polite" numberOfLines={2} style={[styles.message, { color: c.background }]}>
          {message}
        </Text>
        {undo ? (
          <Pressable
            onPress={() => {
              undo();
              useSnackbar.getState().hide();
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.undo, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.undoText, { color: c.background }]}>{t('actions.undo')}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: Spacing.three, right: Spacing.three, alignItems: 'center' },
  box: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: MaxContentWidth, minHeight: 52, borderRadius: Radius.md, paddingLeft: Spacing.three },
  message: { flex: 1, fontSize: 15, lineHeight: 20, paddingVertical: 8 },
  undo: { minHeight: 52, justifyContent: 'center', paddingHorizontal: Spacing.three },
  undoText: { fontSize: 15, fontWeight: '800', textDecorationLine: 'underline' },
});
