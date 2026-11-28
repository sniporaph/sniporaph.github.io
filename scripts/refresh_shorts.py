#!/usr/bin/env python3
"""Refresh data/shorts.json from public YouTube channel feeds.

View counts come from the channel RSS `media:statistics` views value, or, for
an older Short that the feed no longer lists, from the `viewCount` field on
that Short's public page. Counts are never filled in by hand.

The homepage hides any Short under MIN_VIEWS. This script still stores those
rows so the next run can refresh the count if the Short crosses the line.

Titles that state a money figure are left out of the file the site renders.
Brand tags are applied only when the title or description mentions Superbullet
or RoAutomation, so the UGC tab stays current. Descriptions are not written
into the file.
"""

from __future__ import annotations

import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "shorts.json"
MIN_VIEWS = 1000

NS = {
    "a": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "media": "http://search.yahoo.com/mrss/",
}

# Dollar amounts, payout language, and Content Rewards copy stay off the site.
MONEY = re.compile(
    r"\$|£|€|\bcpms?\b|\bpayouts?\b|\bearnings\b|\bincome\b|content rewards",
    re.I,
)
SUPER = re.compile(r"super\s*bullet(?:\.ai)?", re.I)
ROA = re.compile(r"ro\s*automation", re.I)
STRONG = re.compile(
    r"built with|made with|use super\s*bullet|superbullet\.ai|no scripting|zero code|from prompts",
    re.I,
)
FORBIDDEN = re.compile(r"roautomation\.dev|\/c\/ASD", re.I)
BRAND_QUERIES = ("superbullet", "roautomation")
BRANDS = {"superbullet", "roautomation", "both"}
FEATURE_TITLE = "Superbullet AI x RoAutomation AI"
# The homepage reads this list. There is no Roblox row.
SECTIONS = [
    {"id": "superbullet", "title": "Superbullet AI", "brand": "superbullet", "group": "ugc"},
    {"id": "roautomation", "title": "RoAutomation AI", "brand": "roautomation", "group": "ugc"},
    {"id": "streamers", "title": "Streamers", "channel_ids": ["daily-stream-cutz", "clipz-masturrz"]},
    {"id": "podcasts", "title": "Podcasts", "channel_ids": ["podcast-masters"]},
    {"id": "movies", "title": "Movies & Gaming", "channel_ids": ["box-office-clips"]},
    {"id": "business", "title": "Business", "channel_ids": ["cashcutz"]},
    {"id": "grail", "title": "Grail Quest PH", "channel_ids": ["grail-quest-ph"]},
]

CHANNELS = [
    {
        "id": "masterclipper",
        "name": "MasterClipper",
        "handle": "@Liannajourney",
        "channel_id": "UCksHd04R__TTmnump1uZl4w",
        "url": "https://www.youtube.com/@Liannajourney",
        "niche": "Roblox",
        "socials": [],
        "pinned": ["97FHux6xDVA"],
        # These channels feed the brand rows only. Unbranded uploads are not stored,
        # so a general Roblox row cannot be rebuilt from this file.
        "ugc_only": True,
    },
    {
        "id": "robloxmemers",
        "name": "RobloxMemers",
        "handle": "@Robloxrulesclips",
        "channel_id": "UCt7Ie6aGt4L95iqrz_D1SNQ",
        "url": "https://www.youtube.com/@Robloxrulesclips",
        "niche": "Roblox",
        "socials": [],
        "pinned": [],
        "ugc_only": True,
    },
    {
        "id": "grail-quest-ph",
        "name": "Grail Quest PH",
        "handle": "@GrailQuestPH",
        "channel_id": "UCs37qtGIEXD6FwzFs8elbag",
        "url": "https://www.youtube.com/@GrailQuestPH",
        "niche": "Clips",
        "socials": [],
        "pinned": [],
    },
    {
        "id": "daily-stream-cutz",
        "name": "Daily Stream Cutz",
        "handle": "@DailyStreamCutzs",
        "channel_id": "UCBSWCvHbDzFP4TfEfitSMCg",
        "url": "https://www.youtube.com/@DailyStreamCutzs",
        "niche": "Streamers",
        "socials": [
            {"label": "TikTok", "handle": "@dailystreamcutzz", "url": "https://www.tiktok.com/@dailystreamcutzz"},
            {"label": "Instagram", "handle": "@streamercutsdaily", "url": "https://www.instagram.com/streamercutsdaily"},
        ],
        "pinned": [],
    },
    {
        "id": "clipz-masturrz",
        "name": "Clipz Masturrz",
        "handle": "@ClipzMasturrz",
        "channel_id": "UCYc6hnqZgn96uKV3lQu9S_g",
        "url": "https://www.youtube.com/@ClipzMasturrz",
        "niche": "Streamers",
        "socials": [],
        "pinned": [],
    },
    {
        "id": "cashcutz",
        "name": "Cashcutz",
        "handle": "@dailycashcutz",
        "channel_id": "UChuX5zbZvJRNSVVr5qv9_yA",
        "url": "https://www.youtube.com/@dailycashcutz",
        "niche": "Business",
        "socials": [],
        "pinned": [],
    },
    {
        "id": "podcast-masters",
        "name": "Podcast Masters",
        "handle": "@PodcastMastersclipss",
        "channel_id": "UCSgs5M_k32HHCJrJOweHjVw",
        "url": "https://www.youtube.com/@PodcastMastersclipss",
        "niche": "Podcasts",
        "socials": [],
        "pinned": [],
    },
    {
        "id": "box-office-clips",
        "name": "Box Office Clips",
        "handle": "@BoxOfficeClipsxz",
        "channel_id": "UCitLYjXLGzjcdDP1As92AZg",
        "url": "https://www.youtube.com/@BoxOfficeClipsxz",
        "niche": "Clips",
        "socials": [],
        "pinned": [],
    },
]


