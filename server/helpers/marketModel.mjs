// MarketWatchr: the stats model. For each market and each horizon (today, end of week, end of month) it answers
// "the last time this market looked like it does now, what happened next?", and turns that into one of four ratings.


// Nothing here guesses: it looks numbers up and does arithmetic, so the same prices always give the same answer.
// The AI (pages/api/marketWatchr/predict.js) only reads the news and can move a rating by at most one step.

// How it works...

// 1. Every past trading day of a market is described in 3 Time Ranges, providing 3 bits of info for each Range
  // 5 Day Eval                   // How Far Below the Yearly High it is
  // 20 Day Eval                  // How Volatile the prices have been
  // 60 Day Eval                  // How far abover or below the 200 day average the range has been

// 2. Today's setup is compared with every past day's (each number scaled by how much it normally varies), and the
//    closest ANALOG_SHARE of days (between MIN and MAX of them) are the "analogs": the moments in history most like now.

// 3. For a horizon of h trading days, the analogs' next-h-day moves are compared with the market's normal h-day moves:
//      up chance: how often it rose;   typical move: the median;   bad case: the worst 10% (10th percentile).

// 4. Rating (TIERS below, checked in this order):
//      Perilous: the bad case is far worse than normal (at least 1.6x) and it rises less often than normal, or the bad case
//                is more than twice normal, or it rises 10+ points less often than normal.
//      Smart:    it rises clearly more often than normal (+4 points), the typical move beats normal, and the bad case is no
//                worse than usual (or +8 points with a bad case at most 1.35x normal).
//      Unsafe:   the bad case is 1.25x normal or worse, or it rises 5+ points less often than normal.
//      Safe:     everything else: about a normal amount of risk for this market.

import { dateIn } from "./marketData.mjs";

// Rating Tiers for Buying Safety
export const TIERS = ["perilous", "unsafe", "safe", "smart"];   
export const TIER_LABELS = { safe: "Safe", smart: "Smart", unsafe: "Unsafe", perilous: "Perilous" };

// Adjustments for Tier Ranges and for Analysis Preferance 
export const MODEL_SETTINGS = {
  ANALOG_SHARE: 0.02,     // closest 2% of history
  MIN_ANALOGS: 40,
  MAX_ANALOGS: 250,
  MIN_HISTORY: 400,       // trading days needed before a market can be rated at all
  WEIGHTS: { r5: 1, r20: 1, r60: 0.75, drawdown: 1, vol: 1.25, trend: 0.75 },
  PERILOUS_TAIL: 1.6, PERILOUS_EDGE: -2, PERILOUS_TAIL_ALONE: 2.2, PERILOUS_EDGE_ALONE: -10,
  SMART_EDGE: 4, SMART_TAIL: 1.15, SMART_EDGE_STRONG: 8, SMART_TAIL_STRONG: 1.35,
  UNSAFE_TAIL: 1.25, UNSAFE_EDGE: -5,
};

