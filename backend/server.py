"""Premium Global Online Radio backend.

Wraps the public Radio Browser API (https://www.radio-browser.info/) so the
mobile app can browse, search and discover stations through a single
predictable surface. Favourites / Recently played live on-device.
"""

from __future__ import annotations

import logging
import os
import random
from pathlib import Path
from typing import Any, Optional

import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, HTTPException, Query, Request
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# Mongo (kept ready for future features; not strictly needed for radio browsing)
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="SonicRoom API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("sonicroom")

# ---------------------------------------------------------------------------
# Radio Browser API helper (multi-host failover)
# ---------------------------------------------------------------------------

RB_HOSTS = [
    "https://de1.api.radio-browser.info",
    "https://nl1.api.radio-browser.info",
    "https://at1.api.radio-browser.info",
]


async def rb_get(path: str, params: Optional[dict[str, Any]] = None) -> Any:
    """GET against the Radio Browser API with simple host failover."""
    hosts = RB_HOSTS.copy()
    random.shuffle(hosts)
    last_err: Optional[Exception] = None
    headers = {"User-Agent": "SonicRoomApp/1.0"}
    async with httpx.AsyncClient(timeout=10.0, headers=headers) as http:
        for host in hosts:
            try:
                r = await http.get(f"{host}{path}", params=params)
                r.raise_for_status()
                return r.json()
            except Exception as e:  # try next host
                last_err = e
                logger.warning("Radio Browser host %s failed: %s", host, e)
                continue
    raise HTTPException(status_code=502, detail=f"Radio Browser unreachable: {last_err}")


# ---------------------------------------------------------------------------
# Response models
# ---------------------------------------------------------------------------


class Station(BaseModel):
    stationuuid: str
    name: str
    url: str = Field(default="")
    url_resolved: str = Field(default="")
    homepage: str = Field(default="")
    favicon: str = Field(default="")
    country: str = Field(default="")
    countrycode: str = Field(default="")
    state: str = Field(default="")
    language: str = Field(default="")
    tags: str = Field(default="")
    codec: str = Field(default="")
    bitrate: int = Field(default=0)
    votes: int = Field(default=0)
    clickcount: int = Field(default=0)


class CountryItem(BaseModel):
    name: str
    iso_3166_1: str = Field(default="")
    stationcount: int = Field(default=0)


class TagItem(BaseModel):
    name: str
    stationcount: int = Field(default=0)


def normalize_station(raw: dict[str, Any]) -> dict[str, Any]:
    return {
        "stationuuid": raw.get("stationuuid", ""),
        "name": raw.get("name", "").strip() or "Unknown",
        "url": raw.get("url", ""),
        "url_resolved": raw.get("url_resolved", "") or raw.get("url", ""),
        "homepage": raw.get("homepage", ""),
        "favicon": raw.get("favicon", ""),
        "country": raw.get("country", ""),
        "countrycode": raw.get("countrycode", ""),
        "state": raw.get("state", ""),
        "language": raw.get("language", ""),
        "tags": raw.get("tags", ""),
        "codec": raw.get("codec", ""),
        "bitrate": int(raw.get("bitrate") or 0),
        "votes": int(raw.get("votes") or 0),
        "clickcount": int(raw.get("clickcount") or 0),
    }


