// MarketWatchr: a rating for every market, for today, the end of the week and the end of the month.
//
// 1. Prices: history.json (from market.db) topped up from Yahoo Finance (server/helpers/marketData.mjs).
// 2. Stats model: finds the moments in each market's history most like now and rates what happened next
//    as Safe / Smart / Unsafe / Perilous (server/helpers/marketModel.mjs). Same prices, same answer.
// 3. News: each market's headlines from the last two days (server/helpers/marketNews.mjs), pulled twice a day.
// 4. The AI reads the headlines and may move each rating by at most ONE step (e.g. Safe -> Unsafe), for news the
//    prices haven't caught up with yet (an export ban announced after the close, an earnings miss, a lawsuit...).
//    No AI configured, or it fails: a simple headline-tone count is used instead, same one-step limit.
//
// The whole answer is worked out at most once every CACHE_HOURS and shared by every visitor (memory + Vercel's cache),
// so the news and the AI are both used about twice a day. Uses the same AI settings as BetBot: LLM_API_KEY, LLM_MODEL,
// optional LLM_BASE_URL.

import dns from "node:dns";
import { getMarketData } from "../../../server/helpers/marketData.mjs";
import { getNews, headlineTone } from "../../../server/helpers/marketNews.mjs";
import { analyzeMarket, shiftTier, TIERS, TIER_LABELS, MODEL_SETTINGS } from "../../../server/helpers/marketModel.mjs";

dns.setDefaultResultOrder("ipv4first");

export const config = { maxDuration: 60 };

const CACHE_HOURS = 12;
const BASE_URL = (process.env.LLM_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/$/, "");
const MODEL = process.env.LLM_MODEL || "";
const LLM_TIMEOUT_MS = 40_000;
const HORIZONS = ["today", "week", "month"];

let cache = { body: null, builtAt: 0 };
let building = null;   // one build at a time, even if several visitors arrive together

const pct = (x) => (x == null ? "?" : `${x > 0 ? "+" : ""}${x}%`);

const INSTRUCTIONS = `You are a careful market risk analyst. A stats model has rated each market below for three horizons
(today = next close, week = this Friday's close, month = this month's last close) using only price history: it finds the past
days whose setup looked most like now and checks what happened next. Ratings, worst to best: Perilous, Unsafe, Safe, Smart.
  Safe = about the market's normal risk.  Smart = better odds than normal without extra risk.
  Unsafe = more downside than normal.     Perilous = far more downside than normal and worse odds.

The model cannot read news. You get each market's headlines from the last two days. Move a rating by ONE step (-1 = worse,
+1 = better) only when the news shows something the prices may not have absorbed yet: a fresh shock (export ban, guidance
cut, lawsuit, regulation, war, a crash still unfolding) or a fresh catalyst (strong earnings, approval, policy relief).
Old or routine news, opinion pieces, and "stocks rose/fell today" recaps are already in the prices: shift 0. A fresh shock
usually matters most today and this week and fades by the month; say so with your shifts. Most shifts should be 0.

Reply with ONLY this JSON, no other text:
{"markets": [{"id": "gpus", "shift": {"today": 0, "week": 0, "month": 0}, "news": "one sentence on what the news says (or 'Nothing new that matters.')",
              "reason": "one short sentence on why you shifted, or why not"}],
 "summary": "two sentences on the market as a whole right now"}`;

function describeForAI(a, headlines) {
  if (!a.ok) return null;
  const s = a.setup;
  const lines = [
    `MARKET ${a.id}: ${a.name} (${a.symbol}). Last close ${a.lastDate}${a.live ? `, trading ${pct(Math.round(a.live.changePct * 100) / 100)} so far today` : ""}.`,
    `  Setup: 5-day ${pct(s.r5)}, 20-day ${pct(s.r20)}, 60-day ${pct(s.r60)}, ${s.drawdown}% from 1-year high, volatility ${s.vol}%/yr, ${pct(s.trend)} vs 200-day average.`,
    ...HORIZONS.map((h) => {
      const m = a.horizons[h].model;
      return `  ${h} (${m.days} session${m.days === 1 ? "" : "s"}): model says ${TIER_LABELS[m.tier]}. Up chance ${m.upChance}% (normal ${m.normal.upChance}%), ` +
             `typical move ${pct(m.typical)}, bad case (worst 10%) ${pct(m.badCase)} (normal ${pct(m.normal.badCase)}).`;
    }),
    "  Headlines:",
    ...(headlines.length ? headlines.map((n) => `   - ${n.published ? n.published.slice(0, 16).replace("T", " ") : "?"} ${n.source ? `[${n.source}] ` : ""}${n.title}`)
                         : ["   - (none)"]),
  ];
  return lines.join("\n");
}

function parseJson(text) {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("no JSON in reply");
  return JSON.parse(text.slice(start, end + 1));
}

