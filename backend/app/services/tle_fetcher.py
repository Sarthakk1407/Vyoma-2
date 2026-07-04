import os
import json
import time
import random
import math

import requests

from app.core.config import get_settings

settings = get_settings()

_CACHE_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "tle_cache.json"))
_CACHE_TTL_SECONDS = 4 * 60 * 60

def _read_cache():
    try:
        with open(_CACHE_PATH, "r") as f:
            return json.load(f)
    except Exception:
        return None

def _write_cache(triples):
    try:
        with open(_CACHE_PATH, "w") as f:
            json.dump({"fetched_at": time.time(), "data": triples}, f)
    except Exception:
        pass

def _cache_age_seconds():
    cache = _read_cache()
    if not cache:
        return None
    return time.time() - cache.get("fetched_at", 0)

# Full real debris + rocket body catalogs from Celestrak (entire NORAD SATCAT)
_EXTRA_CATALOG_URLS = [
    # ~10,000 catalogued debris fragments (every object named "* DEB")
    "https://celestrak.org/NORAD/elements/gp.php?NAME=DEB&FORMAT=tle",
    # ~2,000 spent rocket bodies ("* R/B")
    "https://celestrak.org/NORAD/elements/gp.php?NAME=R%2FB&FORMAT=tle",
]

def _parse_tle_text(text):
    lines = text.strip().split("\n")
    triples = []
    for i in range(0, len(lines), 3):
        if i + 2 < len(lines):
            triples.append({
                "object_name": lines[i].strip(),
                "line1": lines[i + 1].strip(),
                "line2": lines[i + 2].strip(),
            })
    return triples

def _fetch_from_celestrak():
    headers = {"User-Agent": "Mozilla/5.0 (Vyoma-SSA Research Project)"}
    triples = []

    # Active satellites (primary catalog)
    response = requests.get(settings.TLE_SOURCE_URL, headers=headers, timeout=20)
    if response.status_code == 200:
        triples.extend(_parse_tle_text(response.text))

    # Full debris + rocket-body catalogs — best effort, skip any that fails
    for url in _EXTRA_CATALOG_URLS:
        try:
            resp = requests.get(url, headers=headers, timeout=60)
            if resp.status_code == 200:
                triples.extend(_parse_tle_text(resp.text))
        except Exception:
            continue

    # Dedupe by NORAD catalog number (line1 cols 3-7), keep first occurrence
    seen = set()
    unique = []
    for t in triples:
        norad_id = t["line1"][2:7].strip()
        if norad_id not in seen:
            seen.add(norad_id)
            unique.append(t)

    return unique or None

def _generate_mock():
    mock_satellites = []
    base_names = ["ISS", "STARLINK", "GPS", "COSMOS", "GSAT", "FENGYUN", "CHANDRAYAAN", "ONEWEB", "IRIDIUM", "YAOGAN", "BEIDOU"]
    target_count = random.randint(14150, 14250)
    for i in range(1, target_count + 1):
        sat_id = 10000 + i
        base = random.choice(base_names)
        name = f"{base}-{sat_id}"
        l1 = f"1 {sat_id:05}U 24{random.randint(1,999):03}A   24001.{random.random():.8f}  .00000{random.randint(1,9):01}00  00000-0  {random.randint(1,9)}0000-4 0  {random.randint(1,999):04}"
        alt = random.uniform(300, 36000)
        n = 14.4 / math.pow(1 + alt / 6371.0, 1.5)
        l2 = f"2 {sat_id:05}  {random.uniform(0, 99):.4f}  {random.uniform(0, 359):.4f} {random.randint(100, 9999):07}  {random.uniform(0, 359):.4f}  {random.uniform(0, 359):.4f} {n:10.8f}{random.randint(1, 9999):05}"
        mock_satellites.append({"object_name": name, "line1": l1, "line2": l2})
    return mock_satellites

def fetch_tle_data(force_refresh: bool = False):
    age = _cache_age_seconds()
    if not force_refresh and age is not None and age < _CACHE_TTL_SECONDS:
        return {"data": _read_cache()["data"], "source": "cache", "age_seconds": int(age)}

    try:
        triples = _fetch_from_celestrak()
        if triples:
            _write_cache(triples)
            return {"data": triples, "source": "celestrak", "age_seconds": 0}
    except Exception:
        pass

    cache = _read_cache()
    if cache and cache.get("data"):
        return {"data": cache["data"], "source": "stale_cache", "age_seconds": int(age or 0)}

    triples = _generate_mock()
    _write_cache(triples)
    return {"data": triples, "source": "mock", "age_seconds": 0}
