// Browse by Country or Genre. Segmented control at top.

import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, type Country, type Genre, type Station } from "@/src/api/radio";
import { StationRow } from "@/src/components/Station";
import { colors, radius, spacing } from "@/src/theme";

type Mode = "country" | "genre";

export default function BrowseScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("country");
  const [countries, setCountries] = useState<Country[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [stations, setStations] = useState<Station[] | null>(null);
  const [loadingTaxonomy, setLoadingTaxonomy] = useState(true);
  const [loadingStations, setLoadingStations] = useState(false);

  // Initial fetch of taxonomy.
  useEffect(() => {
    const ctrl = new AbortController();
    setLoadingTaxonomy(true);
    Promise.all([api.countries(ctrl.signal), api.genres(ctrl.signal)])
      .then(([c, g]) => {
        setCountries(c);
        setGenres(g);
      })
      .catch(() => {})
      .finally(() => setLoadingTaxonomy(false));
    return () => ctrl.abort();
  }, []);

  // When user selects something, load stations.
  const loadStations = useCallback(
    async (mode: Mode, key: string) => {
      setLoadingStations(true);
      setStations(null);
      try {
        const fn = mode === "country" ? api.byCountry : api.byGenre;
        const list = await fn(key, 60);
        setStations(list);
      } catch {
        setStations([]);
      } finally {
        setLoadingStations(false);
      }
    },
    [],
  );

  const selectTaxonomy = useCallback(
    (key: string) => {
      setSelected(key);
      loadStations(mode, key);
    },
    [loadStations, mode],
  );

  const switchMode = useCallback((next: Mode) => {
    setMode(next);
    setSelected(null);
    setStations(null);
  }, []);

  const items = useMemo(
    () =>
      mode === "country"
        ? countries.map((c) => ({ key: c.iso_3166_1, label: c.name, count: c.stationcount }))
        : genres.map((g) => ({ key: g.name, label: g.name, count: g.stationcount })),
    [mode, countries, genres],
  );

  const selectedLabel = items.find((i) => i.key === selected)?.label;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="browse-screen">
      {/* Sticky header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <Text style={styles.title}>Browse</Text>
        <View style={styles.segment}>
          <SegmentBtn label="Country" active={mode === "country"} onPress={() => switchMode("country")} testID="browse-segment-country" />
          <SegmentBtn label="Genre" active={mode === "genre"} onPress={() => switchMode("genre")} testID="browse-segment-genre" />
        </View>
      </View>

      {selected ? (
        // Station list for selected category
        <View style={{ flex: 1 }}>
          <View style={styles.crumb}>
            <Pressable
              onPress={() => {
                setSelected(null);
                setStations(null);
              }}
              hitSlop={8}
              style={styles.backBtn}
              testID="browse-back"
            >
              <Ionicons name="chevron-back" size={18} color={colors.onSurface} />
            </Pressable>
            <Text style={styles.crumbText} numberOfLines={1}>
              {selectedLabel}
            </Text>
          </View>
          {loadingStations ? (
            <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xl }} />
          ) : (
            <FlatList
              data={stations ?? []}
              keyExtractor={(s) => s.stationuuid}
              renderItem={({ item }) => <StationRow station={item} />}
              ListEmptyComponent={
                <Text style={styles.empty}>No stations available right now.</Text>
              }
              contentContainerStyle={{ paddingBottom: spacing["3xl"] }}
            />
          )}
        </View>
      ) : loadingTaxonomy ? (
        <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xl }} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => `${mode}-${i.key}`}
          numColumns={2}
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.md,
            paddingBottom: spacing["3xl"],
            gap: spacing.md,
          }}
          columnWrapperStyle={{ gap: spacing.md }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => selectTaxonomy(item.key)}
              style={styles.tile}
              testID={`browse-tile-${item.key}`}
            >
              <Text style={styles.tileLabel} numberOfLines={2}>
                {item.label}
              </Text>
              <Text style={styles.tileCount}>
                {item.count.toLocaleString()} stations
              </Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

function SegmentBtn({
  label,
  active,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.segmentBtn, active && styles.segmentBtnOn]}
      testID={testID}
    >
      <Text style={[styles.segmentLabel, active && styles.segmentLabelOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  title: { color: colors.onSurface, fontSize: 28 },
  segment: {
    flexDirection: "row",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.pill,
    padding: 4,
    alignSelf: "flex-start",
  },
  segmentBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  segmentBtnOn: { backgroundColor: colors.brand },
  segmentLabel: { color: colors.onSurfaceSecondary, fontSize: 13 },
  segmentLabelOn: { color: colors.onBrandPrimary },
  tile: {
    flex: 1,
    minHeight: 92,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "space-between",
  },
  tileLabel: { color: colors.onSurface, fontSize: 15 },
  tileCount: { color: colors.onSurfaceSecondary, fontSize: 11, marginTop: spacing.sm },
  crumb: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  crumbText: { color: colors.onSurface, fontSize: 16, flex: 1 },
  empty: {
    color: colors.onSurfaceSecondary,
    textAlign: "center",
    marginTop: spacing.xl,
  },
});
