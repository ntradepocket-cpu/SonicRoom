// Immersive full-screen Now Playing.
// Background = blurred station art + dark scrim. Foreground = album art,
// title, country/tags, play/pause, favorite, sleep timer.

import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { StationArt } from "@/src/components/StationArt";
import { usePlayer } from "@/src/context/PlayerContext";
import { useFavorites } from "@/src/storage/library";
import { colors, images, radius, spacing } from "@/src/theme";

const SLEEP_OPTIONS = [
  { label: "Off", minutes: null as number | null },
  { label: "15 min", minutes: 15 },
  { label: "30 min", minutes: 30 },
  { label: "45 min", minutes: 45 },
  { label: "1 hour", minutes: 60 },
];

export default function PlayerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { current, status, toggle, stop, sleepEndsAt, setSleepMinutes } = usePlayer();
  const { favorites, toggle: toggleFav } = useFavorites();
  const [sleepOpen, setSleepOpen] = useState(false);

  const isFav = useMemo(
    () => !!current && favorites.some((s) => s.stationuuid === current.stationuuid),
    [favorites, current],
  );

  const bg = current?.favicon || images.neonLime;
  const isBusy = status === "loading";
  const isPlaying = status === "playing";

  // Live sleep countdown label
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!sleepEndsAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [sleepEndsAt]);
  const sleepLabel = sleepEndsAt
    ? formatRemaining(Math.max(0, sleepEndsAt - now))
    : "Sleep";

  if (!current) {
    // Defensive fallback — close modal if no current station.
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.closeBtn}>
          <Ionicons name="chevron-down" size={24} color={colors.onSurface} />
        </Pressable>
        <View style={styles.center}>
          <Text style={{ color: colors.onSurfaceSecondary }}>Nothing playing</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root} testID="player-screen">
      {/* Blurred background derived from cover art */}
      <Image
        source={{ uri: bg }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        blurRadius={40}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.78)" }]} />
      <LinearGradient
        colors={["rgba(0,0,0,0.0)", "rgba(0,0,0,0.85)"]}
        style={[StyleSheet.absoluteFill, { top: "50%" }]}
      />

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.iconShell}
          testID="player-close"
        >
          <Ionicons name="chevron-down" size={22} color={colors.onSurface} />
        </Pressable>
        <View style={{ alignItems: "center" }}>
          <Text style={styles.kicker}>NOW PLAYING</Text>
          <Text style={styles.topCountry} numberOfLines={1}>
            {current.country || "Global"}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            toggleFav(current);
          }}
          hitSlop={12}
          style={styles.iconShell}
          testID="player-favorite"
        >
          <Ionicons
            name={isFav ? "heart" : "heart-outline"}
            size={22}
            color={isFav ? colors.brand : colors.onSurface}
          />
        </Pressable>
      </View>

      {/* Album art */}
      <View style={styles.artWrap}>
        <StationArt uri={current.favicon} name={current.name} size={280} rounded="lg" />
      </View>

      {/* Meta */}
      <View style={styles.meta}>
        <Text style={styles.title} numberOfLines={2} testID="player-title">
          {current.name}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {[current.country, current.tags?.split(",")[0]?.trim()].filter(Boolean).join(" • ") ||
            "Live broadcast"}
        </Text>
        {current.bitrate ? (
          <Text style={styles.codec}>
            {current.codec?.toUpperCase()}
            {current.bitrate ? ` · ${current.bitrate} kbps` : ""}
          </Text>
        ) : null}
      </View>

      {/* Visualiser line (decorative — equal-height bars) */}
      <View style={styles.visualizer}>
        {Array.from({ length: 36 }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              {
                height: 6 + Math.abs(Math.sin((i + (isPlaying ? Date.now() / 250 : 0)) / 3)) * 22,
                opacity: isPlaying ? 0.85 : 0.25,
              },
            ]}
          />
        ))}
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        <Pressable
          onPress={() => setSleepOpen(true)}
          hitSlop={10}
          style={styles.sideBtn}
          testID="player-sleep"
        >
          <Ionicons
            name="moon-outline"
            size={22}
            color={sleepEndsAt ? colors.brand : colors.onSurface}
          />
          <Text
            style={[styles.sideLabel, sleepEndsAt && { color: colors.brand }]}
            numberOfLines={1}
          >
            {sleepLabel}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            toggle();
          }}
          style={styles.playBtn}
          testID="player-toggle"
        >
          {isBusy ? (
            <ActivityIndicator color={colors.onBrandPrimary} size="large" />
          ) : (
            <Ionicons name={isPlaying ? "pause" : "play"} size={36} color={colors.onBrandPrimary} />
          )}
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            stop();
            router.back();
          }}
          hitSlop={10}
          style={styles.sideBtn}
          testID="player-stop"
        >
          <Ionicons name="stop-outline" size={22} color={colors.onSurface} />
          <Text style={styles.sideLabel}>Stop</Text>
        </Pressable>
      </View>

      {status === "error" && (
        <View style={styles.errBox}>
          <Text style={styles.errText}>Stream offline. Try another station.</Text>
        </View>
      )}

      {/* Sleep timer modal */}
      <Modal visible={sleepOpen} transparent animationType="fade" onRequestClose={() => setSleepOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setSleepOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <BlurView intensity={70} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(18,18,18,0.8)" }]} />
            <Text style={styles.sheetTitle}>Sleep timer</Text>
            {SLEEP_OPTIONS.map((opt) => (
              <Pressable
                key={opt.label}
                onPress={() => {
                  setSleepMinutes(opt.minutes);
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                    () => {},
                  );
                  setSleepOpen(false);
                }}
                style={styles.sheetRow}
                testID={`sleep-option-${opt.minutes ?? "off"}`}
              >
                <Text style={styles.sheetRowText}>{opt.label}</Text>
                {((opt.minutes == null && sleepEndsAt == null) ||
                  (opt.minutes != null && sleepEndsAt != null)) && (
                  <Ionicons name="checkmark" size={20} color={colors.brand} />
                )}
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function formatRemaining(ms: number) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  closeBtn: { padding: spacing.lg },
  topBar: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconShell: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: "rgba(30,30,30,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: { color: colors.brand, fontSize: 11, letterSpacing: 1.6 },
  topCountry: { color: colors.onSurfaceSecondary, fontSize: 12, marginTop: 2 },
  artWrap: { alignItems: "center", marginTop: spacing.xl },
  meta: { paddingHorizontal: spacing.xl, marginTop: spacing.xl, alignItems: "center" },
  title: { color: colors.onSurface, fontSize: 26, textAlign: "center" },
  subtitle: { color: colors.onSurfaceSecondary, fontSize: 13, marginTop: spacing.xs },
  codec: {
    color: colors.brand,
    fontSize: 11,
    letterSpacing: 1.4,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.brandSecondary,
  },
  visualizer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    gap: 4,
    marginTop: spacing.xl,
    height: 28,
  },
  bar: { width: 3, backgroundColor: colors.brand, borderRadius: 2 },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: spacing.xl,
    marginTop: spacing.xl,
  },
  sideBtn: { alignItems: "center", gap: 6, width: 88 },
  sideLabel: { color: colors.onSurface, fontSize: 12 },
  playBtn: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.brand,
    shadowOpacity: 0.4,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
  },
  errBox: {
    margin: spacing.lg,
    padding: spacing.md,
    backgroundColor: "rgba(255,23,68,0.15)",
    borderRadius: radius.md,
    borderColor: colors.error,
    borderWidth: 1,
  },
  errText: { color: colors.error, textAlign: "center", fontSize: 13 },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    overflow: "hidden",
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  sheetTitle: {
    color: colors.onSurface,
    fontSize: 16,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  sheetRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  sheetRowText: { color: colors.onSurface, fontSize: 15 },
});
