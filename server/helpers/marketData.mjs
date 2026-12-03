// MarketWatchr: daily closing prices for every market in constants/projects/marketWatchr/markets.json.
//
// Two sources, merged:
//   1. history.json, exported from market.db by the pipeline (scripts/marketWatchr). Decades of history for the indexes,
//      which is what the model searches for similar moments.
//   2. Yahoo Finance's free chart feed (no key), pulled at most once every DATA_REFRESH_HOURS per server instance.
//      It tops up anything newer than history.json, and fills in a market the pipeline hasn't downloaded yet.
// If Yahoo can't be reached, the last good copy (or history.json alone) is used and the page says how old it is.

///////////////////////////
// Imports and Constants //
///////////////////////////

import fs from "fs";          // File System (Interacts with other files in this project)
import path from "path";      // Path (Access files in this project)

const DATA_DIR = path.join(process.cwd(), "constants", "projects", "marketWatchr");
export const DATA_REFRESH_HOURS = 12;
const YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart/";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; MarketWatchr/1.0)" };

let config = null;
let history = null;
let cache = { data: null, fetchedAt: 0 };

export function loadConfig() {
  if (!config) config = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "markets.json"), "utf8"));
  return config;
}

function loadHistory() {
  if (history) return history;
  const file = path.join(DATA_DIR, "history.json");
  history = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { generated: null, series: {} };
  return history;
}

// "1927-12-30" + 3 days -> "1928-01-02"
function addDays(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// A unix time as a calendar date in a time zone
export function dateIn(timeZone, ms = Date.now()) {
  return new Date(ms).toLocaleDateString("en-CA", { timeZone });   // en-CA writes YYYY-MM-DD
}

function fromHistory(symbol) {
  const s = loadHistory().series[symbol];
  if (!s) return { dates: [], closes: [] };
  return { dates: s.days.map((d) => addDays(s.start, d)), closes: s.closes.slice() };
}

// Yahoo's daily bars for one symbol. full = whole history (for markets history.json doesn't have yet).
async function fromYahoo(symbol, full) {
  const now = Math.floor(Date.now() / 1000);
  const range = full ? `period1=0&period2=${now}` : "range=6mo";
  const res = await fetch(`${YAHOO}${encodeURIComponent(symbol)}?${range}&interval=1d&includePrePost=false`,
    { headers: HEADERS, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Yahoo answered ${res.status}`);
  const result = (await res.json())?.chart?.result?.[0];
  if (!result?.timestamp) throw new Error("no bars");
  const tz = result.meta?.exchangeTimezoneName || "America/New_York";
  const close = result.indicators?.quote?.[0]?.close || [];
  const bars = [];
  result.timestamp.forEach((t, i) => {
    if (close[i] == null) return;
    const date = dateIn(tz, t * 1000);
    if (bars.length && bars[bars.length - 1].date === date) bars[bars.length - 1].close = close[i];
    else bars.push({ date, close: close[i] });
  });
  return { bars, tz, price: result.meta?.regularMarketPrice ?? null, sessionEnd: result.meta?.currentTradingPeriod?.regular?.end ?? null };
}

// Is the last bar still being traded (today's session hasn't closed)? Then it's not a close yet.
function isUnfinished(date, market, tz, sessionEnd) {
  const today = dateIn(tz);
  if (date < today) return false;
  if (market.calendar === "crypto") return true;                         // a crypto "day" ends at midnight UTC
  return sessionEnd ? Date.now() / 1000 < sessionEnd : true;
}

async function loadOne(market) {
  const base = fromHistory(market.symbol);
  const out = { ...market, dates: base.dates, closes: base.closes, source: base.dates.length ? "history" : "none", live: null };
  try {
    const y = await fromYahoo(market.symbol, base.dates.length < 300);
    let bars = y.bars;
    let live = null;
    const last = bars[bars.length - 1];
    if (last && isUnfinished(last.date, market, y.tz, y.sessionEnd)) {
      bars = bars.slice(0, -1);
      live = { date: last.date, price: y.price ?? last.close };
    }
    const lastKnown = out.dates[out.dates.length - 1] || "";
    for (const b of bars) {
      if (b.date > lastKnown) { out.dates.push(b.date); out.closes.push(b.close); }
      else if (b.date === lastKnown) out.closes[out.closes.length - 1] = b.close;   // Yahoo's final number wins
    }
    if (live && out.closes.length) live.changePct = (live.price / out.closes[out.closes.length - 1] - 1) * 100;
    out.live = live;
    out.source = base.dates.length ? "history + Yahoo" : "Yahoo";
  } catch (err) {
    console.warn(`[marketWatchr] couldn't top up ${market.symbol} from Yahoo: ${err.message}`);
  }
  return out;
}

// Runs fn over items, at most `limit` at a time (so Yahoo isn't hit with 20 requests at once)
async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

// { markets: [{ id, symbol, name, group, calendar, news, dates[], closes[], live, source }], vix, historyGenerated, fetchedAt }
export async function getMarketData() {
  if (cache.data && Date.now() - cache.fetchedAt < DATA_REFRESH_HOURS * 3600 * 1000) return cache.data;
  const cfg = loadConfig();
  const all = await pool([...cfg.markets, { ...cfg.signal, id: "vix", calendar: "stock" }], 5, loadOne);
  const vix = all.pop();
  const data = { markets: all, vix, historyGenerated: loadHistory().generated, fetchedAt: new Date().toISOString() };
  const topped = all.filter((m) => m.source.includes("Yahoo")).length;
  console.log(`[marketWatchr] prices loaded: ${topped}/${all.length} markets topped up from Yahoo`);
  // Only keep it for the full 12 hours if Yahoo actually answered; otherwise try again in an hour
  cache = { data, fetchedAt: topped ? Date.now() : Date.now() - (DATA_REFRESH_HOURS - 1) * 3600 * 1000 };
  return data;
}
