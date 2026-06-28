// Favourites + Recently played, with swipe-to-unfavorite action via heart icon.

import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { type Station } from "@/src/api/radio";
import { StationRow } from "@/src/components/Station";
import { colors, images, radius, spacing } from "@/src/theme";
import { library, useFavorites, useRecents } from "@/src/storage/library";

type Tab = "favorites" | "recent";

export default function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const { favorites, toggle, refresh: refreshFavs } = useFavorites();
  const { recents, refresh: refreshRecents } = useRecents();
  const [tab, setTab] = useState<Tab>("favorites");

  const list = tab === "favorites" ? favorites : recents;

  const trailing = (s: Station) =>
    tab === "favorites" ? (
      <Pressable
        hitSlop={8}
        onPress={() => toggle(s)}
        style={styles.iconBtn}
        testID={`favorite-toggle-${s.stationuuid}`}
      >
        <Ionicons name="heart" size={20} color={colors.brand} />
      </Pressable>
    ) : (
      <Pressable
        hitSlop={8}
        onPress={async () => {
          await library.toggleFavorite(s);
          refreshFavs();
        }}
        style={styles.iconBtn}
        testID={`recent-fav-${s.stationuuid}`}
      >
        <Ionicons name="heart-outline" size={20} color={colors.onSurfaceSecondary} />
      </Pressable>
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="favorites-screen">
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <Text style={styles.title}>Library</Text>
        <View style={styles.segment}>
          <Seg
            label="Favorites"
            active={tab === "favorites"}
            onPress={() => setTab("favorites")}
            testID="favorites-tab-favorites"
          />
          <Seg
            label="Recently Played"
            active={tab === "recent"}
            onPress={() => setTab("recent")}
            testID="favorites-tab-recent"
          />
        </View>
      </View>

      {list.length === 0 ? (
        <View style={styles.empty}>
          <Image source={{ uri: images.neonLime }} style={styles.emptyImg} contentFit="cover" />
          <Text style={styles.emptyTitle}>
            {tab === "favorites" ? "No favorites yet" : "Nothing recent"}
          </Text>
          <Text style={styles.emptySub}>
            {tab === "favorites"
              ? "Tap the heart on a station to keep it close."
              : "Stations you play will appear here."}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingTop: spacing.sm, paddingBottom: spacing["3xl"] }}
          onScrollBeginDrag={() => {
            if (tab === "recent") refreshRecents();
          }}
        >
          {list.map((s) => (
            <StationRow key={s.stationuuid} station={s} trailing={trailing(s)} />
          ))}
          {tab === "recent" && (
            <Pressable
              onPress={async () => {
                await library.clearRecents();
                refreshRecents();
              }}
              style={styles.clearBtn}
              testID="favorites-clear-recent"
            >
              <Text style={styles.clearText}>Clear recently played</Text>
            </Pressable>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function Seg({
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
      style={[styles.segBtn, active && styles.segBtnOn]}
      testID={testID}
    >
      <Text style={[styles.segLabel, active && styles.segLabelOn]}>{label}</Text>
    </Pressable>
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
  segment: {
    flexDirection: "row",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.pill,
    padding: 4,
    alignSelf: "flex-start",
  },
  segBtn: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill },
  segBtnOn: { backgroundColor: colors.brand },
  segLabel: { color: colors.onSurfaceSecondary, fontSize: 13 },
  segLabelOn: { color: colors.onBrandPrimary },
  empty: { padding: spacing.xl, alignItems: "center", marginTop: spacing.xl, gap: spacing.md },
  emptyImg: { width: 140, height: 140, borderRadius: radius.lg, opacity: 0.7 },
  emptyTitle: { color: colors.onSurface, fontSize: 18, marginTop: spacing.md },
  emptySub: { color: colors.onSurfaceSecondary, fontSize: 13, textAlign: "center" },
  iconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  clearBtn: { padding: spacing.lg, alignItems: "center" },
  clearText: { color: colors.onSurfaceSecondary, fontSize: 13 },
});
