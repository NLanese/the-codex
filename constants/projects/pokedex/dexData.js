// Loads the synced Pokédex file and does all the filtering and sorting.
// Everything here is plain JS (no React) so it can be tested on its own.

import { naturedStats, championsMaxStats, NEUTRAL_NATURE } from "./statMath"
import { CHAMPIONS_ROSTER, CHAMPIONS_SLUGS, CHAMPIONS_EXCLUDED } from "./championsRoster"

export const DATA_URL = "/data/pokedex/pokedex.json"
export const SPRITE_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/"

export const TYPES = [
    "normal", "fire", "water", "electric", "grass", "ice", "fighting", "poison", "ground",
    "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy",
]

export const TYPE_COLORS = {
    normal: "#9fa19f", fire: "#e62829", water: "#2980ef", electric: "#d8b400", grass: "#3fa129",
    ice: "#3dcef3", fighting: "#ff8000", poison: "#9141cb", ground: "#915121", flying: "#81b9ef",
    psychic: "#ef4179", bug: "#91a119", rock: "#afa981", ghost: "#704170", dragon: "#5060e1",
    dark: "#624d4e", steel: "#60a1b8", fairy: "#ef70ef", stellar: "#40b5a5", unknown: "#68a090",
    shadow: "#4b3a5c",
}

// Move learn methods are stored as bits (see scripts/pokedex/syncPokedex.mjs)
export const METHODS = [
    { id: "level-up", bit: 1, label: "Level up" },
    { id: "machine", bit: 2, label: "TM / TR / HM" },
    { id: "egg", bit: 4, label: "Egg move" },
    { id: "tutor", bit: 8, label: "Move tutor" },
    { id: "other", bit: 16, label: "Other" },
    { id: "champions", bit: 32, label: "In Pokémon Champions" },
]
export const CHAMPIONS_MOVE_BIT = 32
export const methodLabels = (bits) => METHODS.filter((m) => bits & m.bit).map((m) => m.label)

export const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "")

// Lowercase without accents, so "flabe" finds Flabébé
export const plainText = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")

export function displayName(p) {
    return p.form ? `${p.name} (${p.form})` : p.name
}

export function spriteUrl(p, big = false) {
    const path = big ? p.art || p.img : p.img || p.art
    if (path) return SPRITE_BASE + path
    return `${SPRITE_BASE}${p.id}.png`
}

export const dexLabel = (n) => `#${String(n).padStart(4, "0")}`

////////////////////
// Preparing data //
////////////////////

// Walks an evolution tree and returns { node, parent, depth } for one species
function findInChain(node, speciesId, parent = null, depth = 0) {
    if (node.s === speciesId) return { node, parent, depth }
    for (const child of node.to) {
        const hit = findInChain(child, speciesId, node, depth + 1)
        if (hit) return hit
    }
    return null
}

function chainNames(node, out = []) {
    out.push(node.n)
    node.to.forEach((c) => chainNames(c, out))
    return out
}

// Makes the "Champions" game match the hand-kept roster (adds the game if PokéAPI doesn't have it).
// In the game: everything on the roster, plus any form PokéAPI lists for Champions whose species
// is on the roster (unless it's excluded).
function applyChampionsRoster(versions, pokemon) {
    let idx = versions.findIndex((v) => v.id === "champions")
    if (idx === -1) {
        idx = versions.length
        versions.push({ id: "champions", label: "Champions", gen: 9, group: "champions", index: idx })
    }
    versions[idx] = { ...versions[idx], label: "Champions", roster: CHAMPIONS_ROSTER.regulation }
    const rosterDex = new Set(pokemon.filter((p) => CHAMPIONS_SLUGS.has(p.slug)).map((p) => p.dex))
    const updated = pokemon.map((p) => {
        const listedByApi = p.games.includes(idx) && rosterDex.has(p.dex) && !CHAMPIONS_EXCLUDED.has(p.slug)
        const inRoster = CHAMPIONS_SLUGS.has(p.slug) || listedByApi
        const games = p.games.filter((g) => g !== idx)
        if (inRoster) games.push(idx)
        games.sort((a, b) => a - b)
        return { ...p, games, inChampions: inRoster }
    })
    return { pokemon: updated, championsIndex: idx }
}

