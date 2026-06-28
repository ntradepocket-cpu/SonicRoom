// Station artwork with letter-initial fallback when no favicon is available.

import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, Text, View, type ViewStyle } from "react-native";

import { colors, radius } from "@/src/theme";

type Props = {
  uri?: string;
  name: string;
  size?: number;
  rounded?: keyof typeof radius;
  style?: ViewStyle;
};

export function StationArt({ uri, name, size = 56, rounded = "md", style }: Props) {
  const [failed, setFailed] = useState(false);
  const showImage = !!uri && !failed;
  const initial = (name || "?").trim().charAt(0).toUpperCase();
  const borderRadius = rounded === "pill" ? size / 2 : radius[rounded];
  return (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius, backgroundColor: colors.brandTertiary },
        style,
      ]}
      testID="station-art"
    >
      {showImage ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius }}
          contentFit="cover"
          transition={150}
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={[styles.initial, { fontSize: Math.round(size * 0.42), color: colors.brand }]}>
          {initial}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  initial: { fontWeight: "500" },
});
