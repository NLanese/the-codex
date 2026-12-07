#!/usr/bin/env node
/*
    Pokédex data sync
    -----------------
    Pulls every Pokémon (and alternate form) from PokéAPI ONCE and boils it down
    into a single static file the Pokédex page reads:

        public/data/pokedex/pokedex.json

    The website never calls PokéAPI at runtime. Re-run this when new Pokémon or
    games are added to PokéAPI:

        node scripts/pokedex/syncPokedex.mjs              # full sync (uses the cache)
        node scripts/pokedex/syncPokedex.mjs --refresh    # ignore the cache, download everything again
        node scripts/pokedex/syncPokedex.mjs --limit 30   # quick test with the first 30 Pokémon
        node scripts/pokedex/syncPokedex.mjs --offline    # rebuild the JSON from the cache only

    Every API response is cached in scripts/pokedex/.cache/ (git-ignored), so a
    second run takes seconds and a run that gets interrupted picks up where it
    left off. A full first run is roughly 4,500 requests and takes a few minutes.
    PokéAPI asks that you cache what you download, which is exactly what this does.

    What ends up in the file, per Pokémon:
        name, form, National Dex number, types, base stats, abilities (+ hidden),
        games it appears in, its evolution line, and every move it can learn
        (with how it learns it and the latest level-up level).
*/

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const API = "https://pokeapi.co/api/v2";

// ---------------------------------------------------------------- options
const args = process.argv.slice(2);
const has = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i === -1 ? fallback : args[i + 1];
};
const REFRESH = has("refresh");
const OFFLINE = has("offline");
const LIMIT = Number(opt("limit", 0)) || 0;
const CONCURRENCY = Number(opt("concurrency", 8)) || 8;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CACHE = opt("cache", path.join(ROOT, "scripts/pokedex/.cache"));
const OUT_FILE = opt("out", path.join(ROOT, "public/data/pokedex/pokedex.json"));

// ---------------------------------------------------------------- fetching
let requests = 0;
let cacheHits = 0;
const missing = [];

function cachePath(url) {
    const key = url.replace(API + "/", "").replace(/\/$/, "").replace(/[/?=&]/g, "_");
    return path.join(CACHE, key + ".json");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url) {
    const file = cachePath(url);
    if (!REFRESH && fs.existsSync(file)) {
        cacheHits++;
        return JSON.parse(fs.readFileSync(file, "utf8"));   // a cached 404 is stored as null
    }
    if (OFFLINE) {
        // Usually something PokéAPI didn't have when it was first synced; skip it like a 404
        missing.push(url);
        return null;
    }
    for (let attempt = 1; ; attempt++) {
        try {
            const res = await fetch(url, { headers: { "User-Agent": "the-codex-pokedex-sync" } });
            if (res.status === 404) {
                fs.mkdirSync(path.dirname(file), { recursive: true });
                fs.writeFileSync(file, "null");
                return null;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            requests++;
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, JSON.stringify(json));
            return json;
        } catch (err) {
            if (attempt >= 4) throw new Error(`${url} failed after ${attempt} tries: ${err.message}`);
            await sleep(500 * 2 ** attempt);
        }
    }
}

// Runs fn over items with a few requests in flight at once, printing progress
async function pool(label, items, fn) {
    const results = new Array(items.length);
    let next = 0;
    let done = 0;
    const tick = () => {
        if (process.stdout.isTTY) process.stdout.write(`\r  ${label}: ${done}/${items.length}   `);
    };
    async function worker() {
        while (next < items.length) {
            const i = next++;
            results[i] = await fn(items[i], i);
            done++;
            if (done % 25 === 0 || done === items.length) tick();
        }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length || 1) }, worker));
    if (process.stdout.isTTY) process.stdout.write("\n");
    else console.log(`  ${label}: ${done}/${items.length}`);
    return results;
}

const idFromUrl = (url) => Number(String(url).replace(/\/$/, "").split("/").pop());

