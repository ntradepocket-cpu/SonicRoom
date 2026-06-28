// Design tokens — Glass / Luxe DARK with Neon Lime accent.
// Single source of truth; do not duplicate hex values in components.

export const colors = {
  surface: "#000000",
  onSurface: "#FFFFFF",
  surfaceSecondary: "#121212",
  onSurfaceSecondary: "#A3A3A3",
  surfaceTertiary: "#1E1E1E",
  onSurfaceTertiary: "#B3B3B3",
  surfaceInverse: "#FFFFFF",
  onSurfaceInverse: "#000000",
  brand: "#CCFF00",
  brandPrimary: "#CCFF00",
  onBrandPrimary: "#000000",
  brandSecondary: "#1A2000",
  onBrandSecondary: "#CCFF00",
  brandTertiary: "#263300",
  onBrandTertiary: "#D9FF33",
  success: "#00E676",
  warning: "#FFD600",
  error: "#FF1744",
  info: "#00B0FF",
  border: "#2A2A2A",
  borderStrong: "#3A3A3A",
  divider: "#1F1F1F",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  "2xl": 32,
  "3xl": 48,
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
};

export const font = {
  scale: { sm: 12, base: 14, lg: 16, xl: 20, "2xl": 24, "3xl": 32 },
  // Use System for now; design says no weights above 500.
  display: undefined as string | undefined,
  text: undefined as string | undefined,
};

export const images = {
  hero: "https://images.pexels.com/photos/5725589/pexels-photo-5725589.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  emptyTower:
    "https://images.unsplash.com/photo-1544955448-6346fb3cadc9?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA3MDB8MHwxfHNlYXJjaHwxfHxyYWRpbyUyMHRvd2VyJTIwbmVvbiUyMGRhcmt8ZW58MHx8fHwxNzgyNjM3OTA3fDA&ixlib=rb-4.1.0&q=85",
  studio:
    "https://images.unsplash.com/photo-1589903308904-1010c2294adc?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjh8MHwxfHNlYXJjaHwxfHxsaXZlJTIwcmFkaW8lMjBicm9hZGNhc3QlMjBzdHVkaW98ZW58MHx8fHwxNzgyNjM3ODgyfDA&ixlib=rb-4.1.0&q=85",
  neonLime:
    "https://images.unsplash.com/photo-1711025372958-db48a4fe0ba1?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NjZ8MHwxfHNlYXJjaHwxfHxuZW9uJTIwbGltZSUyMGdyZWVuJTIwYWJzdHJhY3QlMjBkYXJrJTIwYmFja2dyb3VuZHxlbnwwfHx8fDE3ODI2Mzc4OTZ8MA&ixlib=rb-4.1.0&q=85",
  neonRed:
    "https://images.unsplash.com/photo-1760224254191-16a7cf659ad1?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzh8MHwxfHNlYXJjaHwyfHxhYnN0cmFjdCUyMG5lb24lMjBsaWdodCUyMGRhcmslMjBiYWNrZ3JvdW5kfGVufDB8fHx8MTc4MjYzNzg4Mnww&ixlib=rb-4.1.0&q=85",
};
