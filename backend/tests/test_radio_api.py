"""Backend API tests for GlobTuner radio proxy."""

import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_BACKEND_URL") or os.environ.get(
    "EXPO_PUBLIC_BACKEND_URL", "https://sonic-player-26.preview.emergentagent.com"
).rstrip("/")


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


REQUIRED_FIELDS = {
    "stationuuid", "name", "url_resolved", "country", "favicon", "tags", "bitrate"
}


def _assert_station_shape(item):
    assert isinstance(item, dict)
    missing = REQUIRED_FIELDS - set(item.keys())
    assert not missing, f"Missing fields: {missing}"


# --- Health -----------------------------------------------------------------
class TestHealth:
    def test_root(self, client):
        r = client.get(f"{BASE_URL}/api/")
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("name") == "GlobTuner API"
        assert body.get("ok") is True


# --- Station discovery endpoints --------------------------------------------
class TestStations:
    def test_trending(self, client):
        r = client.get(f"{BASE_URL}/api/stations/trending", params={"limit": 10})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0, "trending returned empty"
        _assert_station_shape(data[0])

    def test_popular(self, client):
        r = client.get(f"{BASE_URL}/api/stations/popular", params={"limit": 10})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        _assert_station_shape(data[0])

    def test_by_country_iso(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-country", params={"country": "US", "limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        # Most should be from US (countrycode US or country contains United States)
        us_like = [s for s in data if s.get("countrycode") == "US" or "United States" in s.get("country", "")]
        assert len(us_like) >= 1

    def test_by_country_name(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-country", params={"country": "Australia", "limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        aus_like = [s for s in data if "Australia" in s.get("country", "") or s.get("countrycode") == "AU"]
        assert len(aus_like) >= 1

    def test_by_genre_jazz(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-genre", params={"genre": "jazz", "limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        # tags string should contain jazz somewhere in at least one entry
        assert any("jazz" in (s.get("tags") or "").lower() for s in data)

    def test_search_bbc(self, client):
        r = client.get(f"{BASE_URL}/api/stations/search", params={"q": "BBC", "limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        assert any("bbc" in (s.get("name") or "").lower() for s in data)


# --- Taxonomy ---------------------------------------------------------------
class TestTaxonomy:
    def test_countries_sorted_desc(self, client):
        r = client.get(f"{BASE_URL}/api/countries")
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        counts = [c["stationcount"] for c in data]
        assert counts == sorted(counts, reverse=True)
        # ISO codes present
        assert all(c.get("iso_3166_1") for c in data)

    def test_genres(self, client):
        r = client.get(f"{BASE_URL}/api/genres")
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        names = {g["name"].lower() for g in data}
        for required in ("pop", "rock", "jazz", "classical"):
            assert required in names


# --- Nearby / Geo (iteration 2) ---------------------------------------------
class TestNearbyGeo:
    def test_nearby_default_fallback_us(self, client):
        """No country param + likely no public XFF → defaults to US."""
        r = client.get(f"{BASE_URL}/api/nearby", params={"limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        _assert_station_shape(data[0])

    def test_nearby_country_au(self, client):
        r = client.get(f"{BASE_URL}/api/nearby", params={"country": "AU", "limit": 10})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        au_like = [s for s in data if s.get("countrycode") == "AU" or "Australia" in s.get("country", "")]
        assert len(au_like) >= max(1, len(data) // 2), f"expected mostly AU, got {[s.get('countrycode') for s in data]}"

    def test_nearby_country_gb_limit(self, client):
        r = client.get(f"{BASE_URL}/api/nearby", params={"country": "GB", "limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert 0 < len(data) <= 5
        gb_like = [s for s in data if s.get("countrycode") == "GB" or "United Kingdom" in s.get("country", "")]
        assert len(gb_like) >= 1

    def test_nearby_rejects_bad_country(self, client):
        # Single-char country should fail Pydantic validation (min_length=2)
        r = client.get(f"{BASE_URL}/api/nearby", params={"country": "X"})
        assert r.status_code == 422

    def test_geo_endpoint_shape(self, client):
        r = client.get(f"{BASE_URL}/api/geo")
        assert r.status_code == 200, r.text
        body = r.json()
        assert isinstance(body, dict)
        for key in ("countryCode", "countryName", "city"):
            assert key in body
            assert isinstance(body[key], str)


# --- Click endpoint ---------------------------------------------------------
class TestClick:
    def test_click_returns_ok_field(self, client):
        # First get a real station uuid
        r = client.get(f"{BASE_URL}/api/stations/trending", params={"limit": 1})
        assert r.status_code == 200
        uuid = r.json()[0]["stationuuid"]
        r2 = client.post(f"{BASE_URL}/api/stations/{uuid}/click")
        assert r2.status_code == 200, r2.text
        body = r2.json()
        assert "ok" in body
        assert isinstance(body["ok"], bool)

    def test_click_bad_uuid_does_not_crash(self, client):
        r = client.post(f"{BASE_URL}/api/stations/not-a-real-uuid/click")
        assert r.status_code == 200
        body = r.json()
        assert "ok" in body
