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

import { Radius, Spacing } from '@/constants/theme';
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
  return (
    <Pressable
      {...props}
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
      <Animated.View style={[SCALE_BOX, style, pressed && !disabled && styles.scalePressed]}>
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
  return (
    <Animated.View key={pops} style={pops > 0 ? HEART_POP : undefined}>
      <Ionicons name={fav ? 'heart' : 'heart-outline'} size={size} color={color} />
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
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  tone?: 'default' | 'success' | 'warning';
  small?: boolean;
}) {
  const c = useTheme();
  const bg = selected
    ? c.primaryStrong
    : tone === 'success'
      ? c.successSoft
      : tone === 'warning'
        ? c.warningSoft
        : c.backgroundElement;
  const fg = selected ? c.primaryText : tone === 'success' ? c.success : tone === 'warning' ? c.warning : c.text;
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
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, small && styles.chipSmall, { backgroundColor: bg }]}>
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
      ? c.primaryStrong
      : variant === 'secondary'
        ? c.primarySoft
        : 'transparent';
  const fg = disabled
    ? c.textSecondary
    : variant === 'primary'
      ? c.primaryText
      : variant === 'danger'
        ? c.danger
        : c.primaryStrong;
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
      style={[styles.segmented, { backgroundColor: c.backgroundElement, borderColor: c.border }, style]}
      accessibilityRole={role}
      accessibilityLabel={label}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole={role === 'tablist' ? 'tab' : 'radio'}
            accessibilityLabel={o.label}
            accessibilityState={role === 'tablist' ? { selected: active } : { checked: active }}
            style={[
              styles.segment,
              active && { backgroundColor: c.primarySoft, borderColor: c.primaryStrong, borderWidth: 1 },
            ]}>
            <Text style={[styles.segmentText, { color: active ? c.primaryStrong : c.textSecondary }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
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
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { fontSize: 18, fontWeight: '700' },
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
  chipSmall: { paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontSize: 14, fontWeight: '600' },
  chipTextSmall: { fontSize: 12, fontWeight: '600' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: 14,
    borderRadius: Radius.md,
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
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
    borderWidth: StyleSheet.hairlineWidth,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentText: { fontSize: 15, fontWeight: '700' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.five },
});
