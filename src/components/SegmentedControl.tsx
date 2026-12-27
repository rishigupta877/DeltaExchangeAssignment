import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '../stores/theme';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: Props<T>) {
  const colors = useColors();
  return (
    <View style={[styles.track, { backgroundColor: colors.surface }]}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              selected && { backgroundColor: colors.accent },
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: selected ? colors.onAccent : colors.text },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 8, padding: 3 },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    borderRadius: 6,
  },
  label: { fontSize: 14, fontWeight: '600' },
});
