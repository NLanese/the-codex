#!/bin/bash
# MarketWatchr pipeline: prices -> market.db -> history.json, plus a news snapshot.
# Run it from anywhere:  ./scripts/marketWatchr/run_all.sh
# Twice a day is plenty (the site also tops up prices and news on its own every 12 hours).
set -e
cd "$(dirname "$0")"
source .venv/bin/activate
python -m market.fetch
python -m market.build
python -m market.news
python -m market.export
