# Downloads full daily price history for each ticker into data/raw/<ticker>.csv
#   python -m market.fetch           # skips tickers already downloaded today
#   python -m market.fetch --force   # downloads everything again

import argparse
import datetime
import time

import yfinance as yf

from market.paths import RAW_DIR, TICKERS


# Gets the Path to the raw File for a given Stock Index
def raw_file(symbol):
    return RAW_DIR / f"{symbol.replace('^', '')}.csv" # - "^GSPC" isn't a nice filename, so strip the ^



# Checks whether data was refreshed today or not (T / F)
def fresh(path):
    # True if the file was already downloaded today
    if not path.exists():
        return False
    modified = datetime.date.fromtimestamp(path.stat().st_mtime)
    return modified == datetime.date.today()


# Takes a ticker symbol and fetches (Null)
def fetch(symbol, force=False):
    path = raw_file(symbol)

    # If Data was already added to CSV file...
    if fresh(path) and not force:
        print(f"  {symbol}: already downloaded today, skipping")
        return

    # Gets data from YFinance from given Ticker
    try:
        df = yf.Ticker(symbol).history(period="max", auto_adjust=False)
    except Exception as err:
        print(f"  {symbol}: download failed ({err}), skipping")
        return

    # If somehow the data comes back empty...
    if df.empty:
        print(f"  {symbol}: no data came back (bad ticker or rate-limited?)")
        return

    # Add new data to CSV
    df.to_csv(path)

    # Message Success
    print(f"  {symbol}: {len(df):,} days, {df.index[0].date()} to {df.index[-1].date()}")

#------#
# Main #
#------#

def main():
    parser = argparse.ArgumentParser(description="Download daily price history")
    parser.add_argument("--force", action="store_true", help="download even if already fetched today")
    args = parser.parse_args()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    for symbol in TICKERS:
        fetch(symbol, args.force)
        time.sleep(1)   # be polite to Yahoo; hammering it gets you blocked


if __name__ == "__main__":
    main()