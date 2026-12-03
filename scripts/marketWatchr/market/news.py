# Saves the latest headlines for every market into market.db's news table, and a snapshot into news.json
#   python -m market.news
#
# Run it twice a day (run_all.sh does). Over time the news table becomes a history of what was being said about
# each market on each day, the same way BetBot keeps injury history, so it can be lined up with what prices did next.

import datetime
import json
import sqlite3
import time

import yfinance as yf

from market.build import SCHEMA
from market.paths import DB_PATH, MARKETS, NEWS_FILE


def parse(item):
    """yfinance has changed its news format over time; this reads both the old and the new shape."""
    c = item.get("content") or item
    link = (c.get("canonicalUrl") or {}).get("url") or (c.get("clickThroughUrl") or {}).get("url") or c.get("link")
    title = c.get("title")
    if not link or not title:
        return None
    published = c.get("pubDate") or c.get("displayTime")
    if not published and c.get("providerPublishTime"):
        published = datetime.datetime.fromtimestamp(c["providerPublishTime"], datetime.timezone.utc).isoformat()
    source = (c.get("provider") or {}).get("displayName") or c.get("publisher")
    return {"link": link, "title": title.strip(), "published": published, "source": source,
            "summary": (c.get("summary") or c.get("description") or "").strip()[:500] or None}


def main():
    db = sqlite3.connect(DB_PATH)
    db.executescript(SCHEMA)
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    snapshot = {"fetched": now, "markets": {}}
    for m in MARKETS:
        try:
            items = [x for x in (parse(i) for i in (yf.Ticker(m["symbol"]).news or [])) if x]
        except Exception as err:
            print(f"  {m['symbol']}: news failed ({err})")
            items = []
        db.executemany(
            "INSERT OR IGNORE INTO news (link, symbol, published, fetched, source, title, summary) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [(i["link"], m["symbol"], i["published"], now, i["source"], i["title"], i["summary"]) for i in items],
        )
        snapshot["markets"][m["id"]] = items[:10]
        print(f"  {m['symbol']}: {len(items)} headlines")
        time.sleep(0.5)
    db.commit()
    total = db.execute("SELECT COUNT(*) FROM news").fetchone()[0]
    db.close()
    NEWS_FILE.write_text(json.dumps(snapshot, indent=1))
    print(f"Saved news. {total:,} headlines in the archive.")


if __name__ == "__main__":
    main()
