// Battle Data tab: ranked-season usage from Pokémon Zone (built by scripts/pokedex/syncBattleData.mjs)

export const BATTLE_DATA_URL = "/data/pokedex/battleData.json"
export const BATTLE_FORMATS = ["Singles", "Doubles"]

// Pokémon Zone's form words that PokéAPI spells differently ("Ninetales [Alolan Form]" -> ninetales-alola)
const FORM_WORDS = { alolan: "alola", galarian: "galar", hisuian: "hisui", paldean: "paldea", jumbo: "super" }
const words = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map((w) => FORM_WORDS[w] || w)
// "Dragon’s Maw" -> "dragons-maw" (rows only keep Pokémon Zone's slug when it isn't this)
export const slugify = (s) => s.toLowerCase().replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

// The Pokédex entry for a Pokémon Zone name + icon code ("Wash Rotom", "0479_02" -> rotom-wash).
// The icon code starts with the national dex number; among that number's forms, the one whose
// slug words all appear in the name wins ("rotom-wash" ← "wash rotom"), else the default form.
export function matchBattlePokemon(dex, name, sprite) {
    const num = Number(String(sprite || "").split("_")[0])
    const forms = dex.pokemon.filter((p) => p.dex === num && !p.isMega)
    if (!forms.length) return null
    if (forms.length === 1) return forms[0]
    const said = words(name)
    const base = forms.find((p) => p.def) || forms[0]
    const stem = slugify(base.name)
    let best = null
    let bestScore = 0
    for (const p of forms) {
        const extra = p.slug.startsWith(`${stem}-`) ? p.slug.slice(stem.length + 1).split("-") : p.slug === stem ? [] : p.slug.split("-")
        if (!extra.length) continue
        const hits = extra.every((w) => said.some((s) => s === w || s.startsWith(w) || w.startsWith(s)))
        if (hits && extra.length > bestScore) {
            best = p
            bestScore = extra.length
        }
    }
    return best || base
}

// Every entry of one format with its Pokédex match: [{ ...entry, p, mates: [{ name, p }] }]
export function prepareBattleFormat(dex, format) {
    if (!format) return null
    const cache = new Map()
    const find = (name, sprite) => {
        const key = `${name}|${sprite}`
        if (!cache.has(key)) cache.set(key, matchBattlePokemon(dex, name, sprite))
        return cache.get(key)
    }
    return {
        ...format,
        pokemon: format.pokemon.map((e) => ({
            ...e,
            p: find(e.name, e.sprite),
            mates: e.teammates.map(([name, sprite]) => ({ name, p: find(name, sprite) })),
        })),
    }
}