// ---------------------------------------------------------------- download
async function download() {
    console.log(`Pokédex sync  (cache: ${path.relative(ROOT, CACHE)})`);

    const list = await getJSON(`${API}/pokemon?limit=100000&offset=0`);
    let entries = list.results;
    if (LIMIT) entries = entries.slice(0, LIMIT);

    const pokemon = (await pool("Pokémon", entries, (e) => getJSON(e.url))).filter(Boolean);

    const speciesUrls = [...new Set(pokemon.map((p) => p.species.url))];
    const species = (await pool("Species", speciesUrls, (u) => getJSON(u))).filter(Boolean);

    const chainUrls = [...new Set(species.map((s) => s.evolution_chain?.url).filter(Boolean))];
    const chains = (await pool("Evolution chains", chainUrls, (u) => getJSON(u))).filter(Boolean);

    // Species that appear in a chain but weren't downloaded yet (only happens with --limit)
    const haveSpecies = new Set(species.map((s) => s.id));
    const chainSpeciesUrls = [];
    const walk = (node) => {
        if (!haveSpecies.has(idFromUrl(node.species.url))) chainSpeciesUrls.push(node.species.url);
        node.evolves_to.forEach(walk);
    };
    chains.forEach((c) => walk(c.chain));
    const extraSpecies = (await pool("Extra species", [...new Set(chainSpeciesUrls)], (u) => getJSON(u))).filter(Boolean);

    const vgList = await getJSON(`${API}/version-group?limit=1000`);
    const versionGroups = (await pool("Version groups", vgList.results, (e) => getJSON(e.url))).filter(Boolean);
    const vList = await getJSON(`${API}/version?limit=1000`);
    const versions = (await pool("Versions", vList.results, (e) => getJSON(e.url))).filter(Boolean);

    const moveUrls = [...new Set(pokemon.flatMap((p) => p.moves.map((m) => m.move.url)))];
    const moves = (await pool("Moves", moveUrls, (u) => getJSON(u))).filter(Boolean);

    const abilityUrls = [...new Set(pokemon.flatMap((p) => p.abilities.map((a) => a.ability.url)))];
    const abilities = (await pool("Abilities", abilityUrls, (u) => getJSON(u))).filter(Boolean);

    const championsLearnsets = await getChampionsLearnsets();
    const championsMoves = await getChampionsMoveChanges();
    const championsItems = await getChampionsItems();
    const moveTags = await getMoveTags();

    return { pokemon, species: [...species, ...extraSpecies], chains, versionGroups, versions, moves, abilities, championsLearnsets, championsMoves, championsItems, moveTags };
}

// ---------------------------------------------------------------- Pokémon Champions (from Showdown)
// PokéAPI is months behind on Champions, so its movepools and move changes come from Pokémon
// Showdown's Champions mod instead, which is kept up to date with each regulation.
const SHOWDOWN_DATA = "https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/";
const SHOWDOWN_CHAMPIONS = SHOWDOWN_DATA + "mods/champions/";

// Downloads one file of the mod (re-downloaded once a day, since it changes often)
const getShowdownChampionsFile = (name) => getShowdownFile(`mods/champions/${name}`);