async function askAI(prompt) {
  const apiKey = process.env.LLM_API_KEY;
  if ((!apiKey && !BASE_URL.includes("localhost")) || !MODEL) return { error: "AI not configured" };
  const body = { model: MODEL, messages: [{ role: "user", content: prompt }], temperature: 0, max_tokens: 6000 };
  if (/gemini|gpt-oss/i.test(MODEL)) body.reasoning_effort = "low";
  const send = (b) => fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    headers: { "Content-Type": "application/json", ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
    body: JSON.stringify(b),
  });
  try {
    let res = await send(body);
    if (res.status === 400 && body.reasoning_effort) {
      const { reasoning_effort, ...rest } = body;
      res = await send(rest);
    }
    if (!res.ok) return { error: `AI answered ${res.status}: ${(await res.text()).slice(0, 300)}` };
    const data = await res.json();
    return { parsed: parseJson(data.choices?.[0]?.message?.content || "") };
  } catch (err) {
    return { error: err.name === "TimeoutError" || err.name === "AbortError" ? "AI timed out" : err.message };
  }
}

async function build() {
  const started = Date.now();
  const data = await getMarketData();
  const analyzed = data.markets.map(analyzeMarket);
  const news = await getNews(data.markets);
  const headlinesOf = (id) => news?.markets?.[id] || [];

  const vix = data.vix?.closes?.length ? { level: Math.round(data.vix.closes[data.vix.closes.length - 1] * 10) / 10,
                                           date: data.vix.dates[data.vix.dates.length - 1] } : null;
  const blocks = analyzed.map((a) => describeForAI(a, headlinesOf(a.id))).filter(Boolean);
  const prompt = `${INSTRUCTIONS}\n\nToday is ${new Date().toISOString().slice(0, 10)}.` +
                 `${vix ? ` VIX (expected S&P volatility) is ${vix.level} as of ${vix.date}; about 12-20 is calm, 30+ is fear.` : ""}\n\n` +
                 blocks.join("\n\n");
  const ai = blocks.length ? await askAI(prompt) : { error: "no markets to rate" };
  if (ai.error) console.warn(`[marketWatchr] AI news check unavailable (${ai.error}); using headline tone instead`);
  const aiFor = (id) => (ai.parsed?.markets || []).find((m) => m.id === id) || null;

  const markets = analyzed.map((a) => {
    const headlines = headlinesOf(a.id);
    if (!a.ok) return { ...a, headlines };
    const fromAI = aiFor(a.id);
    const tone = headlineTone(headlines);
    const out = {};
    for (const h of HORIZONS) {
      const model = a.horizons[h].model;
      let shift = 0;
      if (fromAI) shift = Math.max(-1, Math.min(1, Math.round(Number(fromAI.shift?.[h]) || 0)));
      else if (!ai.parsed) shift = h === "month" ? 0 : tone.tone;     // headline tone only touches the short horizons
      out[h] = { ...a.horizons[h], shift, tier: shiftTier(model.tier, shift) };
    }
    return {
      ...a, horizons: out, headlines,
      newsTake: fromAI?.news || null,
      reason: fromAI?.reason || (!ai.parsed && tone.tone ? `Headlines lean ${tone.tone < 0 ? "bad" : "good"} (${tone.net > 0 ? "+" : ""}${tone.net} by word count).` : null),
    };
  });

  console.log(`[marketWatchr] rated ${markets.filter((m) => m.ok).length} markets in ${Date.now() - started} ms (AI: ${ai.parsed ? "yes" : "no"})`);
  return {
    builtAt: new Date().toISOString(),
    pricesFetchedAt: data.fetchedAt,
    pricesLive: data.markets.some((m) => m.source.includes("Yahoo")),
    historyGenerated: data.historyGenerated,
    newsUpdated: news?.updated || null,
    newsSource: news?.source || null,
    newsCheck: ai.parsed ? "ai" : "headline-tone",
    vix,
    summary: ai.parsed?.summary || null,
    tiers: TIERS,
    labels: TIER_LABELS,
    settings: MODEL_SETTINGS,
    markets,
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed" });
  }
  try {
    // Keep a full answer for 12 hours; one built without fresh prices (Yahoo was down) only for an hour
    const hours = cache.body?.pricesLive ? CACHE_HOURS : 1;
    if (!cache.body || Date.now() - cache.builtAt > hours * 3600 * 1000) {
      building = building || build().finally(() => { building = null; });
      const body = await building;
      cache = { body, builtAt: Date.now() };
    }
    const ttl = cache.body.pricesLive ? CACHE_HOURS * 3600 : 3600;
    res.setHeader("Cache-Control", `public, s-maxage=${ttl}, stale-while-revalidate=3600`);
    return res.status(200).json(cache.body);
  } catch (err) {
    console.error("[marketWatchr] couldn't build predictions", err);
    if (cache.body) return res.status(200).json(cache.body);   // older ratings beat none
    return res.status(500).json({ message: "Couldn't rate the markets right now. Please try again in a little while." });
  }
}
