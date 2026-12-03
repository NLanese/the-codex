import json
from pathlib import Path                # Python Lib for finding files within the project

ROOT = Path(__file__).resolve().parent.parent           # scripts/marketWatchr
CODEX = ROOT.parent.parent                              # the-codex
RAW_DIR = ROOT / "data" / "raw"                         # downloaded CSVs (not committed, see .gitignore)

# The database and the files the website reads live with the other project data
DATA_DIR = CODEX / "constants" / "projects" / "marketWatchr"
DB_PATH = DATA_DIR / "market.db"
MARKETS_FILE = DATA_DIR / "markets.json"                # the one list of markets, shared with the website
HISTORY_FILE = DATA_DIR / "history.json"                # what the website's model reads (written by market.export)
NEWS_FILE = DATA_DIR / "news.json"                      # latest headlines snapshot (written by market.news)

_config = json.loads(MARKETS_FILE.read_text())
MARKETS = _config["markets"]
SIGNAL = _config["signal"]                              # the VIX: not rated, but used to describe how nervous the market is

# Markets: { "^GSPC": "S&P 500", ... } plus the VIX
TICKERS = {m["symbol"]: m["name"] for m in MARKETS}
TICKERS[SIGNAL["symbol"]] = SIGNAL["name"]
