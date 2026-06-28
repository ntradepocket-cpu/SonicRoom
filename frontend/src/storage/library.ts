// Local favourites + recently played store backed by AsyncStorage.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

import type { Station } from "@/src/api/radio";

const KEYS = {
  favorites: "@globtuner/favorites",
  recents: "@globtuner/recents",
};

const MAX_RECENTS = 30;

async function readList(key: string): Promise<Station[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeList(key: string, list: Station[]) {
  await AsyncStorage.setItem(key, JSON.stringify(list));
}

export const library = {
  async getFavorites(): Promise<Station[]> {
    return readList(KEYS.favorites);
  },
  async toggleFavorite(station: Station): Promise<Station[]> {
    const list = await readList(KEYS.favorites);
    const exists = list.find((s) => s.stationuuid === station.stationuuid);
    const next = exists
      ? list.filter((s) => s.stationuuid !== station.stationuuid)
      : [station, ...list];
    await writeList(KEYS.favorites, next);
    return next;
  },
  async isFavorite(stationuuid: string): Promise<boolean> {
    const list = await readList(KEYS.favorites);
    return list.some((s) => s.stationuuid === stationuuid);
  },

  async getRecents(): Promise<Station[]> {
    return readList(KEYS.recents);
  },
  async pushRecent(station: Station): Promise<Station[]> {
    const list = await readList(KEYS.recents);
    const filtered = list.filter((s) => s.stationuuid !== station.stationuuid);
    const next = [station, ...filtered].slice(0, MAX_RECENTS);
    await writeList(KEYS.recents, next);
    return next;
  },
  async clearRecents(): Promise<void> {
    await writeList(KEYS.recents, []);
  },
};

// Hook helpers ------------------------------------------------------------

export function useFavorites() {
  const [list, setList] = useState<Station[]>([]);
  const refresh = useCallback(async () => {
    setList(await library.getFavorites());
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  const toggle = useCallback(async (s: Station) => {
    const next = await library.toggleFavorite(s);
    setList(next);
  }, []);
  return { favorites: list, toggle, refresh };
}

export function useRecents() {
  const [list, setList] = useState<Station[]>([]);
  const refresh = useCallback(async () => {
    setList(await library.getRecents());
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { recents: list, refresh };
}
