# Writes history.json, the price history the MarketWatchr page's model reads
#   python -m market.export
#
# Shape: { "generated": "...", "series": { "^GSPC": { "start": "1927-12-30", "dates": [...], "closes": [...] } } }
# Dates are stored as day offsets from the first date to keep the file small.

import datetime
import json
import sqlite3

from market.paths import DB_PATH, HISTORY_FILE, TICKERS


def main():
    db = sqlite3.connect(DB_PATH)
    out = {"generated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), "series": {}}
    for symbol in TICKERS:
        rows = db.execute("SELECT date, close FROM prices WHERE symbol = ? ORDER BY date", (symbol,)).fetchall()
        if not rows:
            print(f"  {symbol}: no prices yet (run fetch + build)")
            continue
        start = datetime.date.fromisoformat(rows[0][0])
        out["series"][symbol] = {
            "start": rows[0][0],
            "days": [(datetime.date.fromisoformat(d) - start).days for d, _ in rows],
            "closes": [float(f"{c:.6g}") for _, c in rows],
        }
        print(f"  {symbol}: {len(rows):,} days, {rows[0][0]} to {rows[-1][0]}")
    db.close()
    HISTORY_FILE.write_text(json.dumps(out, separators=(",", ":")))
    print(f"Wrote {HISTORY_FILE} ({HISTORY_FILE.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
