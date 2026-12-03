// MarketWatchr: financial headlines for every market, from Google News' free RSS search (no key, no credits).

// Like BetBot's injury report (injuries.mjs), the headlines are fetched at most once every NEWS_REFRESH_HOURS per server
// instance and kept in memory, so the news is pulled about twice a day. If Google can't be reached, the last good copy is
// used, then the pipeline's news.json snapshot (scripts/marketWatchr: python -m market.news).


///////////////////////////
// Imports and Constants //
///////////////////////////

import fs from "fs";          // File System (Interacts with other files in this project)
import path from "path";      // Path (Access files in this project)

export const NEWS_REFRESH_HOURS = 12;                 // Refreshes in 12 hours
const PER_MARKET = 8;                                 // Const for properly slicing titles 
const FEED = "https://news.google.com/rss/search";    // Source for financial news

// Leads to "/constants/projects/marketWatchr/news.json" (works on Vercel, whereas a string route would not)
const SNAPSHOT = path.join(process.cwd(), "constants", "projects", "marketWatchr", "news.json");   

// Tracks the last fetched News Report. If fetchedAt is more than 12 different than current, fetches again
let cache = { report: null, fetchedAt: 0 };

///////////////
// Functions //
///////////////

// This cleans up the RSS Response Google gives into actual words
const decode = (s) => String(s || "")
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;|&apos;/g, "'")
  .replace(/<[^>]+>/g, "").trim();


const tag = (xml, name) => decode((xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)) || [])[1]);

// Google News RSS -> [{ title, source, link, published }], newest first
export function parseFeed(xml) {
  const items = [];
  for (const block of xml.match(/<item>[\s\S]*?<\/item>/g) || []) {
    const source = tag(block, "source") || null;
    let title = tag(block, "title");
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));   // Google adds " - Source"
    const published = tag(block, "pubDate");
    items.push({ title, source, link: tag(block, "link"), published: published ? new Date(published).toISOString() : null });
  }
  return items.sort((a, b) => String(b.published).localeCompare(String(a.published)));
}

async function headlinesFor(market) {
  const q = `${market.news} when:2d`;   // only the last two days
  const res = await fetch(`${FEED}?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`,
    { headers: { "User-Agent": "Mozilla/5.0 (compatible; MarketWatchr/1.0)" }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Google News answered ${res.status}`);
  const seen = new Set();
  return parseFeed(await res.text()).filter((i) => {        // the same story is often syndicated under one title
    const k = i.title.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, PER_MARKET);
}

function snapshot() {
  try {
    const s = JSON.parse(fs.readFileSync(SNAPSHOT, "utf8"));
    return { updated: s.fetched, source: "pipeline snapshot", markets: s.markets || {} };
  } catch {
    return null;
  }
}

// { updated, source, markets: { gpus: [ { title, source, link, published } ] } }, or null if there's no news at all
export async function getNews(markets) {
  if (cache.report && Date.now() - cache.fetchedAt < NEWS_REFRESH_HOURS * 3600 * 1000) return cache.report;
  const out = {};
  let ok = 0;
  await Promise.all(markets.map(async (m) => {
    try {
      out[m.id] = await headlinesFor(m);
      ok++;
    } catch (err) {
      console.warn(`[marketWatchr] news for ${m.id} failed: ${err.message}`);
    }
  }));
  if (!ok) {
    console.warn("[marketWatchr] couldn't reach Google News; using the last good headlines");
    return cache.report || snapshot();
  }
  const fallback = cache.report?.markets || snapshot()?.markets || {};
  for (const m of markets) if (!out[m.id]) out[m.id] = fallback[m.id] || [];
  const report = { updated: new Date().toISOString(), source: "Google News", markets: out };
  cache = { report, fetchedAt: Date.now() };
  console.log(`[marketWatchr] fetched headlines for ${ok}/${markets.length} markets`);
  return report;
}

/////////////////////////////////////////////////////////////////////////////////////////////////////
// Headline tone, for when no AI is configured: counts words that usually mean bad or good news.    //
// Crude on purpose. The AI check (pages/api/marketWatchr/predict.js) replaces it when it can run.   //
/////////////////////////////////////////////////////////////////////////////////////////////////////

const BAD = /\b(plunge|plunges|plunged|tumble|tumbles|tumbled|sink|sinks|sank|slump|slumps|crash|crashes|selloff|sell-off|rout|plummet|plummets|sinks|drop|drops|dropped|fall|falls|fell|slide|slides|slid|loss|losses|miss|misses|missed|downgrade|downgraded|cut|cuts|probe|investigation|lawsuit|sued|ban|bans|banned|export controls|tariff|tariffs|recession|layoffs|warning|warns|fears|fraud|default|bankruptcy|halt|halted|bubble|weak|weaker|worst)\b/i;
const GOOD = /\b(surge|surges|surged|soar|soars|soared|jump|jumps|jumped|rally|rallies|rallied|gain|gains|gained|rise|rises|rose|climb|climbs|climbed|beat|beats|record|upgrade|upgraded|strong|stronger|boost|boosts|rebound|rebounds|rebounded|best|approval|approved|deal|partnership)\b/i;

// -1 (mostly bad), 0, +1 (mostly good), from the last 36 hours of headlines
export function headlineTone(items) {
  const recent = (items || []).filter((i) => !i.published || Date.now() - Date.parse(i.published) < 36 * 3600 * 1000);
  let net = 0;
  for (const i of recent) net += (BAD.test(i.title) ? -1 : 0) + (GOOD.test(i.title) ? 1 : 0);
  return { net, tone: net <= -3 ? -1 : net >= 4 ? 1 : 0, counted: recent.length };
}
