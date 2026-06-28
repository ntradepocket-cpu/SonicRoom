"""Iteration 5 backend tests.

Focus: SonicRoom rebrand (root API name) + regression on all radio endpoints.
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


def _allowed(stations):
    return all((s.get("countrycode") or "").upper() in ALLOWED for s in stations)


# --- Rebrand ---------------------------------------------------------------
class TestRebrand:
    def test_root_name_is_sonicroom(self, client):
        r = client.get(f"{BASE_URL}/api/")
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("name") == "SonicRoom API", f"got name={body.get('name')!r}"
        assert body.get("ok") is True
        assert set(body.get("countries") or []) == ALLOWED


# --- Regression on every public endpoint ----------------------------------
class TestRegression:
    def test_trending(self, client):
        r = client.get(f"{BASE_URL}/api/stations/trending", params={"limit": 20})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        assert _allowed(data)

    def test_popular(self, client):
        r = client.get(f"{BASE_URL}/api/stations/popular", params={"limit": 20})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        assert _allowed(data)

    def test_search(self, client):
        r = client.get(f"{BASE_URL}/api/stations/search", params={"q": "radio", "limit": 20})
        assert r.status_code == 200, r.text
        assert _allowed(r.json())

    def test_by_genre(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-genre", params={"genre": "jazz", "limit": 20})
        assert r.status_code == 200, r.text
        assert _allowed(r.json())

    def test_by_country_in(self, client):
        r = client.get(f"{BASE_URL}/api/stations/by-country", params={"country": "IN", "limit": 5})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        assert all((s.get("countrycode") or "").upper() == "IN" for s in data)

    def test_by_country_in_hindi(self, client):
        r = client.get(
            f"{BASE_URL}/api/stations/by-country",
            params={"country": "IN", "language": "hindi", "limit": 5},
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        assert all((s.get("countrycode") or "").upper() == "IN" for s in data)
        # language field should contain 'hindi'
        assert all("hindi" in (s.get("language") or "").lower() for s in data)

    def test_nearby(self, client):
        r = client.get(f"{BASE_URL}/api/nearby", params={"limit": 5})
        assert r.status_code == 200, r.text
        assert _allowed(r.json())

    def test_countries_exactly_ten(self, client):
        r = client.get(f"{BASE_URL}/api/countries")
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) == 10
        assert {c["iso_3166_1"] for c in data} == ALLOWED

    def test_genres(self, client):
        r = client.get(f"{BASE_URL}/api/genres")
        assert r.status_code == 200, r.text
        names = {g["name"].lower() for g in r.json()}
        for required in ("pop", "rock", "jazz", "classical", "k-pop"):
            assert required in names

    def test_languages_in(self, client):
        r = client.get(f"{BASE_URL}/api/countries/IN/languages")
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) > 0
        # Hindi should be #1
        assert data[0]["key"] == "hindi", f"expected hindi first, got {data[0]}"