def filter_valid(stations: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out = []
    for s in stations:
        url = s.get("url_resolved") or s.get("url")
        if not url:
            continue
        cc = (s.get("countrycode") or "").upper()
        if cc not in ALLOWED_COUNTRIES:
            continue
        out.append(normalize_station(s))
    return out


# Only these 10 countries are surfaced anywhere in the app. Any station that
# isn't from one of these is dropped from every list (trending, popular,
# search, nearby, by-genre, by-country, recents). This keeps the catalogue
# curated and premium.
ALLOWED_COUNTRIES: dict[str, str] = {
    "US": "United States",
    "GB": "United Kingdom",
    "AU": "Australia",
    "NZ": "New Zealand",
    "CA": "Canada",
    "IN": "India",
    "IE": "Ireland",
    "ES": "Spain",
    "DE": "Germany",
    "FR": "France",
}


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@api_router.get("/")
async def root():
    return {"name": "SonicRoom API", "ok": True, "countries": list(ALLOWED_COUNTRIES)}


@api_router.get("/stations/trending", response_model=list[Station])
async def trending(limit: int = Query(40, ge=1, le=200)):
    # topclick returns the global top, so over-fetch and then country-filter.
    data = await rb_get(
        "/json/stations/topclick",
        {"limit": min(500, limit * 12), "hidebroken": "true"},
    )
    return filter_valid(data)[:limit]


@api_router.get("/stations/popular", response_model=list[Station])
async def popular(limit: int = Query(40, ge=1, le=200)):
    data = await rb_get(
        "/json/stations/topvote",
        {"limit": min(500, limit * 12), "hidebroken": "true"},
    )
    return filter_valid(data)[:limit]


@api_router.get("/stations/recent", response_model=list[Station])
async def recent_changes(limit: int = Query(40, ge=1, le=200)):
    data = await rb_get(
        "/json/stations/lastchange",
        {"limit": min(500, limit * 12), "hidebroken": "true"},
    )
    return filter_valid(data)[:limit]


@api_router.get("/stations/by-country", response_model=list[Station])
async def by_country(
    country: str = Query(..., min_length=2),
    language: Optional[str] = Query(None, min_length=1),
    limit: int = Query(60, ge=1, le=300),
    offset: int = Query(0, ge=0),
):
    # Resolve to an allowed ISO code, or reject.
    cc = (country or "").upper()
    if len(cc) != 2:
        # Allow passing the full name too (e.g. "Australia")
        match = next(
            (k for k, v in ALLOWED_COUNTRIES.items() if v.lower() == country.lower()),
            None,
        )
        if not match:
            raise HTTPException(status_code=400, detail="Unsupported country")
        cc = match
    if cc not in ALLOWED_COUNTRIES:
        raise HTTPException(status_code=400, detail="Unsupported country")
    params: dict[str, Any] = {
        "countrycode": cc,
        "limit": limit,
        "offset": offset,
        "hidebroken": "true",
        "order": "clickcount",
        "reverse": "true",
    }
    if language:
        params["language"] = language.strip().lower()
    data = await rb_get("/json/stations/search", params)
    return filter_valid(data)


@api_router.get("/countries/{cc}/languages", response_model=list[dict])
async def languages_by_country(cc: str, top: int = Query(20, ge=1, le=50)):
    """List languages used by stations in a given country, with station counts.

    Aggregated from a deep slice of the country's catalogue so the list is
    accurate and ordered by popularity.
    """
    cc = (cc or "").upper()
    if cc not in ALLOWED_COUNTRIES:
        raise HTTPException(status_code=400, detail="Unsupported country")
    data = await rb_get(
        "/json/stations/search",
        {
            "countrycode": cc,
            "limit": 500,
            "hidebroken": "true",
            "order": "clickcount",
            "reverse": "true",
        },
    )
    counts: dict[str, int] = {}
    for s in data:
        # A station can list multiple languages comma-separated.
        for lang in (s.get("language") or "").split(","):
            name = lang.strip().lower()
            if not name:
                continue
            counts[name] = counts.get(name, 0) + 1
    out = [
        {"name": name.title(), "key": name, "stationcount": count}
        for name, count in counts.items()
    ]
    out.sort(key=lambda x: x["stationcount"], reverse=True)
    return out[:top]


@api_router.get("/stations/by-genre", response_model=list[Station])
async def by_genre(
    genre: str = Query(..., min_length=2),
    limit: int = Query(60, ge=1, le=300),
    offset: int = Query(0, ge=0),
):
    # Over-fetch so we still have ≥ `limit` after country filtering.
    data = await rb_get(
        "/json/stations/search",
        {
            "tag": genre,
            "limit": min(500, limit * 8),
            "offset": offset,
            "hidebroken": "true",
            "order": "clickcount",
            "reverse": "true",
        },
    )
    return filter_valid(data)[:limit]


@api_router.get("/stations/search", response_model=list[Station])
async def search(
    q: str = Query(..., min_length=1),
    limit: int = Query(40, ge=1, le=200),
):
    data = await rb_get(
        "/json/stations/search",
        {
            "name": q,
            "limit": min(500, limit * 8),
            "hidebroken": "true",
            "order": "clickcount",
            "reverse": "true",
        },
    )
    return filter_valid(data)[:limit]


@api_router.get("/countries", response_model=list[CountryItem])
async def countries(limit: int = Query(60, ge=1, le=500)):
    """Only the curated set of supported countries (with current station counts)."""
    data = await rb_get("/json/countries", {"hidebroken": "true"})
    counts = {
        (c.get("iso_3166_1") or "").upper(): int(c.get("stationcount") or 0)
        for c in data
    }
    cleaned = [
        {"name": name, "iso_3166_1": cc, "stationcount": counts.get(cc, 0)}
        for cc, name in ALLOWED_COUNTRIES.items()
    ]
    cleaned.sort(key=lambda c: c["stationcount"], reverse=True)
    return cleaned


# Popular genres curated for the Browse → Genre tab. Radio Browser's /tags is
# noisy (hundreds of tiny tags) so we use a hand-picked premium list.
POPULAR_GENRES = [
    "pop", "rock", "jazz", "classical", "electronic", "hip hop", "dance",
    "indie", "metal", "country", "reggae", "blues", "house", "techno", "soul",
    "r&b", "funk", "ambient", "lounge", "latin", "k-pop", "news", "talk",
    "sports", "religious", "chillout", "alternative", "folk", "edm", "60s",
    "70s", "80s", "90s", "2000s",
]


@api_router.get("/genres", response_model=list[TagItem])
async def genres():
    # Pull station counts for our curated list (single tags endpoint)
    data = await rb_get("/json/tags", {"hidebroken": "true", "order": "stationcount", "reverse": "true"})
    by_name = {t.get("name", "").lower(): int(t.get("stationcount") or 0) for t in data}
    out = [
        {"name": g, "stationcount": by_name.get(g.lower(), 0)}
        for g in POPULAR_GENRES
    ]
    return out


@api_router.get("/nearby", response_model=list[Station])
async def nearby(
    request: Request,
    country: Optional[str] = Query(None, min_length=2, max_length=2),
    limit: int = Query(40, ge=1, le=200),
):
    """Stations from the caller's country. Caller can hint with ?country=US,
    otherwise we geo-locate via the X-Forwarded-For header using ipwho.is."""
    cc = (country or "").upper().strip() or None
    if not cc:
        cc = await _detect_country(request)
    if not cc or cc not in ALLOWED_COUNTRIES:
        cc = "US"  # graceful fallback to a supported country
    data = await rb_get(
        "/json/stations/search",
        {
            "countrycode": cc,
            "limit": limit,
            "hidebroken": "true",
            "order": "clickcount",
            "reverse": "true",
        },
    )
    return filter_valid(data)


@api_router.get("/geo", response_model=dict)
async def geo(request: Request):
    """Tell the client which country we detected for them (UI labelling)."""
    info = await _detect_geo(request)
    return info


def _client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "") or request.headers.get(
        "x-real-ip", ""
    )
    for ip in [p.strip() for p in fwd.split(",")]:
        if ip and not ip.startswith(("10.", "172.", "192.168.", "127.")):
            return ip
    return ""


async def _detect_geo(request: Request) -> dict:
    ip = _client_ip(request)
    url = f"https://ipwho.is/{ip}" if ip else "https://ipwho.is/"
    try:
        async with httpx.AsyncClient(timeout=5.0) as http:
            r = await http.get(url)
            if r.status_code == 200:
                body = r.json()
                if body.get("success"):
                    return {
                        "countryCode": (body.get("country_code") or "").upper(),
                        "countryName": body.get("country") or "",
                        "city": body.get("city") or "",
                    }
    except Exception as e:
        logger.warning("Geo lookup failed: %s", e)
    return {"countryCode": "", "countryName": "", "city": ""}


async def _detect_country(request: Request) -> Optional[str]:
    info = await _detect_geo(request)
    cc = info.get("countryCode") or ""
    return cc or None


@api_router.post("/stations/{station_uuid}/click")
async def register_click(station_uuid: str):
    """Tell Radio Browser the user actually started playing the station."""
    try:
        await rb_get(f"/json/url/{station_uuid}")
    except HTTPException:
        # non-critical
        return {"ok": False}
    return {"ok": True}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
