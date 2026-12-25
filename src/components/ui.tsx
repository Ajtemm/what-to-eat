import { Ionicons } from '@expo/vector-icons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { cubicBezier, useReducedMotion, type CSSAnimationProperties, type CSSTransitionProperties } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Themed text. variant: title | subtitle | body | small | caption */
export function T({
  children,
  variant = 'body',
  color,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  variant?: 'title' | 'subtitle' | 'body' | 'small' | 'caption';
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const c = useTheme();
  const defaultColor = variant === 'caption' || variant === 'small' ? c.textSecondary : c.text;
  return (
    <Text numberOfLines={numberOfLines} style={[styles[variant], { color: color ?? defaultColor }, style]}>
      {children}
    </Text>
  );
}

/**
 * Pressable with subtle press-in feedback: 3% scale-down over 120ms (Reanimated CSS transition, UI thread).
 * `style` styles the visible (animated) box.
 */
export function PressableScale({
  style,
  children,
  disabled,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [pressed, setPressed] = useState(false);
  // How the button sits in its row belongs to the outer box; the inner (scaling) box then fills it.
  const { flex, alignSelf, width, maxWidth, ...inner } = StyleSheet.flatten(style) ?? {};
  return (
    <Pressable
      {...props}
      style={{ flex, alignSelf, width, maxWidth }}
      disabled={disabled}
      pressRetentionOffset={16}
      onPressIn={(e) => {
        setPressed(true);
        props.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        props.onPressOut?.(e);
      }}>
      <Animated.View style={[SCALE_BOX, inner, pressed && !disabled && styles.scalePressed]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

// Plain object with cubicBezier(): on Android/iOS Reanimated throws on a 'cubic-bezier(...)' string
// (only predefined names like 'ease-out' are valid strings), which crashed the app on launch.
const SCALE_BOX: CSSTransitionProperties & Pick<ViewStyle, 'transform'> = {
  transform: [{ scale: 1 }],
  transitionProperty: 'transform',
  transitionDuration: '120ms',
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
};

/**
 * Heart icon that gives a short "pop" when it turns on (only on change, never on mount).
 * Skipped with system reduced motion.
 */
// Plain object, not StyleSheet.create: react-native-web's StyleSheet rejects `animationName`; Reanimated handles it.
const HEART_POP: CSSAnimationProperties = {
  animationName: {
    '0%': { transform: [{ scale: 1 }] },
    '40%': { transform: [{ scale: 1.3 }] },
    '100%': { transform: [{ scale: 1 }] },
  },
  animationDuration: '280ms',
  animationTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
};

export function HeartIcon({ fav, size, color }: { fav: boolean; size: number; color: string }) {
  const reduced = useReducedMotion();
  const [prevFav, setPrevFav] = useState(fav);
  const [pops, setPops] = useState(0);
  if (fav !== prevFav) {
    setPrevFav(fav);
    if (fav && !reduced) setPops((n) => n + 1);
  }
  const icon = <Ionicons name={fav ? 'heart' : 'heart-outline'} size={size} color={color} />;
  // Lists show dozens of hearts: only one that was just tapped needs an animated box.
  if (!pops) return icon;
  return (
    <Animated.View key={pops} style={HEART_POP}>
      {icon}
    </Animated.View>
  );
}

/** Pill chip used for ingredients, filters and tags. */
export function Chip({
  label,
  selected,
  onPress,
  icon,
  tone = 'default',
  small,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  tone?: 'default' | 'success' | 'warning';
  small?: boolean;
  /** When the visible label is too short to stand on its own. */
  accessibilityLabel?: string;
}) {
  const c = useTheme();
  const bg = selected
    ? c.success
    : tone === 'success'
      ? c.successSoft
      : tone === 'warning'
        ? c.warningSoft
        : c.backgroundElement;
  const fg = selected ? c.successText : tone === 'success' ? c.success : tone === 'warning' ? c.warning : c.text;
  const content = (
    <>
      {icon ? <Ionicons name={icon} size={small ? 12 : 14} color={fg} /> : null}
      <Text style={[small ? styles.chipTextSmall : styles.chipText, { color: fg }]}>{label}</Text>
    </>
  );
  if (!onPress) {
    return <View style={[styles.chip, small && styles.chipSmall, { backgroundColor: bg }]}>{content}</View>;
  }
  return (
    <PressableScale
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      style={[styles.chip, styles.chipTap, small && styles.chipSmall, { backgroundColor: bg }]}>
      {content}
    </PressableScale>
  );
}

export function Button({
  title,
  onPress,
  icon,
  variant = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  // Disabled = neutral grey (not a faded orange, which reads as a muddy brown in dark mode).
  const bg = disabled
    ? variant === 'ghost' || variant === 'danger'
      ? 'transparent'
      : c.backgroundSelected
    : variant === 'primary'
      ? c.primary
      : variant === 'secondary'
        ? c.primarySoft
        : 'transparent';
  const fg = disabled
    ? c.textSecondary
    : variant === 'primary'
      ? c.primaryText
      : variant === 'danger'
        ? c.danger
        : variant === 'secondary'
          ? c.primaryOnSoft
          : c.primary;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      style={[
        styles.button,
        { backgroundColor: bg },
        variant === 'danger' && { borderWidth: 1, borderColor: disabled ? c.border : c.danger },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </PressableScale>
  );
}

export function IconButton({
  icon,
  onPress,
  color,
  size = 22,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  color?: string;
  size?: number;
  label: string;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={size} color={color ?? c.text} />
    </Pressable>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <T variant="subtitle">{title}</T>
      {action}
    </View>
  );
}

/**
 * Two-or-more option switch (language, Favorites / My recipes).
 * role="tablist" for switching views, "radiogroup" for picking a setting.
 */
export function Segmented<K extends string>({
  options,
  value,
  onChange,
  role = 'radiogroup',
  label,
  style,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  role?: 'tablist' | 'radiogroup';
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  return (
    <View
      style={[styles.segmented, { backgroundColor: c.backgroundElement }, style]}
      accessibilityRole={role}
      accessibilityLabel={label}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole={role === 'tablist' ? 'tab' : 'radio'}
            accessibilityLabel={o.label}
            accessibilityState={role === 'tablist' ? { selected: active } : { checked: active }}
            style={[
              styles.segment,
              active && { backgroundColor: c.raised },
            ]}>
            <Text numberOfLines={1} style={[styles.segmentText, { color: active ? c.text : c.textSecondary }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Large title at the top of a tab, with room for one or two icon buttons on the right. */
export function ScreenHeader({ title, action }: { title: string; action?: ReactNode }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screenHeader, { paddingTop: insets.top + Spacing.three }]}>
      <Text accessibilityRole="header" style={[styles.title, styles.screenTitle, { color: c.text }]}>
        {title}
      </Text>
      {action}
    </View>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: ReactNode }) {
  const c = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={48} color={c.textSecondary} />
      <T variant="subtitle" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {text ? (
        <T variant="small" style={{ textAlign: 'center' }}>
          {text}
        </T>
      ) : null}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: Fonts.display, fontSize: 30, lineHeight: 34, letterSpacing: -0.6 },
  subtitle: { fontFamily: Fonts.displayMedium, fontSize: 20, lineHeight: 25, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 19 },
  caption: { fontSize: 12, lineHeight: 16 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  // With the hit slop, 48 points to tap.
  chipTap: { minHeight: 40, minWidth: 36, justifyContent: 'center' },
  chipSmall: { paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontSize: 14, fontWeight: '600' },
  chipTextSmall: { fontSize: 12, fontWeight: '600' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    minHeight: 52,
    paddingVertical: 12,
    borderRadius: 18,
  },
  buttonText: { fontFamily: Fonts.displayMedium, fontSize: 17 },
  iconButton: { padding: Spacing.one },
  sectionHeader: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.four,
    marginBottom: Spacing.two,
  },
  scalePressed: { transform: [{ scale: 0.97 }] },
  segmented: {
    flexDirection: 'row',
    padding: Spacing.one,
    borderRadius: Radius.md,
  },
  // Room goes to the longer label first, so both fit on a small phone.
  segment: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
    alignItems: 'center',
    paddingHorizontal: 2,
    paddingVertical: 10,
    borderRadius: 12,
  },
  segmentText: { fontSize: 15, fontWeight: '600' },
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  screenTitle: { flex: 1, fontSize: 33, lineHeight: 37 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.five },
});
