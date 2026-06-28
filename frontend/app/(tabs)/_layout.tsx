// Bottom tabs with a docked frosted-glass mini-player above them.

import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MiniPlayer } from "@/src/components/MiniPlayer";
import { usePlayer } from "@/src/context/PlayerContext";
import { colors, spacing } from "@/src/theme";

const TAB_BAR_HEIGHT = 60;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { current } = usePlayer();

  // Add space at the bottom of every screen so content isn't hidden behind
  // the tab bar (+ optional mini-player).
  const miniPlayerHeight = current ? 72 : 0;
  const sceneBottomPad = TAB_BAR_HEIGHT + insets.bottom + miniPlayerHeight + spacing.md;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.brand,
          tabBarInactiveTintColor: colors.onSurfaceSecondary,
          tabBarShowLabel: true,
          tabBarLabelStyle: { fontSize: 11, marginTop: -2, marginBottom: 4 },
          tabBarStyle: {
            position: "absolute",
            height: TAB_BAR_HEIGHT + insets.bottom,
            paddingBottom: insets.bottom,
            paddingTop: 6,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.border,
            backgroundColor: "rgba(8,8,8,0.85)",
          },
          tabBarBackground: () => (
            <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} />
          ),
          sceneStyle: { backgroundColor: colors.surface, paddingBottom: sceneBottomPad },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? "radio" : "radio-outline"} size={22} color={color} />
            ),
            tabBarButtonTestID: "tab-home",
          }}
        />
        <Tabs.Screen
          name="browse"
          options={{
            title: "Browse",
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? "globe" : "globe-outline"} size={22} color={color} />
            ),
            tabBarButtonTestID: "tab-browse",
          }}
        />
        <Tabs.Screen
          name="search"
          options={{
            title: "Search",
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? "search" : "search-outline"} size={22} color={color} />
            ),
            tabBarButtonTestID: "tab-search",
          }}
        />
        <Tabs.Screen
          name="favorites"
          options={{
            title: "Favorites",
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? "heart" : "heart-outline"} size={22} color={color} />
            ),
            tabBarButtonTestID: "tab-favorites",
          }}
        />
      </Tabs>
      <MiniPlayer bottomOffset={TAB_BAR_HEIGHT + insets.bottom + 8} />
    </View>
  );
}
