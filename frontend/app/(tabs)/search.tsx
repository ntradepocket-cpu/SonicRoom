// Search stations by name (debounced).

import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, type Station } from "@/src/api/radio";
import { StationRow } from "@/src/components/Station";
import { colors, images, radius, spacing } from "@/src/theme";

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Station[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults(null);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      api
        .search(q, 60, ctrl.signal)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="search-screen">
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <Text style={styles.title}>Search</Text>
        <View style={styles.bar}>
          <Ionicons name="search" size={18} color={colors.onSurfaceSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Station name, e.g. BBC, Radio Paradise"
            placeholderTextColor={colors.onSurfaceSecondary}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            testID="search-input"
          />
          {query.length > 0 && (
            <Ionicons
              name="close-circle"
              size={18}
              color={colors.onSurfaceSecondary}
              onPress={() => setQuery("")}
            />
          )}
        </View>
      </View>

      {query.trim().length === 0 ? (
        <View style={styles.empty} testID="search-empty">
          <Image source={{ uri: images.emptyTower }} style={styles.emptyImg} contentFit="cover" />
          <Text style={styles.emptyTitle}>Search 50,000+ stations</Text>
          <Text style={styles.emptySub}>
            Find your favorite station by name. Try “Jazz FM”, “BBC Radio 1”, or “KEXP”.
          </Text>
        </View>
      ) : loading ? (
        <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xl }} />
      ) : (
        <FlatList
          data={results ?? []}
          keyExtractor={(s) => s.stationuuid}
          renderItem={({ item }) => <StationRow station={item} />}
          ListEmptyComponent={
            <Text style={styles.noResult}>No stations match “{query}”.</Text>
          }
          contentContainerStyle={{ paddingBottom: spacing["3xl"], paddingTop: spacing.sm }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  title: { color: colors.onSurface, fontSize: 28 },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: spacing.sm,
  },
  input: { flex: 1, color: colors.onSurface, fontSize: 15 },
  empty: { padding: spacing.xl, alignItems: "center", marginTop: spacing.xl, gap: spacing.md },
  emptyImg: { width: 140, height: 140, borderRadius: radius.lg, opacity: 0.7 },
  emptyTitle: { color: colors.onSurface, fontSize: 18, marginTop: spacing.md },
  emptySub: {
    color: colors.onSurfaceSecondary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  noResult: {
    color: colors.onSurfaceSecondary,
    textAlign: "center",
    marginTop: spacing.xl,
  },
});