////////////////
// Setup math //
////////////////

  ///////////////////////////////
  // Sets Up Arrays showing how Volatile the given Data was per Day in Timeframes
  //   closes = every closing price, oldest first, today last
  //   Every window looks BACKWARD: a day only uses itself and the days before it,
  export function setups(closes) {
    const nDays = closes.length;                // Gets length of how many dates' closings were input
    const out = [];

    for (let i = 0; i < nDays; i++) {
      if (i < 252) { out.push(null); continue; }   // Not a full year of history behind this day yet

      const lastYear = closes.slice(i - 251, i + 1);   // This day + the 251 days before it
      const last200 = closes.slice(i - 199, i + 1);    // This day + the 199 days before it
      const last21 = closes.slice(i - 20, i + 1);      // 21 closes = 20 day-to-day moves

      const yearHigh = Math.max(...lastYear);                                  // Highest close in this day's past year
      const average200 = last200.reduce((a, b) => a + b, 0) / 200;            // Average close over this day's past 200 days
      const dailyMoves = last21.slice(1).map((c, k) => Math.log(c / last21[k]));   // Each day's move vs the day before
      const avgMove = dailyMoves.reduce((a, b) => a + b, 0) / 20;
      const spread = Math.sqrt(dailyMoves.reduce((a, m) => a + (m - avgMove) ** 2, 0) / 20);   // How much the moves bounce around

      out.push({
        r5: (closes[i] / closes[i - 5] - 1) * 100,       // % change over the last 5 days
        r20: (closes[i] / closes[i - 20] - 1) * 100,     // % change over the last 20 days
        r60: (closes[i] / closes[i - 60] - 1) * 100,     // % change over the last 60 days
        drawdown: (closes[i] / yearHigh - 1) * 100,      // % below this day's 1-year high (0 = at the high)
        vol: spread * Math.sqrt(252) * 100,              // How jumpy, as a yearly %, like the VIX
        trend: (closes[i] / average200 - 1) * 100,       // % above (+) or below (-) this day's 200-day average
      });
    }
    return out;
  }
  
  //////////////////////////////
  // Finds the First, Second, Third or Fourth Quartile Values in a Given sorted Dataset
  function quantile(sorted, q) {
    if (!sorted.length) return null;
    const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  //////////////////////////////
  // Checks the Quartile Values for specific Index Movement History (Describes the Movement Data Numerically)
  function describe(moves) {
    const s = moves.slice().sort((a, b) => a - b);
    return {
      count: s.length,
      upChance: (s.filter((x) => x > 0).length / s.length) * 100,
      median: quantile(s, 0.5),
      badCase: quantile(s, 0.1),
      goodCase: quantile(s, 0.9),
    };
  }

  /////////////////////////////
  // Finds dates in history with similar financial trends as today
  //  analogs: [ { index: 20512, distance: 0.31 }, { index: 18077, distance: 0.34 }, etc]
  //  index - being the date (in order of days pulled) 
  //  distance - being the closeness to today's trends (0 being identical)
  export function findAnalogs(sets) {
    const keys = Object.keys(MODEL_SETTINGS.WEIGHTS);
    const valid = [];

    // Takes all sets with a valid row of data
    for (let i = 0; i < sets.length; i++) {
      if (sets[i]) {
        valid.push(i)
      };
    }

    // If not enough data or if Today doesnt have valid data, return null
    const lastInSet = sets.length - 1;
    if (!sets[lastInSet] || valid.length < M.MIN_HISTORY) {
      return null
    };

    // Some math to weigh the differences in volatility over different periods of time
    const spread = {};
    for (const k of keys) {
      const vals = valid.map((i) => sets[i][k]);
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      spread[k] = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length) || 1;
    }

    const today = sets[lastInSet];

    // Finds Days in the Past similar to today. Needs a full month of data
    const candidates = valid.filter((i) => i < lastInSet - 21).map((i) => {
      let d = 0;
      for (const k of keys) d += M.WEIGHTS[k] * ((sets[i][k] - now[k]) / spread[k]) ** 2;
      return { index: i, distance: Math.sqrt(d) };
    });
    candidates.sort((a, b) => a.distance - b.distance);
    const k = Math.max(M.MIN_ANALOGS, Math.min(M.MAX_ANALOGS, Math.round(candidates.length * M.ANALOG_SHARE)));
    return { analogs: candidates.slice(0, k), candidates: candidates.length };
  }

// The rating for one horizon, from the analogs' next-h-day moves vs every day's next-h-day moves
export function rate(closes, sets, analogs, h) {
  const move = (i) => (closes[i + h] / closes[i] - 1) * 100;
  const usable = (i) => i + h < closes.length;
  const normal = [];
  for (let i = 0; i < sets.length; i++) if (sets[i] && usable(i)) normal.push(move(i));
  const like = analogs.filter((a) => usable(a.index)).map((a) => move(a.index));
  const base = describe(normal);
  const now = describe(like);

  const tail = Math.max(-now.badCase, 0.01) / Math.max(-base.badCase, 0.01);   // >1 = the bad case is worse than usual
  const edge = now.upChance - base.upChance;                                   // points
  const typicalEdge = now.median - base.median;

  let tier;
  if ((tail >= M.PERILOUS_TAIL && edge <= M.PERILOUS_EDGE) || tail >= M.PERILOUS_TAIL_ALONE || edge <= M.PERILOUS_EDGE_ALONE) tier = "perilous";
  else if ((edge >= M.SMART_EDGE && typicalEdge > 0 && tail <= M.SMART_TAIL) || (edge >= M.SMART_EDGE_STRONG && tail <= M.SMART_TAIL_STRONG)) tier = "smart";
  else if (tail >= M.UNSAFE_TAIL || edge <= M.UNSAFE_EDGE) tier = "unsafe";
  else tier = "safe";

  const r = (x) => Math.round(x * 100) / 100;
  return {
    tier, days: h,
    upChance: r(now.upChance), typical: r(now.median), badCase: r(now.badCase), goodCase: r(now.goodCase),
    normal: { upChance: r(base.upChance), typical: r(base.median), badCase: r(base.badCase) },
    edge: r(edge), tail: r(tail), analogs: like.length,
  };
}

