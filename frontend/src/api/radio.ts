// Thin client around the FastAPI proxy for Radio Browser.

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

if (!BASE) {
  // surfaces a clear error during dev rather than silently 404-ing
  console.warn("EXPO_PUBLIC_BACKEND_URL not set — radio API calls will fail");
}

export type Station = {
  stationuuid: string;
  name: string;
  url: string;
  url_resolved: string;
  homepage: string;
  favicon: string;
  country: string;
  countrycode: string;
  state: string;
  language: string;
  tags: string;
  codec: string;
  bitrate: number;
  votes: number;
  clickcount: number;
};

export type Country = {
  name: string;
  iso_3166_1: string;
  stationcount: number;
};

export type Genre = {
  name: string;
  stationcount: number;
};

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(`${BASE}/api${path}`, { signal });
  if (!r.ok) throw new Error(`HTTP ${r.status} on ${path}`);
  return (await r.json()) as T;
}

export const api = {
  trending: (limit = 30, signal?: AbortSignal) =>
    getJson<Station[]>(`/stations/trending?limit=${limit}`, signal),
  popular: (limit = 30, signal?: AbortSignal) =>
    getJson<Station[]>(`/stations/popular?limit=${limit}`, signal),
  byCountry: (country: string, limit = 60, language?: string, signal?: AbortSignal) =>
    getJson<Station[]>(
      `/stations/by-country?country=${encodeURIComponent(country)}&limit=${limit}${language ? `&language=${encodeURIComponent(language)}` : ""}`,
      signal,
    ),
  languagesByCountry: (cc: string, top = 20, signal?: AbortSignal) =>
    getJson<{ name: string; key: string; stationcount: number }[]>(
      `/countries/${encodeURIComponent(cc)}/languages?top=${top}`,
      signal,
    ),
  byGenre: (genre: string, limit = 60, signal?: AbortSignal) =>
    getJson<Station[]>(
      `/stations/by-genre?genre=${encodeURIComponent(genre)}&limit=${limit}`,
      signal,
    ),
  search: (q: string, limit = 40, signal?: AbortSignal) =>
    getJson<Station[]>(
      `/stations/search?q=${encodeURIComponent(q)}&limit=${limit}`,
      signal,
    ),
  countries: (signal?: AbortSignal) =>
    getJson<Country[]>(`/countries?limit=80`, signal),
  genres: (signal?: AbortSignal) => getJson<Genre[]>(`/genres`, signal),
  nearby: (limit = 40, country?: string, signal?: AbortSignal) =>
    getJson<Station[]>(
      `/nearby?limit=${limit}${country ? `&country=${country}` : ""}`,
      signal,
    ),
  geo: (signal?: AbortSignal) =>
    getJson<{ countryCode: string; countryName: string; city: string }>(`/geo`, signal),
  // Direct client-side geo lookup. Uses the user's actual IP (not the backend's).
  // Cached in-memory for the app session so we don't hit ipwho.is repeatedly.
  geoFromClient: (() => {
    let cached: Promise<{ countryCode: string; countryName: string; city: string }> | null = null;
    return () => {
      if (cached) return cached;
      cached = fetch("https://ipwho.is/")
        .then((r) => r.json())
        .then((b: { success?: boolean; country?: string; country_code?: string; city?: string }) => ({
          countryCode: b?.success ? (b.country_code ?? "").toUpperCase() : "",
          countryName: b?.success ? (b.country ?? "") : "",
          city: b?.success ? (b.city ?? "") : "",
        }))
        .catch(() => ({ countryCode: "", countryName: "", city: "" }));
      return cached;
    };
  })(),
  registerClick: (stationuuid: string) =>
    fetch(`${BASE}/api/stations/${stationuuid}/click`, { method: "POST" }).catch(() => {}),
};
