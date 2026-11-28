#!/usr/bin/env python3
"""Refresh data/shorts.json from public YouTube channel RSS feeds.

View counts are not guessed here. Titles that state a money figure are left
out of the file the site renders.
"""

from __future__ import annotations

import html
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "shorts.json"

NS = {
    "a": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
}

# Dollar amounts, payout language, and Content Rewards copy stay off the site.
MONEY = re.compile(
    r"\$|£|€|\bcpms?\b|\bpayouts?\b|\bearnings\b|\bincome\b|content rewards",
    re.I,
)

CHANNELS = [
    {
        "id": "masterclipper",
        "name": "MasterClipper",
        "handle": "@Liannajourney",
        "channel_id": "UCksHd04R__TTmnump1uZl4w",
        "url": "https://www.youtube.com/@Liannajourney",
        "niche": "Roblox",
        "socials": [],
        "pinned": [
            {
                "id": "97FHux6xDVA",
                "title": "How I made Thor wipe out 1000 aliens on Roblox",
                "published": "2026-11-23",
            }
        ],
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

KEEP = 8


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def feed_videos(channel_id: str) -> list[dict]:
    raw = fetch(f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}")
    root = ET.fromstring(raw)
    videos = []
    for entry in root.findall("a:entry", NS):
        video_id = entry.findtext("yt:videoId", default="", namespaces=NS).strip()
        title = html.unescape(entry.findtext("a:title", default="", namespaces=NS)).strip()
        published = entry.findtext("a:published", default="", namespaces=NS)[:10]
        if not video_id or not title or MONEY.search(title):
            continue
        videos.append({"id": video_id, "title": title, "published": published})
    return videos


def merge(fresh: list[dict], pinned: list[dict]) -> list[dict]:
    seen = set()
    ordered = []
    for video in list(pinned) + fresh:
        video_id = video["id"]
        if video_id in seen or MONEY.search(video.get("title", "")):
            continue
        seen.add(video_id)
        ordered.append({
            "id": video_id,
            "title": video["title"],
            "published": video.get("published") or "",
        })
    ordered.sort(key=lambda video: video.get("published") or "", reverse=True)
    # Keep a pinned video even when newer uploads push it past the cap.
    pinned_ids = {video["id"] for video in pinned}
    kept = []
    for video in ordered:
        if len(kept) < KEEP or video["id"] in pinned_ids:
            kept.append(video)
    kept.sort(key=lambda video: (video["id"] not in pinned_ids, video.get("published") or ""), reverse=False)
    # pinned first, then newest
    pins = [video for video in kept if video["id"] in pinned_ids]
    rest = [video for video in kept if video["id"] not in pinned_ids]
    rest.sort(key=lambda video: video.get("published") or "", reverse=True)
    return pins + rest


def previous_channels() -> dict:
    if not OUT.exists():
        return {}
    data = json.loads(OUT.read_text(encoding="utf-8"))
    return {channel["id"]: channel for channel in data.get("channels", []) if channel.get("id")}


def main() -> None:
    prior = previous_channels()
    channels = []
    for source in CHANNELS:
        record = {
            "id": source["id"],
            "name": source["name"],
            "handle": source["handle"],
            "channel_id": source["channel_id"],
            "url": source["url"],
            "niche": source["niche"],
            "socials": source["socials"],
        }
        try:
            videos = merge(feed_videos(source["channel_id"]), source["pinned"])
        except Exception as error:
            fallback = prior.get(source["id"], {}).get("videos") or []
            videos = merge(fallback, source["pinned"])
            print(f"{source['name']}: feed failed ({error}); kept {len(videos)} saved videos")
        record["videos"] = videos
        channels.append(record)
        print(f"{source['name']}: {len(videos)} videos")

    payload = {"updated": date.today().isoformat(), "channels": channels}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
