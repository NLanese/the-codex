# Calculates stats about each day from market.db
#   python -m market.summarize
#
# These numbers describe "what the market looked like" on any given day. Later, the bot compares
# today's numbers with every past day to find similar moments in history.

import sqlite3

from market.paths import DB_PATH


def load_closes(db, symbol):
    """Returns two lists, oldest day first: dates and closing prices."""
    rows = db.execute(
        "SELECT date, close FROM prices WHERE symbol = ? ORDER BY date",
        (symbol,),                     # the comma makes this a one-item tuple, which ? placeholders need
    ).fetchall()                       # rows = [("1927-12-30", 17.66), ("1928-01-03", 17.76), ...]

    dates = []
    closes = []
    for date, close in rows:           # each row is a pair, so it can be "unpacked" into two variables
        dates.append(date)
        closes.append(close)
    return dates, closes               # returning two values at once (Python packs them into a tuple)


def returns(closes, days):
    """For each day, the % change from `days` trading days earlier (None when there's no earlier day)."""
    out = []
    for i in range(len(closes)):       # i = 0, 1, 2, ... one per day
        if i < days:
            out.append(None)           # the first few days have nothing to compare against
        else:
            out.append((closes[i] / closes[i - days] - 1) * 100)
    return out


def drawdown(closes, window=252):
    """For each day, how far (in %) the close is below the highest close of the past `window` days.
    252 trading days is about one year. 0 = at a new high; -10 = 10% below the high."""
    out = []
    for i in range(len(closes)):
        start = max(0, i - window + 1)         # don't go before the first day
        high = max(closes[start:i + 1])        # slice = the last `window` days, including today
        out.append((closes[i] / high - 1) * 100)
    return out


def fmt(value):
    """Shows a % with a sign, or a dash when there's no value."""
    return "     -" if value is None else f"{value:+6.2f}%"


def main():
    db = sqlite3.connect(DB_PATH)
    dates, closes = load_closes(db, "^GSPC")
    db.close()                                 # all the data is in the lists now

    r5 = returns(closes, 5)
    r20 = returns(closes, 20)
    dd = drawdown(closes)

    print("S&P 500, last 10 trading days")
    print(f"{'date':<12}{'close':>10}{'5-day':>10}{'20-day':>10}{'vs 1y high':>12}")
    for i in range(len(dates) - 10, len(dates)):          # the last 10 days
        print(f"{dates[i]:<12}{closes[i]:>10,.2f}{fmt(r5[i]):>10}{fmt(r20[i]):>10}{fmt(dd[i]):>12}")


if __name__ == "__main__":
    main()
