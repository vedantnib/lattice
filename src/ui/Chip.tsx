import { Pressable, StyleSheet, Text } from 'react-native';

import { space, useTheme } from './theme';

/** Small rounded button used in toolbars. `active` highlights the selected one. */
export function Chip({
  label,
  onPress,
  active,
  disabled,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: active ? t.accent : t.border,
          backgroundColor: active ? t.accentBg : t.card,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text style={[styles.text, { color: active ? t.accent : t.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: space.md, paddingVertical: space.sm },
  text: { fontSize: 14, fontWeight: '600' },
});