def _self_check() -> None:
    assert brand_of("Made with Superbullet AI", "") == "superbullet"
    assert brand_of("Super Bullet fight", "") == "superbullet"
    assert brand_of("see superbullet.ai", "") == "superbullet"
    assert brand_of("Try RoAutomation", "") == "roautomation"
    assert brand_of("ro automation demo", "") == "roautomation"
    assert brand_of("Superbullet and RoAutomation", "") == "both"
    assert brand_of("plain roblox short", "no brand here") is None
    assert MONEY.search("I made $500 today")
    assert MONEY.search("content rewards payout")
    assert not MONEY.search("wipe out 1000 aliens")
    assert not MONEY.search("How I made Thor wipe out 1000 aliens")


def brand_of(title: str, description: str) -> str | None:
    blob = f"{title}\n{description}"
    super_hit = bool(SUPER.search(blob))
    roa_hit = bool(ROA.search(blob))
    if super_hit and roa_hit:
        return "both"
    if super_hit:
        return "superbullet"
    if roa_hit:
        return "roautomation"
    return None


def confident(title: str, description: str) -> bool:
    blob = f"{title}\n{description}"
    if SUPER.search(title) or ROA.search(title):
        return True
    return bool(STRONG.search(blob))


def fetch(url: str) -> tuple[str, str]:
    last: Exception | None = None
    for attempt in range(3):
        try:
            request = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "Mozilla/5.0 (compatible; BloxAIClipsRefresh/1.0)",
                    "Accept-Language": "en-US,en;q=0.9",
                },
            )
            with urllib.request.urlopen(request, timeout=30) as response:
                raw = response.read()
                final = response.geturl()
            time.sleep(0.12)
            return raw.decode("utf-8", "replace"), final
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            last = error
            time.sleep(0.8 * (attempt + 1))
    assert last is not None
    raise last


def json_string_after(blob: str, key: str) -> str:
    token = f'"{key}":"'
    start = blob.find(token)
    if start < 0:
        return ""
    i = start + len(token)
    chars: list[str] = []
    while i < len(blob):
        char = blob[i]
        if char == "\\":
            nxt = blob[i + 1] if i + 1 < len(blob) else ""
            if nxt == "u" and i + 6 <= len(blob):
                try:
                    chars.append(chr(int(blob[i + 2 : i + 6], 16)))
                except ValueError:
                    chars.append(nxt)
                i += 6
                continue
            chars.append({"n": "\n", "r": "\r", "t": "\t", '"': '"', "\\": "\\", "/": "/"}.get(nxt, nxt))
            i += 2
            continue
        if char == '"':
            break
        chars.append(char)
        i += 1
    return "".join(chars)