// Forms the Pokédex ignores: Gigantamax ("charizard-gmax") and Terastal ("terapagos-terastal", "-stellar")
const IGNORED_FORM = /-(gmax|terastal|stellar)$/

// Adds the fields the page filters and sorts on (totals, evolution stage, lookup sets)
export function prepareDex(raw) {
    const versions = raw.versions.map((v, i) => ({ ...v, index: i }))
    // Gigantamax and Terastal forms are left out of the Pokédex entirely
    const kept = raw.pokemon.filter((p) => !IGNORED_FORM.test(p.slug))
    const { pokemon: rosterPokemon, championsIndex } = applyChampionsRoster(versions, kept)
    const pokemon = rosterPokemon.map((p) => {
        const chain = p.chain !== null && p.chain !== undefined ? raw.chains[p.chain] : null
        const hit = chain ? findInChain(chain, p.dex) : null
        const evo = {
            stage: hit ? hit.depth + 1 : 1,
            from: hit?.parent ? { name: hit.parent.n, dex: hit.parent.s } : null,
            fromHow: hit?.parent ? hit.node.how : "",
            to: hit ? hit.node.to.map((c) => ({ name: c.n, dex: c.s, how: c.how })) : [],
            line: chain ? chainNames(chain) : [p.name],
        }
        evo.hasPre = !!evo.from
        evo.hasEvo = evo.to.length > 0
        evo.final = !evo.hasEvo
        evo.single = !evo.hasPre && !evo.hasEvo

        const moveSet = new Set(p.moves.map((m) => m[0]))
        const moveBits = new Map(p.moves.map((m) => [m[0], m[1]]))
        return {
            ...p,
            key: p.slug,
            isMega: /-mega(-|$)/.test(p.slug),
            label: displayName(p),
            total: p.base.reduce((a, b) => a + b, 0),
            evo,
            moveSet,
            moveBits,
            abilitySet: new Set(p.abilities.map((a) => a[0])),
            gameSet: new Set(p.games),
            gameGens: new Set(p.games.map((g) => versions[g]?.gen).filter(Boolean)),
        }
    })

    // Can Mega Evolve: a Mega exists for this exact form ("charizard" -> "charizard-mega-x",
    // "tatsugiri-droopy" -> "tatsugiri-droopy-mega"). Megas themselves count too.
    const megaSlugs = pokemon.filter((p) => p.isMega).map((p) => p.slug)
    pokemon.forEach((p) => {
        p.canMega = p.isMega || megaSlugs.some((m) => m.startsWith(`${p.slug}-mega`))
    })

    const bySlug = new Map(pokemon.map((p) => [p.slug, p]))
    const mainByDex = new Map()
    pokemon.forEach((p) => {
        if (p.def && !mainByDex.has(p.dex)) mainByDex.set(p.dex, p)
    })
    const maxGen = Math.max(1, ...pokemon.map((p) => p.gen || 1), ...versions.map((v) => v.gen || 1))

    // Held items (Pokémon Champions-legal, no Mega Stones)
    const items = raw.items || []
    const itemById = new Map(items.map((i) => [i.id, i]))

    return {
        ...raw,
        versions,
        pokemon,
        bySlug,
        mainByDex,
        items,
        itemById,
        championsIndex,
        // false until the data is synced with Champions move lists (scripts/pokedex/syncPokedex.mjs)
        hasChampionsMoves: pokemon.some((p) => p.moves.some((m) => m[1] & 32)),
        maxGen,
        maxDex: Math.max(1, ...pokemon.map((p) => p.dex)),
    }
}

///////////////////////////
// Stats in each display //
///////////////////////////

// How the list shows stats. Natured stats only appear in a Pokémon's details.
export const STAT_MODES = [
    { id: "base", label: "Base stats" },
    { id: "champions", label: "Champions max" },
]

