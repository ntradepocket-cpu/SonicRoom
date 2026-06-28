// Premium Browse screen: Country → Language → Stations (3 levels).
// For Genre mode: Genre → Stations (2 levels).

import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, type Country, type Genre, type Station } from "@/src/api/radio";
import { StationRow } from "@/src/components/Station";
import { colors, radius, spacing } from "@/src/theme";

type Mode = "country" | "genre";
type Level = "root" | "language" | "stations";

type LanguageItem = { name: string; key: string; stationcount: number };

// ISO 3166-1 alpha-2 → flag emoji via regional indicator symbols.
function flagEmoji(cc: string): string {
  if (!cc || cc.length !== 2) return "📡";
  const base = 0x1f1e6;
  const a = cc.toUpperCase().charCodeAt(0) - 65;
  const b = cc.toUpperCase().charCodeAt(1) - 65;
  return String.fromCodePoint(base + a) + String.fromCodePoint(base + b);
}

// Per-country accent gradient (subtle tint behind the tile).
const COUNTRY_TINT: Record<string, [string, string]> = {
  US: ["#1a2e5a", "#0a1429"],
  GB: ["#2b1a4d", "#1a0f33"],
  AU: ["#1f3b2d", "#0f1f17"],
  NZ: ["#1a2e3a", "#0a1722"],
  CA: ["#4a1f1f", "#2a0f0f"],
  IN: ["#4d3a1a", "#2b1f0a"],
  IE: ["#1f4a2a", "#0f2417"],
  ES: ["#4d2a1a", "#291710"],
  DE: ["#3a3a1a", "#1f1f0a"],
  FR: ["#1f2a4d", "#101733"],
};

