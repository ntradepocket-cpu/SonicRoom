// Horizontal scrolling chip row — used for genres, countries, segment controls.

import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { colors, radius, spacing } from "@/src/theme";

type Chip = { key: string; label: string };

type Props = {
  items: Chip[];
  selected?: string;
  onSelect: (key: string) => void;
  testIDPrefix?: string;
};

export function ChipRow({ items, selected, onSelect, testIDPrefix = "chip" }: Props) {
  return (
    <View style={styles.wrapper} testID={`${testIDPrefix}-row`}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {items.map((c) => {
          const isOn = selected === c.key;
          return (
            <Pressable
              key={c.key}
              onPress={() => onSelect(c.key)}
              style={[
                styles.chip,
                isOn ? styles.chipOn : styles.chipOff,
              ]}
              testID={`${testIDPrefix}-${c.key}`}
            >
              <Text style={[styles.label, isOn && styles.labelOn]} numberOfLines={1}>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { height: 56, justifyContent: "center" },
  content: { paddingHorizontal: spacing.lg, gap: spacing.sm, alignItems: "center" },
  chip: {
    height: 36,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    flexShrink: 0,
  },
  chipOff: { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  label: { color: colors.onSurfaceSecondary, fontSize: 13 },
  labelOn: { color: colors.onBrandPrimary },
});