// display = { mode } for the list; { mode: "natured", nature, level } is used in the details
export function statsFor(p, display) {
    if (!display || display.mode === "base") return p.base
    if (display.mode === "natured") return naturedStats(p.base, display.nature || NEUTRAL_NATURE, display.level || 50)
    if (display.mode === "champions") return championsMaxStats(p.base)
    return p.base
}

export const sum = (arr) => arr.reduce((a, b) => a + b, 0)

///////////////
// Filtering //
///////////////

export const DEFAULT_FILTERS = {
    text: "",
    dexMin: "",
    dexMax: "",
    types: [],
    typeMode: "any",        // any | all | only (exactly these types)
    gens: [],               // generation the species was introduced in
    games: [],              // version indexes
    gameMode: "any",        // any | all
    evo: "any",             // any | hasPre | hasEvo | final | notFinal | single | stage1 | stage2 | stage3 | canMega
    line: "",               // evolution line contains this name
    abilities: [],          // ability indexes (has any of them)
    hiddenOnly: false,      // ...as its hidden ability
    moves: [],              // move indexes (must learn all of them)
    moveMethod: "any",      // any | level-up | machine | egg | tutor
    statMin: [null, null, null, null, null, null],
    statMax: [null, null, null, null, null, null],
    totalMin: null,
    totalMax: null,
    forms: "all",           // main | all | alt   (Megas are controlled separately by `megas`)
    megas: false,           // show Mega Evolutions (toolbar toggle)
    onlyMegas: false,       // ...and nothing else (toolbar toggle, only offered while megas is on)
    championsOnly: false,   // only Pokémon on the Champions roster (toolbar toggle)
    special: "all",         // all | hide | only   (legendaries and mythicals)
    minGames: null,
    minMoves: null,
}

const num = (v) => (v === "" || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v))

// Filters set in the Filters modal (the toolbar toggles and search aren't counted)
export function countActiveFilters(f) {
    let n = 0
    if (f.text.trim()) n++
    if (num(f.dexMin) !== null || num(f.dexMax) !== null) n++
    if (f.types.length) n++
    if (f.gens.length) n++
    if (f.games.length) n++
    if (f.evo !== "any") n++
    if (f.line.trim()) n++
    if (f.abilities.length) n++
    if (f.moves.length) n++
    if (f.statMin.some((v) => num(v) !== null) || f.statMax.some((v) => num(v) !== null)) n++
    if (num(f.totalMin) !== null || num(f.totalMax) !== null) n++
    if (f.forms !== DEFAULT_FILTERS.forms) n++
    if (f.special !== "all") n++
    if (num(f.minGames) !== null || num(f.minMoves) !== null) n++
    return n
}

