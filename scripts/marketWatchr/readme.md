# MarketWatchr pipeline

Moved here from the old `market_history` project. It downloads daily price history for every market in
`constants/projects/marketWatchr/markets.json`, stores it in `constants/projects/marketWatchr/market.db`,
and exports `history.json`, which the MarketWatchr page's model reads.

## First time
```
cd scripts/marketWatchr
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
chmod +x run_all.sh
```

## Every run (twice a day is plenty)
```
./run_all.sh
```

| Step | What it does |
|---|---|
| `python -m market.fetch` | Full daily history for every market from Yahoo Finance into `data/raw/<ticker>.csv` (skips ones already downloaded today; `--force` to redo) |
| `python -m market.build` | Loads the CSVs into `market.db` (`prices`, `tickers`, `news` tables) |
| `python -m market.news` | Saves the latest Yahoo Finance headlines for each market into the `news` table, so there's a news history over time (like BetBot's injury history) |
| `python -m market.export` | Writes `history.json` (dates + closes per market) for the website |
| `python -m market.summarize` | Prints the S&P 500's last 10 days (5-day, 20-day, vs 1-year high) |

Commit `market.db` and `history.json` after a run so the deployed site gets the new history.
The site doesn't depend on the pipeline being run daily: every 12 hours it also pulls the latest prices and headlines itself.

## Adding a market
Add it to `markets.json` (Yahoo ticker, name, group, news search), run `./run_all.sh`, commit.