export default function BrowseScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("country");
  const [countries, setCountries] = useState<Country[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loadingTaxonomy, setLoadingTaxonomy] = useState(true);

  // Drill state for COUNTRY flow
  const [country, setCountry] = useState<Country | null>(null);
  const [languages, setLanguages] = useState<LanguageItem[] | null>(null);
  const [language, setLanguage] = useState<LanguageItem | null>(null);
  const [langSort, setLangSort] = useState<"popular" | "alpha">("popular");

  // Drill state for GENRE flow
  const [genre, setGenre] = useState<Genre | null>(null);

  const [stations, setStations] = useState<Station[] | null>(null);
  const [loadingStations, setLoadingStations] = useState(false);

  // Initial taxonomy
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

  const switchMode = useCallback((next: Mode) => {
    setMode(next);
    setCountry(null);
    setLanguages(null);
    setLanguage(null);
    setGenre(null);
    setStations(null);
  }, []);

  // --- Country → Languages
  const selectCountry = useCallback(async (c: Country) => {
    setCountry(c);
    setLanguages(null);
    try {
      const langs = await api.languagesByCountry(c.iso_3166_1, 20);
      setLanguages(langs);
    } catch {
      setLanguages([]);
    }
  }, []);

  // --- Language → Stations (or country → "all languages")
  const selectLanguage = useCallback(async (c: Country, lang: LanguageItem | null) => {
    setLanguage(lang);
    setStations(null);
    setLoadingStations(true);
    try {
      const list = await api.byCountry(c.iso_3166_1, 80, lang?.key);
      setStations(list);
    } catch {
      setStations([]);
    } finally {
      setLoadingStations(false);
    }
  }, []);

  // --- Genre → Stations
  const selectGenre = useCallback(async (g: Genre) => {
    setGenre(g);
    setStations(null);
    setLoadingStations(true);
    try {
      const list = await api.byGenre(g.name, 80);
      setStations(list);
    } catch {
      setStations([]);
    } finally {
      setLoadingStations(false);
    }
  }, []);

  // Compute current level
  const level: Level = useMemo(() => {
    if (mode === "country") {
      if (language) return "stations";
      if (country) return "language";
      return "root";
    }
    return genre ? "stations" : "root";
  }, [mode, country, language, genre]);

  const goBack = useCallback(() => {
    if (mode === "country") {
      if (level === "stations") {
        setLanguage(null);
        setStations(null);
      } else if (level === "language") {
        setCountry(null);
        setLanguages(null);
      }
    } else {
      setGenre(null);
      setStations(null);
    }
  }, [mode, level]);

  const headerTitle =
    level === "stations"
      ? mode === "country"
        ? `${country?.name} · ${language?.name ?? "All"}`
        : (genre?.name ?? "Stations")
      : level === "language"
        ? country?.name ?? "Languages"
        : "Browse";

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="browse-screen">
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        {level !== "root" && (
          <Pressable onPress={goBack} hitSlop={10} style={styles.backBtn} testID="browse-back">
            <Ionicons name="chevron-back" size={20} color={colors.onSurface} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          {level !== "root" && (
            <Text style={styles.kicker} numberOfLines={1}>
              {mode === "country" ? "COUNTRY" : "GENRE"}
            </Text>
          )}
          <Text style={styles.title} numberOfLines={1}>
            {headerTitle}
          </Text>
        </View>
      </View>

      {level === "root" && (
        <View style={styles.segmentWrap}>
          <View style={styles.segment}>
            <Seg label="Country" active={mode === "country"} onPress={() => switchMode("country")} testID="browse-segment-country" />
            <Seg label="Genre" active={mode === "genre"} onPress={() => switchMode("genre")} testID="browse-segment-genre" />
          </View>
        </View>
      )}

      {/* Body */}
      {level === "root" && loadingTaxonomy && (
        <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xl }} />
      )}

      {/* COUNTRY TILES */}
      {level === "root" && mode === "country" && !loadingTaxonomy && (
        <FlatList
          data={countries}
          keyExtractor={(c) => c.iso_3166_1}
          numColumns={2}
          contentContainerStyle={styles.gridContent}
          columnWrapperStyle={{ gap: spacing.md }}
          renderItem={({ item }) => <CountryTile country={item} onPress={() => selectCountry(item)} />}
        />
      )}

      {/* GENRE TILES */}
      {level === "root" && mode === "genre" && !loadingTaxonomy && (
        <FlatList
          data={genres.filter((g) => g.stationcount > 0)}
          keyExtractor={(g) => g.name}
          numColumns={2}
          contentContainerStyle={styles.gridContent}
          columnWrapperStyle={{ gap: spacing.md }}
          renderItem={({ item }) => <GenreTile genre={item} onPress={() => selectGenre(item)} />}
        />
      )}

      {/* LANGUAGE LIST (after selecting a country) */}
      {level === "language" && country && (
        <ScrollView contentContainerStyle={{ paddingBottom: spacing["3xl"] }}>
          {/* Hero card for the selected country */}
          <CountryHero country={country} />

          {/* "All languages" pseudo-option */}
          <View style={styles.langHeader}>
            <Text style={styles.sectionLabel}>Pick a language</Text>
            <Pressable
              onPress={() => setLangSort((s) => (s === "popular" ? "alpha" : "popular"))}
              hitSlop={8}
              style={styles.sortBtn}
              testID="lang-sort-toggle"
            >
              <Ionicons
                name={langSort === "alpha" ? "text" : "trending-up"}
                size={14}
                color={colors.brand}
              />
              <Text style={styles.sortText}>
                {langSort === "alpha" ? "A–Z" : "Popular"}
              </Text>
            </Pressable>
          </View>
          <LanguagePill
            label="All languages"
            count={country.stationcount}
            onPress={() => selectLanguage(country, null)}
            testID="lang-all"
          />

          {languages == null ? (
            <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.lg }} />
          ) : languages.length === 0 ? (
            <Text style={styles.muted}>No language data available.</Text>
          ) : (
            (langSort === "alpha"
              ? [...languages].sort((a, b) => a.name.localeCompare(b.name))
              : languages
            ).map((l) => (
              <LanguagePill
                key={l.key}
                label={l.name}
                count={l.stationcount}
                onPress={() => selectLanguage(country, l)}
                testID={`lang-${l.key}`}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* STATIONS */}
      {level === "stations" && (
        loadingStations ? (
          <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xl }} />
        ) : (
          <FlatList
            data={stations ?? []}
            keyExtractor={(s) => s.stationuuid}
            renderItem={({ item }) => <StationRow station={item} />}
            ListEmptyComponent={<Text style={styles.muted}>No stations match.</Text>}
            contentContainerStyle={{ paddingBottom: spacing["3xl"], paddingTop: spacing.md }}
          />
        )
      )}
    </View>
  );
}

// ---------- Components ----------