export function filterPokemon(list, f, display) {
    const text = plainText(f.text.trim())
    const textNum = /^#?\d+$/.test(text) ? Number(text.replace("#", "")) : null
    const dexMin = num(f.dexMin)
    const dexMax = num(f.dexMax)
    const line = f.line.trim().toLowerCase()
    const methodBit = { "level-up": 1, machine: 2, egg: 4, tutor: 8 }[f.moveMethod] || 0
    const statMin = f.statMin.map(num)
    const statMax = f.statMax.map(num)
    const totalMin = num(f.totalMin)
    const totalMax = num(f.totalMax)
    const usesStats = statMin.some((v) => v !== null) || statMax.some((v) => v !== null) || totalMin !== null || totalMax !== null
    const minGames = num(f.minGames)
    const minMoves = num(f.minMoves)

    return list.filter((p) => {
        // Forms (Megas only show when that toggle is on, whatever the forms setting)
        if (p.isMega) {
            if (!f.megas) return false
        } else if (f.megas && f.onlyMegas) {
            return false
        } else {
            if (f.forms === "main" && !p.def) return false
            if (f.forms === "alt" && p.def) return false
        }

        // Champions roster
        if (f.championsOnly && !p.inChampions) return false

        // Name / number
        if (text) {
            if (textNum !== null) {
                if (p.dex !== textNum) return false
            } else if (!plainText(p.label).startsWith(text)) {   // names that start with it: "rai" finds Raichu, not Darkrai
                return false
            }
        }
        if (dexMin !== null && p.dex < dexMin) return false
        if (dexMax !== null && p.dex > dexMax) return false

        // Types
        if (f.types.length) {
            if (f.typeMode === "all" && !f.types.every((t) => p.types.includes(t))) return false
            if (f.typeMode === "any" && !f.types.some((t) => p.types.includes(t))) return false
            if (f.typeMode === "only") {
                if (p.types.length !== f.types.length || !f.types.every((t) => p.types.includes(t))) return false
            }
        }

        // Generation introduced
        if (f.gens.length && !f.gens.includes(p.gen)) return false

        // Games
        if (f.games.length) {
            if (f.gameMode === "all" && !f.games.every((g) => p.gameSet.has(g))) return false
            if (f.gameMode !== "all" && !f.games.some((g) => p.gameSet.has(g))) return false
        }
        if (minGames !== null && p.games.length < minGames) return false

        // Evolution
        const e = p.evo
        switch (f.evo) {
            case "hasPre": if (!e.hasPre) return false; break
            case "hasEvo": if (!e.hasEvo) return false; break
            case "final": if (!e.final || e.single) return false; break
            case "notFinal": if (e.final) return false; break
            case "single": if (!e.single) return false; break
            case "stage1": if (e.stage !== 1 || e.single) return false; break
            case "stage2": if (e.stage !== 2) return false; break
            case "stage3": if (e.stage !== 3) return false; break
            case "canMega": if (!p.canMega) return false; break
            default: break
        }
        if (line && !e.line.some((n) => n.toLowerCase().includes(line))) return false

        // Abilities (any of the picked ones)
        if (f.abilities.length) {
            const ok = f.abilities.some((a) =>
                p.abilities.some(([idx, hidden]) => idx === a && (!f.hiddenOnly || hidden))
            )
            if (!ok) return false
        }

        // Moves (must learn every picked move, optionally by a specific method)
        if (f.moves.length) {
            for (const m of f.moves) {
                if (!p.moveSet.has(m)) return false
                if (methodBit && !(p.moveBits.get(m) & methodBit)) return false
            }
        }
        if (minMoves !== null && p.moves.length < minMoves) return false

        // Legendary / mythical
        const special = p.tags.includes("legendary") || p.tags.includes("mythical")
        if (f.special === "hide" && special) return false
        if (f.special === "only" && !special) return false

        // Stats (in whatever form the table is showing: base, natured or Champions max)
        if (usesStats) {
            const s = statsFor(p, display)
            for (let i = 0; i < 6; i++) {
                if (statMin[i] !== null && s[i] < statMin[i]) return false
                if (statMax[i] !== null && s[i] > statMax[i]) return false
            }
            const t = sum(s)
            if (totalMin !== null && t < totalMin) return false
            if (totalMax !== null && t > totalMax) return false
        }
        return true
    })
}

/////////////
// Sorting //
/////////////

export const SORT_KEYS = [
    { id: "dex", label: "Dex number" },
    { id: "name", label: "Name" },
    { id: "type", label: "Type" },
    { id: "s0", label: "HP" },
    { id: "s1", label: "Attack" },
    { id: "s2", label: "Defense" },
    { id: "s3", label: "Sp. Atk" },
    { id: "s4", label: "Sp. Def" },
    { id: "s5", label: "Speed" },
    { id: "total", label: "Stat total" },
    { id: "abilities", label: "Ability count" },
    { id: "stage", label: "Evolution stage" },
    { id: "evos", label: "Evolution line size" },
    { id: "games", label: "Games present in" },
    { id: "moves", label: "Moves learned" },
    { id: "gen", label: "Generation" },
]

