"""Backend API tests for GlobTuner radio proxy (Iteration 3).

Iteration 3 focus: catalogue is restricted to exactly 10 countries.
No station from outside the allowed set may leak through any endpoint.
"""

import os
import pytest
import requests

BASE_URL = (
    os.environ.get("EXPO_BACKEND_URL")
    or os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://sonic-player-26.preview.emergentagent.com")
).rstrip("/")


ALLOWED = {"US", "GB", "AU", "NZ", "CA", "IN", "IE", "ES", "DE", "FR"}


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


REQUIRED_FIELDS = {
    "stationuuid", "name", "url_resolved", "country", "countrycode", "favicon", "tags", "bitrate"
}


def _assert_station_shape(item):
    assert isinstance(item, dict)
    missing = REQUIRED_FIELDS - set(item.keys())
    assert not missing, f"Missing fields: {missing}"


def _assert_all_allowed(stations, label=""):
    bad = [s for s in stations if (s.get("countrycode") or "").upper() not in ALLOWED]
    assert not bad, f"{label}: stations from disallowed countries leaked: " + ", ".join(
        sorted({s.get('countrycode', '?') for s in bad})
    )


# --- Health -----------------------------------------------------------------
class TestHealth:
    def test_root_lists_allowed_countries(self, client):
        r = client.get(f"{BASE_URL}/api/")
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("name") == "GlobTuner API"
        assert body.get("ok") is True
        # Iteration 3: root must surface the 10 allowed countries
        assert set(body.get("countries") or []) == ALLOWED


# --- Country restriction (Iteration 3) --------------------------------------
class TestCountryRestriction:
    def test_countries_exactly_ten(self, client):
        r = client.get(f"{BASE_URL}/api/countries")
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) == 10, f"expected exactly 10 countries, got {len(data)}"
        iso = {c["iso_3166_1"] for c in data}
        assert iso == ALLOWED, f"unexpected ISO set: {iso}"
        # Sorted desc by stationcount
        counts = [c["stationcount"] for c in data]
        assert counts == sorted(counts, reverse=True)

    def test_trending_only_allowed(self, client):
        r = client.get(f"{BASE_URL}/api/stations/trending", params={"limit": 30})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        _assert_station_shape(data[0])
        _assert_all_allowed(data, "trending")

    def test_popular_only_allowed(self, client):
        r = client.get(f"{BASE_URL}/api/stations/popular", params={"limit": 30})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        _assert_all_allowed(data, "popular")

    def test_search_only_allowed(self, client):
        r = client.get(f"{BASE_URL}/api/stations/search", params={"q": "radio", "limit": 40})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        _assert_all_allowed(data, "search")

    def test_by_genre_only_allowed(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-genre", params={"genre": "jazz", "limit": 30})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        _assert_all_allowed(data, "by-genre")

    def test_by_country_fr(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-country", params={"country": "FR", "limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        _assert_all_allowed(data, "by-country FR")
        # Most/all should actually be FR
        assert all((s.get("countrycode") or "").upper() == "FR" for s in data)

    def test_by_country_de(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-country", params={"country": "DE", "limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        assert all((s.get("countrycode") or "").upper() == "DE" for s in data)

    def test_by_country_jp_rejected(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-country", params={"country": "JP"})
        assert r.status_code == 400, f"expected 400 for JP, got {r.status_code}: {r.text}"

    def test_by_country_br_rejected(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-country", params={"country": "BR"})
        assert r.status_code == 400, f"expected 400 for BR, got {r.status_code}: {r.text}"

    def test_nearby_default_us_fallback(self, client):
        r = client.get(f"{BASE_URL}/api/nearby", params={"limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        _assert_all_allowed(data, "nearby default")

    def test_nearby_au(self, client):
        r = client.get(f"{BASE_URL}/api/nearby", params={"country": "AU", "limit": 10})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        _assert_all_allowed(data, "nearby AU")
        au = [s for s in data if (s.get("countrycode") or "").upper() == "AU"]
        assert len(au) >= max(1, len(data) // 2)

    def test_nearby_jp_falls_back_to_us(self, client):
        r = client.get(f"{BASE_URL}/api/nearby", params={"country": "JP", "limit": 10})
        # nearby has min/max length 2 → JP passes validation, then falls back to US
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        _assert_all_allowed(data, "nearby JP→US")
        us = [s for s in data if (s.get("countrycode") or "").upper() == "US"]
        assert len(us) >= max(1, len(data) // 2)


# --- Existing taxonomy regression ------------------------------------------
class TestTaxonomy:
    def test_genres_curated(self, client):
        r = client.get(f"{BASE_URL}/api/genres")
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        names = {g["name"].lower() for g in data}
        for required in ("pop", "rock", "jazz", "classical", "electronic", "k-pop", "80s"):
            assert required in names, f"missing curated genre {required}"


# --- Search behaviour ------------------------------------------------------
class TestSearchContent:
    def test_search_bbc_is_uk(self, client):
        r = client.get(f"{BASE_URL}/api/stations/search", params={"q": "BBC", "limit": 10})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        _assert_all_allowed(data, "search BBC")
        # BBC should be GB
        gb = [s for s in data if (s.get("countrycode") or "").upper() == "GB"]
        assert len(gb) >= max(1, len(data) // 2), f"expected mostly GB stations for BBC: {[s.get('countrycode') for s in data]}"


# --- Click endpoint --------------------------------------------------------
class TestClick:
    def test_click_returns_ok_field(self, client):
        r = client.get(f"{BASE_URL}/api/stations/trending", params={"limit": 1})
        assert r.status_code == 200
        uuid = r.json()[0]["stationuuid"]
        r2 = client.post(f"{BASE_URL}/api/stations/{uuid}/click")
        assert r2.status_code == 200, r2.text
        body = r2.json()
        assert "ok" in body and isinstance(body["ok"], bool)