// Downloads one file of Showdown's data folder, e.g. "items.ts" or "mods/champions/items.ts"
async function getShowdownFile(name) {
    const file = path.join(CACHE, "showdown_" + name.replace("mods/champions/", "champions_").replace(/\//g, "_"));
    let text = null;
    if (!REFRESH && fs.existsSync(file) && (OFFLINE || Date.now() - fs.statSync(file).mtimeMs < 24 * 3600 * 1000)) {
        text = fs.readFileSync(file, "utf8");
    } else if (!OFFLINE) {
        try {
            const res = await fetch(SHOWDOWN_DATA + name, { headers: { "User-Agent": "the-codex-pokedex-sync" } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            text = await res.text();
            fs.mkdirSync(CACHE, { recursive: true });
            fs.writeFileSync(file, text);
        } catch (err) {
            if (fs.existsSync(file)) text = fs.readFileSync(file, "utf8");
            console.warn(`  Couldn't download Showdown's Champions ${name} (${err.message})${text ? "; using the cached copy." : "."}`);
        }
    }
    return text;
}

async function getChampionsLearnsets() {
    const text = await getShowdownChampionsFile("learnsets.ts");
    if (!text) {
        console.warn("  No Showdown Champions movepools; falling back to PokéAPI's (often incomplete).");
        return null;
    }
    return parseShowdownLearnsets(text);
}

async function getChampionsMoveChanges() {
    const text = await getShowdownChampionsFile("moves.ts");
    if (!text) {
        console.warn("  No Showdown Champions move changes; moves keep their main-series power, accuracy and type.");
        return null;
    }
    return parseShowdownMoveChanges(text);
}

// Move tags (contact, punch, slicing...) from Showdown's move flags, with Champions' changes on top.
// -> { showdownMoveId: ["contact", "slicing"] }
async function getMoveTags() {
    const [baseText, champText] = await Promise.all([getShowdownFile("moves.ts"), getShowdownChampionsFile("moves.ts")]);
    if (!baseText) {
        console.warn("  No Showdown move data; moves will have no tags (contact, punch...).");
        return null;
    }
    return { tags: parseShowdownMoveTags(baseText, champText || ""), spread: parseShowdownSpreadMoves(baseText, champText || "") };
}

// PokéAPI move slug -> Showdown move id ("vice-grip" is "visegrip" on Showdown)
const SHOWDOWN_MOVE_ALIASES = { "vice-grip": "visegrip" };
export const showdownMoveId = (slug) => SHOWDOWN_MOVE_ALIASES[slug] || slug.replace(/-/g, "");

// Only the flags abilities, items and moves react to; the rest are simulator bookkeeping
export const MOVE_TAG_FLAGS = [
    "contact", "punch", "bite", "slicing", "sound", "pulse", "bullet", "wind", "dance", "powder",
    "heal", "charge", "recharge", "bypasssub", "reflectable", "defrost",
];

// Moves that hit more than one Pokémon in Doubles (0.75× damage when they do), with Champions' changes on top
const SPREAD_TARGETS = ["allAdjacentFoes", "allAdjacent"];
export function parseShowdownSpreadMoves(baseText, champText) {
    const targets = {};
    for (const text of [baseText, champText]) {
        for (const [id, body] of Object.entries(showdownBlocks(text || ""))) {
            const t = body.match(/^\t\ttarget: "(.+?)",/m)?.[1];
            if (t) targets[id] = t;
        }
    }
    return new Set(Object.keys(targets).filter((id) => SPREAD_TARGETS.includes(targets[id])));
}

export function parseShowdownMoveTags(baseText, champText) {
    const flagsOf = (body) => {
        const f = body.match(/^\t\tflags: \{([\s\S]*?)\},/m)?.[1];
        return f === undefined ? undefined : [...f.matchAll(/([a-z]+): 1/g)].map((x) => x[1]).filter((x) => MOVE_TAG_FLAGS.includes(x));
    };
    const out = {};
    for (const [id, body] of Object.entries(showdownBlocks(baseText))) {
        const flags = flagsOf(body);
        if (flags !== undefined) out[id] = flags;
    }
    for (const [id, body] of Object.entries(showdownBlocks(champText))) {
        const flags = flagsOf(body);   // a Champions entry with flags replaces them all
        if (flags !== undefined) out[id] = flags;
    }
    return out;
}

// moves.ts -> { showdownMoveId: { power?, acc?, type?, pp?, chance? } } for the stats Champions changed
export function parseShowdownMoveChanges(text) {
    const out = {};
    const entry = /^\t([a-z0-9]+): \{\n([\s\S]*?)^\t\},?$/gm;
    let m;
    while ((m = entry.exec(text))) {
        const body = m[2];
        const field = (name) => body.match(new RegExp(`^\\t\\t${name}: (.+?),`, "m"))?.[1];
        const change = {};
        const bp = field("basePower");
        if (bp !== undefined) change.power = Number(bp);
        const acc = field("accuracy");
        if (acc !== undefined) change.acc = acc === "true" ? null : Number(acc);   // true = never misses
        const type = field("type");
        if (type !== undefined) change.type = type.replace(/"/g, "").toLowerCase();
        const pp = field("pp");
        if (pp !== undefined) change.pp = Number(pp);
        const chance = body.match(/^\t\tsecondary: \{\n\t\t\tchance: (\d+)/m);
        if (chance) change.chance = Number(chance[1]);
        if (Object.keys(change).length) out[m[1]] = change;
    }
    return out;
}

// Held items usable in Champions: Showdown's main item list, with the Champions mod's
// availability changes on top, and the short descriptions from data/text/items.ts
async function getChampionsItems() {
    const [baseText, modText, descText] = await Promise.all([
        getShowdownFile("items.ts"), getShowdownChampionsFile("items.ts"), getShowdownFile("text/items.ts"),
    ]);
    if (!baseText || !modText) {
        console.warn("  No Showdown item data; the Pokédex will have no held items.");
        return null;
    }
    return parseShowdownItems(baseText, modText, descText || "");
}

const showdownBlocks = (text) => {
    const out = {};
    for (const m of text.matchAll(/^\t([a-z0-9]+): \{\n([\s\S]*?)^\t\},?$/gm)) out[m[1]] = m[2];
    return out;
};

// -> [{ id, name, desc }] sorted by name
export function parseShowdownItems(baseText, modText, descText) {
    const base = showdownBlocks(baseText);
    const mod = showdownBlocks(modText);
    const desc = showdownBlocks(descText);
    const nonstandard = (body) => body?.match(/^\t\tisNonstandard: (.+?),/m)?.[1];
    const items = [];
    for (const [id, body] of Object.entries(base)) {
        const status = mod[id] && nonstandard(mod[id]) !== undefined ? nonstandard(mod[id]) : nonstandard(body);
        if (status !== undefined && status !== "null") continue;   // "Past", "Unobtainable"... = not in Champions
        if (/^\t\tmegaStone:/m.test(body)) continue;   // Mega Stones aren't offered (each Mega has its own entry)
        const name = body.match(/^\t\tname: "(.+?)",/m)?.[1];
        if (!name) continue;
        const item = { id, name, desc: desc[id]?.match(/^\t\tshortDesc: "(.+?)",/m)?.[1]?.replace(/\\"/g, '"') || "" };
        items.push(item);
    }
    return items.sort((a, b) => a.name.localeCompare(b.name));
}

// Champions shows every move with 8, 12, 16 or 20 PP: main-series PP 5, 10, 15 or 20+.
// Sketch, Struggle and Revival Blessing keep their 1 PP.
const FIXED_PP = new Set(["sketch", "struggle", "revival-blessing"]);
export function championsPP(slug, pp) {
    if (pp == null || FIXED_PP.has(slug)) return pp;
    return ((Math.min(pp, 20) / 5) + 1) * 4;
}

// Champions effect changes the PokéAPI text can't pick up from a new effect chance alone
const CHAMPIONS_EFFECT_TEXT = {
    "freeze-dry": {
        effect: "Super-effective against Water.",
        desc: "The user attacks by rapidly lowering targets’ temperature. This move is super effective on Water-type Pokémon.",
    },
    "make-it-rain": { effect: "Lowers the user’s Special Attack by two stages." },
    "toxic-thread": { effect: "Poisons the target and lowers its Speed by two stages." },
    "dire-claw": { effect: "Has a 30% chance to poison, paralyze, or put the target to sleep." },
};

// learnsets.ts -> { showdownId: ["moveid", ...] }
export function parseShowdownLearnsets(text) {
    const out = {};
    const entry = /^\t([a-z0-9]+): \{\n([\s\S]*?)^\t\},?$/gm;
    let m;
    while ((m = entry.exec(text))) {
        const block = m[2].match(/^\t\tlearnset: \{\n([\s\S]*?)^\t\t\},?$/m);
        if (!block) continue;
        out[m[1]] = [...block[1].matchAll(/^\t\t\t([a-z0-9]+): \[/gm)].map((x) => x[1]);
    }
    return out;
}

// Showdown names a few default forms differently from PokéAPI
const SHOWDOWN_ALIASES = {
    "meowstic-female": "meowsticf",
    "indeedee-female": "indeedeef",
    "basculegion-female": "basculegionf",
    "oinkologne-female": "oinkolognef",
    floette: "floetteeternal",
};

// PokéAPI slug -> Showdown learnset id. Megas use their base form's list, and default-form
// suffixes are dropped one at a time ("lycanroc-midday" -> "lycanroc").
export function showdownIdFor(slug, learnsets) {
    const base = slug.replace(/-mega(-[a-z])?$/, "");
    if (SHOWDOWN_ALIASES[base] && learnsets[SHOWDOWN_ALIASES[base]]) return SHOWDOWN_ALIASES[base];
    const parts = base.split("-");
    for (let n = parts.length; n > 0; n--) {
        const id = parts.slice(0, n).join("");
        if (learnsets[id]) return id;
    }
    return null;
}

// ---------------------------------------------------------------- helpers
const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 };
const genNumber = (name) => ROMAN[String(name || "").replace("generation-", "")] || null;

const en = (list, field = "name") => (list || []).find((x) => x.language?.name === "en")?.[field];
const enLast = (list, field) => {
    const all = (list || []).filter((x) => x.language?.name === "en");
    return all.length ? all[all.length - 1][field] : undefined;
};

// "thunder-stone" -> "Thunder Stone"
const pretty = (slug) =>
    String(slug || "")
        .split("-")
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");

const clean = (text) => String(text || "").replace(/[\n\f\u000c­]+/g, " ").replace(/\s+/g, " ").trim();

// Form names: "charizard-mega-x" with species "charizard" -> "Mega X"
const REGION_WORDS = { alola: "Alolan", galar: "Galarian", hisui: "Hisuian", paldea: "Paldean", gmax: "Gigantamax" };
function formName(slug, speciesSlug) {
    if (slug === speciesSlug) return null;
    const rest = slug.startsWith(speciesSlug + "-") ? slug.slice(speciesSlug.length + 1) : slug;
    return rest
        .split("-")
        .map((w) => REGION_WORDS[w] || w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
}

// Short label for one evolution_details entry
function describeEvolution(d, names) {
    if (!d) return "";
    const nm = (ref, map) => (ref ? map?.get(ref.name) || pretty(ref.name) : "");
    const parts = [];
    const trigger = d.trigger?.name;
    if (trigger === "level-up") parts.push(d.min_level ? `Lv. ${d.min_level}` : "Level up");
    else if (trigger === "use-item") parts.push(`Use ${nm(d.item)}`);
    else if (trigger === "trade") parts.push("Trade");
    else if (trigger === "shed") parts.push("Lv. 20 with an empty party slot");
    else if (trigger) parts.push(pretty(trigger));

    if (trigger !== "use-item" && d.item) parts.push(`with ${nm(d.item)}`);
    if (d.held_item) parts.push(`holding ${nm(d.held_item)}`);
    if (d.known_move) parts.push(`knowing ${nm(d.known_move, names.moves)}`);
    if (d.known_move_type) parts.push(`knowing a ${pretty(d.known_move_type.name)}-type move`);
    if (d.min_happiness) parts.push("with high friendship");
    if (d.min_affection) parts.push("with high affection");
    if (d.min_beauty) parts.push("with high Beauty");
    if (d.time_of_day) parts.push(`at ${d.time_of_day}`);
    if (d.location) parts.push(`at ${nm(d.location)}`);
    if (d.needs_overworld_rain) parts.push("while raining");
    if (d.gender === 1) parts.push("(female)");
    if (d.gender === 2) parts.push("(male)");
    if (d.party_species) parts.push(`with ${nm(d.party_species, names.species)} in party`);
    if (d.party_type) parts.push(`with a ${pretty(d.party_type.name)}-type in party`);
    if (d.trade_species) parts.push(`for ${nm(d.trade_species, names.species)}`);
    if (d.relative_physical_stats === 1) parts.push("(Atk > Def)");
    if (d.relative_physical_stats === -1) parts.push("(Atk < Def)");
    if (d.relative_physical_stats === 0) parts.push("(Atk = Def)");
    if (d.turn_upside_down) parts.push("holding the console upside down");
    return parts.join(" ");
}

// A move's effect in one short line, with its chance filled in ("Has a 30% chance to burn the target.").
// Plain damage moves get "" (shown as a dash). Moves PokéAPI hasn't described yet use the game's own text.
function moveEffect(m) {
    let text = clean(enLast(m.effect_entries, "short_effect") || "")
    if (/no additional effect/i.test(text)) return ""
    if (!text) return clean(enLast(m.flavor_text_entries, "flavor_text") || "")
    const chance = m.effect_chance
    if (chance) {
        if (text.includes("$effect_chance")) text = text.replace(/\$effect_chance/g, chance)
        else text = text.replace(/\ba chance\b/i, `a ${chance}% chance`)
    }
    return text.replace(/\$effect_chance%?/g, "")
}

// Move learn methods packed into bits so each move is one small number
const METHOD_BITS = { "level-up": 1, machine: 2, egg: 4, tutor: 8 };
const OTHER_METHOD = 16;
// Pokémon Champions has its own move lists. They come from Showdown (see getChampionsLearnsets);
// PokéAPI's "champions" version group is only used if Showdown couldn't be loaded.
const CHAMPIONS_GROUP = "champions";
const CHAMPIONS_BIT = 32;

const STAT_ORDER = ["hp", "attack", "defense", "special-attack", "special-defense", "speed"];

// ---------------------------------------------------------------- build
export function buildDataset(raw) {
    // Versions (games), ordered oldest to newest
    const groupByName = new Map(raw.versionGroups.map((g) => [g.name, g]));
    const versionByName = new Map(raw.versions.map((v) => [v.name, v]));
    const groupOrder = (name) => groupByName.get(name)?.order ?? 999;

    const versionList = [];
    const seenVersion = new Set();
    const addVersion = (name, groupName) => {
        if (seenVersion.has(name)) return;
        seenVersion.add(name);
        const v = versionByName.get(name);
        const g = groupByName.get(groupName || v?.version_group?.name);
        versionList.push({
            id: name,
            label: en(v?.names) || pretty(name),
            gen: genNumber(g?.generation?.name),
            group: g?.name || null,
            order: g?.order ?? 999,
        });
    };
    raw.versionGroups.forEach((g) => {
        if (g.versions?.length) g.versions.forEach((v) => addVersion(v.name, g.name));
        else addVersion(g.name, g.name); // DLC groups with no versions of their own
    });
    raw.versions.forEach((v) => addVersion(v.name, v.version_group?.name));
    versionList.sort((a, b) => a.order - b.order); // stable: keeps each group's own game order
    const versionIndex = new Map(versionList.map((v, i) => [v.id, i]));
    const groupVersions = (groupName) => {
        const g = groupByName.get(groupName);
        const names = g?.versions?.length ? g.versions.map((v) => v.name) : [groupName];
        return names.filter((n) => versionIndex.has(n)).map((n) => versionIndex.get(n));
    };

    // Moves, with Pokémon Champions' power, accuracy, type, PP and effect chances
    const champMoves = raw.championsMoves || null;
    let changedMoves = 0;
    const moveList = raw.moves
        .map((m) => {
            const sid = showdownMoveId(m.name);
            const change = champMoves?.[sid] || {};
            if (Object.keys(change).length) changedMoves++;
            const pokeapi = change.chance !== undefined ? { ...m, effect_chance: change.chance } : m;
            const text = champMoves ? CHAMPIONS_EFFECT_TEXT[m.name] || {} : {};
            const pp = change.pp ?? m.pp ?? null;
            return {
                slug: m.name,
                name: en(m.names) || pretty(m.name),
                type: change.type ?? m.type?.name ?? null,
                cat: m.damage_class?.name || null,
                power: change.power ?? m.power ?? null,
                acc: change.acc !== undefined ? change.acc : m.accuracy ?? null,
                pp: champMoves ? championsPP(m.name, pp) : pp,
                effect: text.effect ?? moveEffect(pokeapi),
                desc: text.desc ?? clean(enLast(m.flavor_text_entries, "flavor_text") || ""),   // newest in-game description
                tags: raw.moveTags?.tags[sid] || [],   // contact, punch, slicing... (see MOVE_TAG_FLAGS)
                ...(raw.moveTags?.spread.has(sid) ? { spread: true } : {}),   // hits both foes (or everyone) in Doubles
            };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
    if (champMoves) console.log(`  Champions move changes (Showdown): ${changedMoves} moves, plus Champions PP for all`);
    if (raw.moveTags) {
        const untagged = moveList.filter((m) => !raw.moveTags.tags[showdownMoveId(m.slug)]).map((m) => m.slug);
        if (untagged.length) console.warn(`  ${untagged.length} moves not in Showdown, so no tags: ${untagged.slice(0, 8).join(", ")}${untagged.length > 8 ? " ..." : ""}`);
    }
    const moveIndex = new Map(moveList.map((m, i) => [m.slug, i]));
    const moveNames = new Map(moveList.map((m) => [m.slug, m.name]));

    // Abilities
    const abilityList = raw.abilities
        .map((a) => ({
            slug: a.name,
            name: en(a.names) || pretty(a.name),
            effect: clean(enLast(a.effect_entries, "short_effect") || enLast(a.flavor_text_entries, "flavor_text") || ""),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    const abilityIndex = new Map(abilityList.map((a, i) => [a.slug, i]));

    // Species
    const speciesById = new Map(raw.species.map((s) => [s.id, s]));
    const speciesBySlug = new Map(raw.species.map((s) => [s.name, s]));
    const speciesNames = new Map(raw.species.map((s) => [s.name, en(s.names) || pretty(s.name)]));

    // Evolution chains -> small trees: { s: speciesId, n: name, how: "Lv. 16", to: [...] }
    const chainList = [];
    const chainIndexById = new Map();
    raw.chains.forEach((c) => {
        const toNode = (node) => {
            const details = node.evolution_details || [];
            const hows = [...new Set(details.map((d) => describeEvolution(d, { moves: moveNames, species: speciesNames })).filter(Boolean))];
            return {
                s: idFromUrl(node.species.url),
                n: speciesNames.get(node.species.name) || pretty(node.species.name),
                how: hows.slice(0, 3).join(" / "),
                to: node.evolves_to.map(toNode),
            };
        };
        chainIndexById.set(c.id, chainList.length);
        chainList.push(toNode(c.chain));
    });

    const showdown = raw.championsLearnsets || null;

    // Pokémon
    const SPRITE_PREFIX = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/";
    const shortSprite = (url) => (url ? url.replace(SPRITE_PREFIX, "") : null);

    const entries = raw.pokemon.map((p) => {
        const sp = speciesBySlug.get(p.species.name) || speciesById.get(idFromUrl(p.species.url));
        const statMap = Object.fromEntries(p.stats.map((s) => [s.stat.name, s.base_stat]));

        // Moves: one entry per move -> [moveIndex, methodBits, latestLevelUpLevel]
        const moves = [];
        const games = new Set();
        p.moves.forEach((m) => {
            const idx = moveIndex.get(m.move.name);
            if (idx === undefined) return;
            let bits = 0;
            let level = null;
            let levelOrder = -1;
            m.version_group_details.forEach((d) => {
                const method = d.move_learn_method?.name;
                if (d.version_group?.name === CHAMPIONS_GROUP) {
                    if (!showdown) bits |= CHAMPIONS_BIT;
                } else bits |= METHOD_BITS[method] || OTHER_METHOD;
                groupVersions(d.version_group?.name).forEach((v) => games.add(v));
                if (method === "level-up") {
                    const order = groupOrder(d.version_group?.name);
                    if (order >= levelOrder) {
                        levelOrder = order;
                        level = d.level_learned_at;
                    }
                }
            });
            if (bits) moves.push([idx, bits, level]);
        });
        moves.sort((a, b) => a[0] - b[0]);

        // Games: game index entries + every game it learns moves in + Pokédex entries (main form only)
        (p.game_indices || []).forEach((g) => {
            if (versionIndex.has(g.version.name)) games.add(versionIndex.get(g.version.name));
        });
        if (p.is_default && sp) {
            (sp.flavor_text_entries || []).forEach((f) => {
                if (versionIndex.has(f.version?.name)) games.add(versionIndex.get(f.version.name));
            });
        }

        const tags = [];
        if (sp?.is_legendary) tags.push("legendary");
        if (sp?.is_mythical) tags.push("mythical");
        if (sp?.is_baby) tags.push("baby");

        return {
            id: p.id,
            slug: p.name,
            name: speciesNames.get(p.species.name) || pretty(p.species.name),
            form: formName(p.name, p.species.name),
            dex: sp?.id ?? idFromUrl(p.species.url),
            def: p.is_default ? 1 : 0,
            gen: genNumber(sp?.generation?.name),
            types: p.types.slice().sort((a, b) => a.slot - b.slot).map((t) => t.type.name),
            base: STAT_ORDER.map((k) => statMap[k] ?? 0),
            abilities: p.abilities
                .slice()
                .sort((a, b) => a.slot - b.slot)
                .filter((a) => abilityIndex.has(a.ability.name))
                .map((a) => [abilityIndex.get(a.ability.name), a.is_hidden ? 1 : 0]),
            games: [...games].sort((a, b) => a - b),
            chain: sp?.evolution_chain?.url ? chainIndexById.get(idFromUrl(sp.evolution_chain.url)) ?? null : null,
            tags,
            img: shortSprite(p.sprites?.front_default),
            art: shortSprite(p.sprites?.other?.["official-artwork"]?.front_default),
            moves,
        };
    });

    // Alternate forms with no move or game data of their own borrow their main form's
    const mainBySpecies = new Map(entries.filter((e) => e.def).map((e) => [e.dex, e]));
    entries.forEach((e) => {
        if (e.def) return;
        const main = mainBySpecies.get(e.dex);
        if (!main) return;
        if (!e.moves.length) {
            e.moves = main.moves;
            e.borrowed = 1;
        }
        if (!e.games.length) e.games = main.games;
    });

    // Champions movepools from Showdown. Runs after borrowing, so each form gets its own copy.
    const unknownMoves = new Set();
    let championsCount = 0;
    if (showdown) {
        const moveBySid = new Map(moveList.map((m, i) => [showdownMoveId(m.slug), i]));
        entries.forEach((e) => {
            const id = showdownIdFor(e.slug, showdown);
            if (!id) return;
            const byIdx = new Map(e.moves.map((m) => [m[0], [...m]]));
            showdown[id].forEach((sid) => {
                const idx = moveBySid.get(sid);
                if (idx === undefined) return unknownMoves.add(sid);
                const row = byIdx.get(idx) || [idx, 0, null];
                row[1] |= CHAMPIONS_BIT;
                byIdx.set(idx, row);
            });
            e.moves = [...byIdx.values()].sort((a, b) => a[0] - b[0]);
            championsCount++;
        });
        console.log(`  Champions movepools (Showdown): ${championsCount} Pokémon/forms`);
        if (unknownMoves.size) console.warn(`  Showdown moves not in PokéAPI, skipped: ${[...unknownMoves].join(", ")}`);
    }

    entries.sort((a, b) => a.dex - b.dex || b.def - a.def || a.id - b.id);

    return {
        generatedAt: new Date().toISOString(),
        source: showdown || champMoves ? "https://pokeapi.co + Pokémon Showdown (Pokémon Champions moves)" : "https://pokeapi.co",
        moveRules: champMoves ? "champions" : "main-series",
        versions: versionList.map(({ order, ...v }) => v),
        moves: moveList,
        abilities: abilityList,
        items: raw.championsItems || [],   // held items usable in Pokémon Champions
        chains: chainList,
        pokemon: entries,
    };
}

// ---------------------------------------------------------------- main
async function main() {
    const started = Date.now();
    const raw = await download();
    const data = buildDataset(raw);

    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(OUT_FILE, JSON.stringify(data));
    const kb = Math.round(fs.statSync(OUT_FILE).size / 1024);

    console.log(
        `\nWrote ${path.relative(ROOT, OUT_FILE)} (${kb} KB): ` +
            `${data.pokemon.length} Pokémon/forms, ${data.moves.length} moves, ${data.abilities.length} abilities, ` +
            `${data.chains.length} evolution chains, ${data.versions.length} games.`
    );
    console.log(`${requests} downloads, ${cacheHits} from cache, ${Math.round((Date.now() - started) / 1000)}s.`);
    if (missing.length) {
        console.log(`Skipped ${missing.length} not in the cache (run without --offline to fetch them): ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? " ..." : ""}`);
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().catch((err) => {
        console.error("\nSync failed:", err.message);
        process.exit(1);
    });
}