// sort = { key, dir: "asc" | "desc" }
export function sortPokemon(list, sort, display, abilities) {
    const dir = sort.dir === "desc" ? -1 : 1
    const needStats = /^s\d$/.test(sort.key) || sort.key === "total"
    const cache = new Map()
    const stats = (p) => {
        if (!cache.has(p)) cache.set(p, statsFor(p, display))
        return cache.get(p)
    }
    const value = (p) => {
        if (needStats) return sort.key === "total" ? sum(stats(p)) : stats(p)[Number(sort.key[1])]
        switch (sort.key) {
            case "name": return p.label.toLowerCase()
            case "type": return p.types.join("/")
            case "abilities": return p.abilities.length
            case "stage": return p.evo.stage
            case "evos": return p.evo.line.length
            case "games": return p.games.length
            case "moves": return p.moves.length
            case "gen": return p.gen || 0
            case "ability": return abilities?.[p.abilities[0]?.[0]]?.name || ""
            default: return p.dex
        }
    }
    return list.slice().sort((a, b) => {
        const va = value(a)
        const vb = value(b)
        let c = typeof va === "string" ? va.localeCompare(vb) : va - vb
        if (c === 0) c = (a.dex - b.dex) * (sort.key === "dex" ? dir : 1) || b.def - a.def || a.id - b.id
        else c *= dir
        return c
    })
}

///////////////////////
// Comparing helpers //
///////////////////////

// Items every compared Pokémon has, and the ones only one of them has
export function splitShared(sets) {
    if (!sets.length) return { shared: [], only: [] }
    const shared = [...sets[0]].filter((x) => sets.every((s) => s.has(x)))
    const only = sets.map((s, i) => [...s].filter((x) => sets.every((o, j) => j === i || !o.has(x))))
    return { shared, only }
}

//////////////////////////////
// Ability and held item    //
//////////////////////////////

// The ability a build uses: the saved one if this Pokémon can have it, otherwise its first ability.
// Builds store the ability's slug (indexes change between syncs). Returns an index into dex.abilities.
export function chosenAbility(p, dex, build) {
    const saved = build?.ability
    const match = saved && p.abilities.find(([a]) => dex.abilities[a]?.slug === saved)
    return (match || p.abilities[0])?.[0] ?? null
}

// The item a build holds, or null. Megas can't hold items in Champions.
export const chosenItem = (p, dex, build) => (!p.isMega && build?.item && dex.itemById.get(build.item)) || null

//////////////////////////////
// Move tags                //
//////////////////////////////

// Showdown's move flags, in the order they're shown, with what each one interacts with
export const MOVE_TAGS = {
    contact: { label: "Contact", note: "Makes contact: boosted by Tough Claws; triggers Rough Skin, Iron Barbs, Static and Rocky Helmet" },
    punch: { label: "Punching", note: "Boosted by Iron Fist" },
    bite: { label: "Biting", note: "Boosted by Strong Jaw" },
    slicing: { label: "Slicing", note: "Boosted by Sharpness" },
    sound: { label: "Sound", note: "Boosted by Punk Rock; blocked by Soundproof" },
    pulse: { label: "Pulse", note: "Boosted by Mega Launcher" },
    bullet: { label: "Ballistic", note: "Blocked by Bulletproof" },
    wind: { label: "Wind", note: "Triggers Wind Rider and Wind Power" },
    dance: { label: "Dance", note: "Copied by Dancer" },
    powder: { label: "Powder", note: "Grass types and Overcoat are immune" },
    heal: { label: "Healing", note: "Gets priority from Triage" },
    charge: { label: "Two-turn", note: "Charges up on the first turn and attacks on the second" },
    recharge: { label: "Recharge", note: "The user can't act on the next turn" },
    bypasssub: { label: "Ignores Substitute", note: "Hits through Substitute" },
    reflectable: { label: "Reflectable", note: "Bounced back by Magic Bounce" },
    defrost: { label: "Thaws user", note: "Thaws the user out if it's frozen" },
}
export const moveTagList = (m) => Object.keys(MOVE_TAGS).filter((t) => m.tags?.includes(t))

//////////////////////////////
// Forms                    //
//////////////////////////////

// Every form of a Pokémon's species (base, Megas, regional and alternate forms), default form first
export function formsOf(dex, p) {
    return dex.pokemon
        .filter((x) => x.dex === p.dex)
        .sort((a, b) => (b.def || 0) - (a.def || 0) || a.id - b.id)
}
