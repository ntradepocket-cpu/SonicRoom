// Home — Featured hero, Trending row, Popular row, Recently played row.

import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, type Station } from "@/src/api/radio";
import { StationCard, StationRow } from "@/src/components/Station";
import { usePlayer } from "@/src/context/PlayerContext";
import { useRecents } from "@/src/storage/library";
import { colors, images, radius, spacing } from "@/src/theme";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { play } = usePlayer();
  const { recents } = useRecents();

  const [trending, setTrending] = useState<Station[] | null>(null);
  const [popular, setPopular] = useState<Station[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    Promise.all([api.trending(30, ctrl.signal), api.popular(30, ctrl.signal)])
      .then(([t, p]) => {
        setTrending(t);
        setPopular(p);
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setError(e?.message ?? "Failed to load");
      });
    return () => ctrl.abort();
  }, []);

  const featured = trending?.[0];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingTop: insets.top + spacing.sm }}
      testID="home-screen"
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>Live · Global</Text>
          <Text style={styles.headline} testID="home-headline">
            GlobTuner
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/search")}
          hitSlop={8}
          style={styles.headerIcon}
          testID="home-search-shortcut"
        >
          <Ionicons name="search" size={20} color={colors.onSurface} />
        </Pressable>
      </View>

      {/* Featured hero */}
      <Pressable
        onPress={() => featured && play(featured)}
        style={styles.hero}
        disabled={!featured}
        testID="home-hero"
      >
        <Image
          source={{ uri: featured?.favicon || images.hero }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={250}
        />
        <LinearGradient
          colors={["rgba(0,0,0,0.05)", "rgba(0,0,0,0.85)"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroContent}>
          <View style={styles.heroTagRow}>
            <View style={styles.liveDot} />
            <Text style={styles.heroTag}>LIVE NOW</Text>
          </View>
          <Text style={styles.heroTitle} numberOfLines={2}>
            {featured?.name ?? "Tune into the world"}
          </Text>
          <Text style={styles.heroSub} numberOfLines={1}>
            {featured?.country ? `${featured.country} · ` : ""}
            {featured?.tags?.split(",")[0] ?? "Curated trending stations from every continent"}
          </Text>
          <View style={styles.heroPlayBtn}>
            <Ionicons name="play" size={18} color={colors.onBrandPrimary} />
            <Text style={styles.heroPlayBtnText}>Play featured</Text>
          </View>
        </View>
      </Pressable>

      {/* Trending globally */}
      <SectionHeader title="Trending globally" />
      <HorizontalList loading={trending == null} stations={trending} />

      {/* Recently played */}
      {recents.length > 0 && (
        <>
          <SectionHeader title="Recently played" />
          <View style={{ marginTop: spacing.xs }}>
            {recents.slice(0, 5).map((s) => (
              <StationRow key={s.stationuuid} station={s} />
            ))}
          </View>
        </>
      )}

      {/* Popular / Top voted */}
      <SectionHeader title="Listener favorites" />
      <View style={{ marginTop: spacing.xs }}>
        {(popular ?? []).slice(0, 6).map((s) => (
          <StationRow key={s.stationuuid} station={s} />
        ))}
        {popular == null && <ActivityIndicator color={colors.brand} style={{ margin: spacing.lg }} />}
      </View>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <View style={{ height: spacing["2xl"] }} />
    </ScrollView>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function HorizontalList({
  stations,
  loading,
}: {
  stations: Station[] | null;
  loading: boolean;
}) {
  if (loading) {
    return (
      <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.lg }}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.sm }}
    >
      {(stations ?? []).slice(0, 15).map((s) => (
        <StationCard key={s.stationuuid} station={s} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  kicker: { color: colors.brand, fontSize: 12, letterSpacing: 1.4 },
  headline: { color: colors.onSurface, fontSize: 28, marginTop: 2 },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    height: 240,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    borderRadius: radius.lg,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  heroContent: { padding: spacing.lg, gap: 4 },
  heroTagRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand },
  heroTag: { color: colors.brand, fontSize: 11, letterSpacing: 1.5 },
  heroTitle: { color: colors.onSurface, fontSize: 24, marginTop: 2 },
  heroSub: { color: colors.onSurfaceSecondary, fontSize: 13 },
  heroPlayBtn: {
    alignSelf: "flex-start",
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.brand,
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  heroPlayBtnText: { color: colors.onBrandPrimary, fontSize: 13 },
  sectionHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xs,
  },
  sectionTitle: { color: colors.onSurface, fontSize: 18 },
  errorBox: {
    margin: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.error,
  },
  errorText: { color: colors.error, fontSize: 13 },
});