def feed_videos(channel_id: str) -> list[dict]:
    raw, _final = fetch(f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}")
    root = ET.fromstring(raw)
    videos = []
    for entry in root.findall("a:entry", NS):
        video_id = entry.findtext("yt:videoId", default="", namespaces=NS).strip()
        title = html.unescape(entry.findtext("a:title", default="", namespaces=NS)).strip()
        published = entry.findtext("a:published", default="", namespaces=NS)[:10]
        description = html.unescape(
            entry.findtext("media:group/media:description", default="", namespaces=NS) or ""
        )
        href = ""
        for link in entry.findall("a:link", NS):
            if link.get("rel") == "alternate":
                href = link.get("href") or ""
        stats = entry.find("media:group/media:community/media:statistics", NS)
        views_raw = stats.get("views") if stats is not None else None
        if not video_id or not title or "/shorts/" not in href:
            continue
        if views_raw is None or not views_raw.isdigit():
            print(f"  no RSS view count for {video_id}; skipping until a page count exists")
            continue
        videos.append({
            "id": video_id,
            "title": title,
            "published": published,
            "views": int(views_raw),
            "description": description,
        })
    return videos


def initial_data(page: str) -> dict | None:
    marker = page.find("ytInitialData")
    if marker < 0:
        return None
    start = page.find("{", marker)
    if start < 0:
        return None
    depth = 0
    in_string = False
    escape = False
    for index in range(start, len(page)):
        char = page[index]
        if in_string:
            if escape:
                escape = False
            elif char == "\\":
                escape = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
        elif char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(page[start : index + 1])
                except json.JSONDecodeError:
                    return None
    return None


def walk_video_ids(node: object, found: list[str]) -> None:
    if isinstance(node, dict):
        renderer = node.get("videoRenderer")
        if isinstance(renderer, dict):
            video_id = renderer.get("videoId")
            if isinstance(video_id, str) and video_id not in found:
                found.append(video_id)
        for value in node.values():
            walk_video_ids(value, found)
    elif isinstance(node, list):
        for item in node:
            walk_video_ids(item, found)


def search_ids(handle: str, query: str) -> list[str]:
    quoted = urllib.parse.quote(query)
    page, _final = fetch(f"https://www.youtube.com/{handle}/search?query={quoted}")
    data = initial_data(page)
    found: list[str] = []
    if data is not None:
        walk_video_ids(data, found)
    if not found:
        for match in re.finditer(r'"videoId":"([A-Za-z0-9_-]{11})"', page):
            video_id = match.group(1)
            if video_id not in found:
                found.append(video_id)
    return found


def scrape_short(video_id: str) -> dict | None:
    page, final = fetch(f"https://www.youtube.com/shorts/{video_id}")
    if "/shorts/" not in final or "viewCount" not in page:
        print(f"  scrape miss {video_id}: page did not expose a Short view count")
        return None
    details_at = page.find('"videoDetails":')
    chunk = page[details_at : details_at + 8000] if details_at >= 0 else page
    views_match = re.search(r'"viewCount":"(\d+)"', chunk) or re.search(r'"viewCount":"(\d+)"', page)
    length_match = re.search(r'"lengthSeconds":"(\d+)"', chunk)
    if not views_match or not length_match:
        print(f"  scrape miss {video_id}: missing view count or length")
        return None
    length = int(length_match.group(1))
    if length > 180:
        print(f"  scrape skip {video_id}: {length}s is longer than a Short")
        return None
    title = json_string_after(chunk, "title")
    if not title:
        title_match = re.search(r"<title>(.*?)</title>", page, re.S)
        title = html.unescape(title_match.group(1)).strip() if title_match else ""
        title = re.sub(r"\s+-\s+YouTube\s*$", "", title)
    description = json_string_after(page, "shortDescription")
    published_match = re.search(r'"publishDate":"(\d{4}-\d{2}-\d{2})', page)
    return {
        "id": video_id,
        "title": title.strip(),
        "published": published_match.group(1) if published_match else "",
        "views": int(views_match.group(1)),
        "description": description,
    }


def public_video(video: dict, brand: str | None) -> dict:
    item = {
        "id": video["id"],
        "title": video["title"],
        "published": video.get("published") or "",
        "views": video["views"],
    }
    if brand:
        item["brand"] = brand
    return item


def previous_channels() -> dict:
    if not OUT.exists():
        return {}
    data = json.loads(OUT.read_text(encoding="utf-8"))
    return {channel["id"]: channel for channel in data.get("channels", []) if channel.get("id")}


