"""Iteration 4 backend tests — Country → Language drill-down.

Validates:
  - /api/countries/{cc}/languages aggregates languages per allowed country.
  - /api/countries/{cc}/languages rejects disallowed countries (400).
  - /api/stations/by-country supports ?language= filter.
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


# --- /api/countries/{cc}/languages ----------------------------------------
class TestLanguagesByCountry:
    def test_in_languages_shape_and_top(self, client):
        r = client.get(f"{BASE_URL}/api/countries/IN/languages", params={"top": 20})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        # Shape: name/key/stationcount
        first = data[0]
        assert {"name", "key", "stationcount"} <= set(first.keys())
        assert isinstance(first["stationcount"], int)
        # Sorted descending by stationcount
        counts = [d["stationcount"] for d in data]
        assert counts == sorted(counts, reverse=True), f"not sorted desc: {counts}"
        # Keys are lowercase, names are Title Case
        for d in data:
            assert d["key"] == d["key"].lower()
        # Hindi should be present and at top for India
        keys = [d["key"] for d in data]
        assert "hindi" in keys, f"hindi missing from IN languages: {keys}"
        # Hindi should be #1 in India
        assert keys[0] == "hindi", f"expected hindi first, got order: {keys[:5]}"
        # Also expect a few common Indian languages somewhere
        expected_some = {"tamil", "malayalam", "english", "kannada", "punjabi", "telugu"}
        present = expected_some & set(keys)
        assert len(present) >= 3, f"expected several Indian languages, found: {present}"

    def test_us_languages_english_top(self, client):
        r = client.get(f"{BASE_URL}/api/countries/US/languages")
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list) and len(data) > 0
        keys = [d["key"] for d in data]
        assert "english" in keys, f"english missing from US languages: {keys}"
        # English should be #1 for the US
        assert keys[0] == "english", f"expected english first, got: {keys[:5]}"

    def test_jp_disallowed_returns_400(self, client):
        r = client.get(f"{BASE_URL}/api/countries/JP/languages")
        assert r.status_code == 400, f"expected 400, got {r.status_code}: {r.text}"

    def test_lowercase_cc_also_rejected_or_accepted(self, client):
        # Endpoint uppercases internally, so 'in' should also work.
        r = client.get(f"{BASE_URL}/api/countries/in/languages")
        assert r.status_code == 200, r.text
        data = r.json()
        assert any(d["key"] == "hindi" for d in data)


# --- /api/stations/by-country with ?language= -----------------------------
class TestByCountryWithLanguage:
    def test_in_hindi(self, client):
        r = client.get(
            f"{BASE_URL}/api/stations/by-country",
            params={"country": "IN", "language": "hindi", "limit": 5},
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0, "expected at least one Hindi station from India"
        # All from India
        for s in data:
            assert (s.get("countrycode") or "").upper() == "IN"
            # Language field should contain 'hindi' (case-insensitive)
            assert "hindi" in (s.get("language") or "").lower(), \
                f"station {s.get('name')!r} language={s.get('language')!r} does not contain 'hindi'"

    def test_us_spanish(self, client):
        r = client.get(
            f"{BASE_URL}/api/stations/by-country",
            params={"country": "US", "language": "spanish", "limit": 3},
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0, "expected at least one Spanish-language US station"
        for s in data:
            assert (s.get("countrycode") or "").upper() == "US"
            assert "spanish" in (s.get("language") or "").lower()

    def test_in_no_language_returns_all_in(self, client):
        # Without ?language, should still return India stations (regression)
        r = client.get(
            f"{BASE_URL}/api/stations/by-country",
            params={"country": "IN", "limit": 5},
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        for s in data:
            assert (s.get("countrycode") or "").upper() == "IN"


# --- Regression: untouched endpoints still return 200 + allowed countries -
class TestRegression:
    @pytest.mark.parametrize(
        "path,params",
        [
            ("/api/stations/trending", {"limit": 10}),
            ("/api/stations/popular", {"limit": 10}),
            ("/api/stations/search", {"q": "radio", "limit": 10}),
            ("/api/stations/by-genre", {"genre": "pop", "limit": 10}),
            ("/api/nearby", {"country": "GB", "limit": 10}),
        ],
    )
    def test_endpoint_only_allowed_countries(self, client, path, params):
        r = client.get(f"{BASE_URL}{path}", params=params)
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0, f"{path} returned empty list"
        bad = [s for s in data if (s.get("countrycode") or "").upper() not in ALLOWED]
        assert not bad, f"{path} leaked disallowed cc: {[s.get('countrycode') for s in bad]}"

    def test_countries_endpoint_still_10(self, client):
        r = client.get(f"{BASE_URL}/api/countries")
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) == 10
        assert {c["iso_3166_1"] for c in data} == ALLOWED

    def test_genres_endpoint(self, client):
        r = client.get(f"{BASE_URL}/api/genres")
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list) and len(data) > 0
