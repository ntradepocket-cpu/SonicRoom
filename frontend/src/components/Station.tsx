// Reusable list/grid components for stations.

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type Station } from "@/src/api/radio";
import { StationArt } from "@/src/components/StationArt";
import { usePlayer } from "@/src/context/PlayerContext";
import { colors, radius, spacing } from "@/src/theme";

type RowProps = {
  station: Station;
  onPress?: (s: Station) => void;
  trailing?: React.ReactNode;
  testID?: string;
};

export function StationRow({ station, onPress, trailing, testID }: RowProps) {
  const { current, status, play } = usePlayer();
  const active = current?.stationuuid === station.stationuuid;
  const isPlaying = active && status === "playing";

  const tags = station.tags
    ? station.tags
        .split(",")
        .filter(Boolean)
        .slice(0, 2)
        .map((t) => t.trim())
        .join(" • ")
    : "";

  const subtitle = [station.country, tags].filter(Boolean).join(" — ");

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        if (onPress) onPress(station);
        else play(station);
      }}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
      testID={testID ?? `station-row-${station.stationuuid}`}
    >
      <StationArt uri={station.favicon} name={station.name} size={52} rounded="md" />
      <View style={styles.meta}>
        <Text numberOfLines={1} style={[styles.title, active && { color: colors.brand }]}>
          {station.name}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={styles.sub}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ?? (
        <View style={styles.playBtn} testID="station-row-play">
          <Ionicons
            name={isPlaying ? "pause" : "play"}
            size={18}
            color={colors.onBrandPrimary}
          />
        </View>
      )}
    </Pressable>
  );
}

type CardProps = { station: Station; onPress?: (s: Station) => void };

export function StationCard({ station, onPress }: CardProps) {
  const { play } = usePlayer();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        (onPress ?? play)(station);
      }}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
      testID={`station-card-${station.stationuuid}`}
    >
      <StationArt uri={station.favicon} name={station.name} size={140} rounded="md" />
      <Text numberOfLines={1} style={styles.cardTitle}>
        {station.name}
      </Text>
      <Text numberOfLines={1} style={styles.cardSub}>
        {station.country || station.tags?.split(",")[0] || "Live"}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  meta: { flex: 1 },
  title: { color: colors.onSurface, fontSize: 15 },
  sub: { color: colors.onSurfaceSecondary, fontSize: 12, marginTop: 2 },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  card: { width: 140, marginRight: spacing.md },
  cardTitle: { color: colors.onSurface, fontSize: 14, marginTop: spacing.sm },
  cardSub: { color: colors.onSurfaceSecondary, fontSize: 12, marginTop: 2 },
});