def collect_channel(source: dict, prior: list[dict]) -> list[dict]:
    by_id: dict[str, dict] = {}
    try:
        fresh = feed_videos(source["channel_id"])
    except Exception as error:
        fresh = []
        print(f"  feed failed ({error})")
    for video in fresh:
        by_id[video["id"]] = video

    search_only: list[str] = []
    try:
        for query in BRAND_QUERIES:
            for video_id in search_ids(source["handle"], query):
                if video_id not in by_id and video_id not in search_only:
                    search_only.append(video_id)
    except Exception as error:
        print(f"  channel search failed ({error})")

    for video_id in search_only:
        try:
            scraped = scrape_short(video_id)
        except Exception as error:
            print(f"  scrape failed {video_id} ({error})")
            continue
        if not scraped or not scraped.get("title"):
            continue
        brand = brand_of(scraped["title"], scraped.get("description") or "")
        if not brand:
            print(f"  search miss {video_id}: title/description did not mention either brand | {scraped['title'][:90]}")
            continue
        by_id[video_id] = scraped

    for video_id in source["pinned"]:
        if video_id in by_id:
            continue
        try:
            scraped = scrape_short(video_id)
        except Exception as error:
            print(f"  pinned scrape failed {video_id} ({error})")
            scraped = None
        if scraped and scraped.get("title"):
            by_id[video_id] = scraped

    prior_by_id = {video["id"]: video for video in prior if video.get("id")}
    for video_id, saved in prior_by_id.items():
        if video_id in by_id:
            continue
        if source.get("ugc_only") and saved.get("brand") not in BRANDS:
            continue
        try:
            scraped = scrape_short(video_id)
        except Exception as error:
            print(f"  refresh scrape failed {video_id} ({error})")
            scraped = None
        if scraped and scraped.get("title"):
            by_id[video_id] = scraped
            continue
        views = saved.get("views")
        title = saved.get("title") or ""
        if isinstance(views, int) and title and not MONEY.search(title):
            print(f"  kept last real count for {video_id}: {views}")
            by_id[video_id] = {
                "id": video_id,
                "title": title,
                "published": saved.get("published") or "",
                "views": views,
                "description": "",
                "brand": saved.get("brand") if saved.get("brand") in {"superbullet", "roautomation", "both"} else None,
                "kept": True,
            }

    if not by_id and prior:
        if source.get("ugc_only"):
            prior = [video for video in prior if video.get("brand") in BRANDS]
        if prior:
            print("  feed and search were empty; kept the saved rows")
            return prior

    ordered = []
    ugc_only = bool(source.get("ugc_only"))
    for video in by_id.values():
        title = video.get("title") or ""
        if not title or MONEY.search(title):
            if title:
                print(f"  money title left out: {video['id']}")
            continue
        if not isinstance(video.get("views"), int):
            continue
        if video.get("kept"):
            brand = video.get("brand")
        else:
            brand = brand_of(title, video.get("description") or "")
            if brand and not confident(title, video.get("description") or ""):
                print(f"  UNSURE {video['id']} {video['views']} {brand} | mention is only a soft CTA | {title[:90]}")
        if ugc_only and brand not in BRANDS:
            print(f"  left out (not brand UGC): {video['id']}")
            continue
        ordered.append(public_video(video, brand))
    ordered.sort(key=lambda video: (video["views"], video.get("published") or ""), reverse=True)
    return ordered


def main() -> None:
    _self_check()
    prior = previous_channels()
    channels = []
    for source in CHANNELS:
        print(source["name"])
        saved = prior.get(source["id"], {}).get("videos") or []
        videos = collect_channel(source, saved)
        record = {
            "id": source["id"],
            "name": source["name"],
            "handle": source["handle"],
            "channel_id": source["channel_id"],
            "url": source["url"],
            "niche": source["niche"],
            "socials": source["socials"],
            "videos": videos,
        }
        channels.append(record)
        shown = [video for video in videos if video["views"] >= MIN_VIEWS]
        branded = [video for video in shown if video.get("brand")]
        print(f"  {len(videos)} stored, {len(shown)} at {MIN_VIEWS}+ views, {len(branded)} branded")

    payload = {
        "updated": date.today().isoformat(),
        "min_views": MIN_VIEWS,
        "feature_title": FEATURE_TITLE,
        "sections": SECTIONS,
        "channels": channels,
    }
    encoded = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    if FORBIDDEN.search(encoded):
        raise SystemExit("Refusing to write shorts.json because it contains a blocked affiliate URL")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(encoded, encoding="utf-8")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
