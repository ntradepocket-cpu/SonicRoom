// Generic "Show all" screen — driven by ?kind=trending|popular|nearby|recents
// Renders a flat list of stations and reuses the global mini-player.

import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, type Station } from "@/src/api/radio";
import { StationRow } from "@/src/components/Station";
import { library, useFavorites } from "@/src/storage/library";
import { colors, radius, spacing } from "@/src/theme";

type Kind = "trending" | "popular" | "nearby" | "recents" | "favorites";

const FETCHERS: Record<"trending" | "popular", () => Promise<Station[]>> = {
  trending: () => api.trending(100),
  popular: () => api.popular(100),
};

export default function ListScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string; title?: string }>();
  const kind = (params.kind ?? "trending") as Kind;
  const title = params.title ?? "Stations";

  const [list, setList] = useState<Station[] | null>(null);
  const { favorites, toggle } = useFavorites();

  useEffect(() => {
    const ctrl = new AbortController();
    if (kind === "recents") {
      library.getRecents().then(setList);
    } else if (kind === "favorites") {
      library.getFavorites().then(setList);
    } else if (kind === "nearby") {
      api.geoFromClient().then(async (g) => {
        try {
          const n = await api.nearby(100, g.countryCode || undefined);
          setList(n);
        } catch {
          setList([]);
        }
      });
    } else if (FETCHERS[kind as Exclude<Kind, "recents" | "favorites" | "nearby">]) {
      FETCHERS[kind as Exclude<Kind, "recents" | "favorites" | "nearby">]()
        .then(setList)
        .catch(() => setList([]));
    } else {
      setList([]);
    }
    return () => ctrl.abort();
  }, [kind]);

  const trailing = (s: Station) => {
    const isFav = favorites.some((f) => f.stationuuid === s.stationuuid);
    return (
      <Pressable
        hitSlop={8}
        onPress={() => toggle(s)}
        style={styles.heart}
        testID={`list-fav-${s.stationuuid}`}
      >
        <Ionicons
          name={isFav ? "heart" : "heart-outline"}
          size={20}
          color={isFav ? colors.brand : colors.onSurfaceSecondary}
        />
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="list-screen">
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn} testID="list-back">
          <Ionicons name="chevron-back" size={22} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>

      {list == null ? (
        <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xl }} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(s) => s.stationuuid}
          renderItem={({ item }) => <StationRow station={item} trailing={trailing(item)} />}
          ListEmptyComponent={<Text style={styles.empty}>No stations to show.</Text>}
          contentContainerStyle={{ paddingBottom: spacing["3xl"] }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { color: colors.onSurface, fontSize: 22, flex: 1 },
  empty: { color: colors.onSurfaceSecondary, textAlign: "center", marginTop: spacing.xl },
  heart: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
});
