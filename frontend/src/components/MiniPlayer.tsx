// Frosted glass docked player above the bottom tab bar.

import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { usePlayer } from "@/src/context/PlayerContext";
import { StationArt } from "@/src/components/StationArt";
import { colors, radius, spacing } from "@/src/theme";

export function MiniPlayer({ bottomOffset = 0 }: { bottomOffset?: number }) {
  const { current, status, toggle, stop } = usePlayer();
  const router = useRouter();

  if (!current) return null;

  const isBusy = status === "loading";
  const isPlaying = status === "playing";

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outer, { bottom: bottomOffset }]}
      testID="mini-player"
    >
      <Pressable
        onPress={() => router.push("/player")}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
        testID="mini-player-open"
      >
        <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.tint} />
        <StationArt
          uri={current.favicon}
          name={current.name}
          size={44}
          rounded="md"
          style={{ marginRight: spacing.md }}
        />
        <View style={styles.meta}>
          <Text numberOfLines={1} style={styles.title} testID="mini-player-title">
            {current.name}
          </Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {current.country || current.tags?.split(",")[0] || "Live"}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            toggle();
          }}
          hitSlop={12}
          style={styles.iconButton}
          testID="mini-player-toggle"
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={colors.brand} />
          ) : (
            <Ionicons
              name={isPlaying ? "pause" : "play"}
              size={22}
              color={colors.brand}
            />
          )}
        </Pressable>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            stop();
          }}
          hitSlop={12}
          style={styles.iconButton}
          testID="mini-player-stop"
        >
          <Ionicons name="close" size={20} color={colors.onSurfaceSecondary} />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 64,
  },
  tint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(18,18,18,0.55)",
  },
  meta: { flex: 1, marginRight: spacing.sm },
  title: { color: colors.onSurface, fontSize: 14 },
  subtitle: { color: colors.onSurfaceSecondary, fontSize: 12, marginTop: 2 },
  iconButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.xs,
  },
});
