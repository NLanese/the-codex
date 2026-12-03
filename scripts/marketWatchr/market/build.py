# Loads data/raw/*.csv into market.db
#   python -m market.build

import csv
import sqlite3

from market.paths import DB_PATH, TICKERS
from market.fetch import raw_file

SCHEMA = """
CREATE TABLE IF NOT EXISTS tickers (
    symbol TEXT PRIMARY KEY,
    name   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS prices (
    symbol TEXT NOT NULL,
    date   TEXT NOT NULL,        -- 'YYYY-MM-DD'; text sorts correctly in this format
    open   REAL, high REAL, low REAL, close REAL NOT NULL,
    volume INTEGER,
    PRIMARY KEY (symbol, date)   -- one row per ticker per day, so re-running can't duplicate
);

-- Headlines saved by market.news, twice a day. The link is the key, so the same story is only stored once.
CREATE TABLE IF NOT EXISTS news (
    link      TEXT PRIMARY KEY,
    symbol    TEXT NOT NULL,
    published TEXT,              -- ISO time the story came out
    fetched   TEXT NOT NULL,     -- ISO time we saved it
    source    TEXT,
    title     TEXT NOT NULL,
    summary   TEXT
);
CREATE INDEX IF NOT EXISTS news_by_symbol ON news (symbol, published);
"""


# Changes string values like "16.03" into numbers (16.03), and changes blank cells to None type
def to_float(text):
    return float(text) if text not in ("", None) else None


def load(db, symbol):
    path = raw_file(symbol) # Gets the Spreadsheet (path) for a Ticker

    # If there is no Spreadsheet Path, log that a fetch call is needed
    if not path.exists():
        print(f"  {symbol}: no file, run fetch first")
        return 0

    
    rows = []
    with open(path, newline="") as f:          # Opens the File for a given ticker, refers to it as 'f'. Newline ="" tells the compiler how to handle line endings in the document
        for r in csv.DictReader(f):            # Reads the top row on the table to extract column titles. sets up the CSV Parser's Dictrionary (its titles and what columns correlate to them)
            
            # Checks to make sure there is a "Closing" Value for the day, since there will not always be
            close = to_float(r["Close"])       
            if close is None:
                continue # No closing price for this day, skip it and move on


            rows.append((
                symbol,                        # symbol provided in Params
                r["Date"][:10],                # Converts "1950-01-03 00:00:00-05:00" into "1950-01-03"
                    to_float(r["Open"]),       # Finds the "Open" Column
                    to_float(r["High"]),       # Finds the "High" Column
                    to_float(r["Low"]),        # Finds the "Low" Column
                    close,                     # We already grabbed the Close Column
                int(float(r["Volume"])) if r["Volume"] else None,
            ))
        # End of Dictionary
    # Finishes File Reading

    db.executemany( 
        "INSERT OR REPLACE INTO prices (symbol, date, open, high, low, close, volume) VALUES (?, ?, ?, ?, ?, ?, ?)",
        rows,
    )
    return len(rows)


def main():
    db = sqlite3.connect(DB_PATH)
    db.executescript(SCHEMA)
    db.executemany("INSERT OR REPLACE INTO tickers VALUES (?, ?)", TICKERS.items())
    for symbol in TICKERS:
        print(f"  {symbol}: {load(db, symbol):,} rows")
    db.commit()     # nothing is saved until you commit
    db.close()
    print(f"Built {DB_PATH}")


if __name__ == "__main__":
    main()