import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { IconButton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/i18n';

/** The one search field of the app: magnifier, text, and a cross to clear it. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  ...props
}: Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> & { value: string; onChangeText: (text: string) => void; placeholder: string }) {
  const c = useTheme();
  const { t } = useLang();
  return (
    <View style={[styles.box, { backgroundColor: c.backgroundElement }]}>
      <Ionicons name="search" size={20} color={c.textSecondary} />
      <TextInput
        accessibilityLabel={placeholder}
        autoCorrect={false}
        returnKeyType="search"
        {...props}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.textSecondary}
        style={[styles.input, { color: c.text }]}
      />
      {value ? (
        <IconButton icon="close-circle" size={20} color={c.textSecondary} label={t('home.clearSearch')} onPress={() => onChangeText('')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, borderRadius: Radius.md, minHeight: 52 },
  input: { flex: 1, fontSize: 16, paddingVertical: 12 },
});