//////////////
// Horizons //
//////////////

// NYSE holidays (weekdays the market is closed). Add next year's when it's published.
const HOLIDAYS = new Set([
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
  "2028-01-17", "2028-02-21", "2028-04-14", "2028-05-29", "2028-06-19", "2028-07-04", "2028-09-04", "2028-11-23", "2028-12-25",
]);
const nextDay = (iso) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const weekday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();   // 0 Sunday ... 6 Saturday
const isSession = (iso) => weekday(iso) % 6 !== 0 && !HOLIDAYS.has(iso);

export function niceDate(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

// From a market's last close: how many steps until the next session, the end of that week, and the end of that month.
// Stocks count trading sessions; crypto counts every day.
export function horizons(lastDate, calendar) {
  const counts = calendar === "crypto" ? () => true : isSession;
  // The next session after the last close, but never one that's already in the past (if the prices are a few days old,
  // "today" still means today, and the move is counted from the last close we have)
  const today = dateIn("America/New_York");
  let first = nextDay(lastDate);
  while (!counts(first) || first < today) first = nextDay(first);
  // Steps from the last close through the first day (on or after `first`) that `stop`s, and the last session counted
  const walk = (stop) => {
    let steps = 0, end = null;
    for (let x = nextDay(lastDate), guard = 0; guard < 400; guard++, x = nextDay(x)) {
      if (counts(x)) { steps++; end = x; }
      if (x >= first && stop(x)) break;
    }
    return { days: steps, date: end };
  };
  const firstMonth = first.slice(0, 7);
  return {
    today: { ...walk(() => true), label: first === today ? "Today" : `Next session (${niceDate(first)})` },
    week: { ...walk((x) => weekday(x) === 5), label: "End of week" },                          // Friday's close
    month: { ...walk((x) => nextDay(x).slice(0, 7) !== firstMonth), label: "End of month" },   // the month's last close
  };
}

///////////////////
// Whole market  //
///////////////////

// Everything the page and the AI need for one market
export function analyzeMarket(market) {
  const { closes, dates } = market;
  const base = { id: market.id, symbol: market.symbol, name: market.name, group: market.group, live: market.live,
                 source: market.source, lastDate: dates[dates.length - 1] || null, lastClose: closes[closes.length - 1] ?? null };
  if (closes.length < M.MIN_HISTORY) return { ...base, ok: false, reason: "Not enough price history yet." };

  const sets = setups(closes);
  const found = findAnalogs(sets);
  if (!found) return { ...base, ok: false, reason: "Not enough price history yet." };
  const h = horizons(base.lastDate, market.calendar);
  const now = sets[sets.length - 1];
  const r1 = (x) => Math.round(x * 10) / 10;
  const similar = found.analogs.slice(0, 5).map((a) => dates[a.index]);
  return {
    ...base, ok: true,
    since: dates[0],
    setup: { r5: r1(now.r5), r20: r1(now.r20), r60: r1(now.r60), drawdown: r1(now.drawdown), vol: r1(now.vol), trend: r1(now.trend) },
    similarDays: similar,
    horizons: Object.fromEntries(Object.entries(h).map(([k, v]) => [k, { ...v, model: rate(closes, sets, found.analogs, v.days) }])),
    spark: closes.slice(-60).map((c) => Math.round(c * 100) / 100),
  };
}

// Moves a rating `steps` along TIERS (clamped)
export function shiftTier(tier, steps) {
  const i = TIERS.indexOf(tier);
  return TIERS[Math.max(0, Math.min(TIERS.length - 1, i + steps))];
}