function CountryTile({ country, onPress }: { country: Country; onPress: () => void }) {
  const tint = COUNTRY_TINT[country.iso_3166_1] ?? ["#1f1f1f", "#101010"];
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] }]}
      testID={`browse-tile-${country.iso_3166_1}`}
    >
      <LinearGradient
        colors={tint}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.tileShine} />
      <Text style={styles.flag}>{flagEmoji(country.iso_3166_1)}</Text>
      <Text style={styles.tileTitle} numberOfLines={1}>
        {country.name}
      </Text>
      <View style={styles.tileFooter}>
        <Text style={styles.tileCount}>{country.stationcount.toLocaleString()} stations</Text>
        <View style={styles.codeBadge}>
          <Text style={styles.codeBadgeText}>{country.iso_3166_1}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function GenreTile({ genre, onPress }: { genre: Genre; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, styles.genreTile, pressed && { opacity: 0.85 }]}
      testID={`browse-genre-${genre.name}`}
    >
      <Text style={[styles.tileTitle, { textTransform: "capitalize" }]} numberOfLines={1}>
        {genre.name}
      </Text>
      <Text style={styles.tileCount}>{genre.stationcount.toLocaleString()} stations</Text>
    </Pressable>
  );
}

function CountryHero({ country }: { country: Country }) {
  const tint = COUNTRY_TINT[country.iso_3166_1] ?? ["#1f1f1f", "#101010"];
  return (
    <View style={styles.heroWrap} testID="country-hero">
      <LinearGradient
        colors={tint}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.heroRow}>
        <Text style={styles.heroFlag}>{flagEmoji(country.iso_3166_1)}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroCountry}>{country.name}</Text>
          <Text style={styles.heroStations}>
            {country.stationcount.toLocaleString()} stations available
          </Text>
        </View>
      </View>
    </View>
  );
}

function LanguagePill({
  label,
  count,
  onPress,
  testID,
}: {
  label: string;
  count: number;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.langRow, pressed && { backgroundColor: colors.surfaceTertiary }]}
      testID={testID}
    >
      <View style={styles.langGlyph}>
        <Text style={styles.langGlyphText}>{label.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.langName}>{label}</Text>
        <Text style={styles.langCount}>{count.toLocaleString()} stations</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceSecondary} />
    </Pressable>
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

// ---------- Styles ----------

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "flex-end",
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
    marginBottom: 2,
  },
  kicker: { color: colors.brand, fontSize: 11, letterSpacing: 1.5, marginBottom: 2 },
  title: { color: colors.onSurface, fontSize: 26 },

  segmentWrap: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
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

  gridContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing["3xl"],
    gap: spacing.md,
  },

  // Tiles
  tile: {
    flex: 1,
    aspectRatio: 1.05,
    borderRadius: radius.lg,
    overflow: "hidden",
    padding: spacing.lg,
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.border,
  },
  tileShine: {
    position: "absolute",
    top: -40,
    right: -40,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  flag: { fontSize: 40, lineHeight: 48 },
  tileTitle: { color: colors.onSurface, fontSize: 17, marginTop: spacing.sm },
  tileFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xs,
  },
  tileCount: { color: colors.onSurfaceSecondary, fontSize: 11 },
  codeBadge: {
    backgroundColor: "rgba(204,255,0,0.12)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  codeBadgeText: { color: colors.brand, fontSize: 10, letterSpacing: 1 },
  genreTile: { backgroundColor: colors.surfaceSecondary, aspectRatio: 1.6 },

  // Country hero (level 2 header)
  heroWrap: {
    margin: spacing.lg,
    borderRadius: radius.lg,
    overflow: "hidden",
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  heroFlag: { fontSize: 64, lineHeight: 72 },
  heroCountry: { color: colors.onSurface, fontSize: 24 },
  heroStations: { color: colors.onSurfaceSecondary, fontSize: 13, marginTop: 2 },

  // Language list
  sectionLabel: {
    color: colors.onSurfaceSecondary,
    fontSize: 11,
    letterSpacing: 1.5,
  },
  langHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  sortBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.brandSecondary,
  },
  sortText: { color: colors.brand, fontSize: 11, letterSpacing: 1 },
  langRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  langGlyph: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  langGlyphText: { color: colors.brand, fontSize: 18 },
  langName: { color: colors.onSurface, fontSize: 15 },
  langCount: { color: colors.onSurfaceSecondary, fontSize: 12, marginTop: 2 },

  muted: {
    color: colors.onSurfaceSecondary,
    textAlign: "center",
    marginTop: spacing.xl,
  },
});
