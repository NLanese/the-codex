// Stat formulas for the Pokédex: natures, the main-series stat formula, and
// Pokémon Champions' Stat Point (SP) rules.
//
// Champions rules (as of the 2026 release):
//   - Every Pokémon is Level 50 with perfect IVs (31 in every stat)
//   - 66 Stat Points to spend in total, at most 32 in any one stat
//   - 1 SP is worth 8 EVs, which works out to exactly +1 to that stat at Level 50
//     (before the nature's 10% boost or cut is applied)

export const STAT_KEYS = ["hp", "atk", "def", "spa", "spd", "spe"]
export const STAT_LABELS = ["HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed"]
export const STAT_SHORT = ["HP", "Atk", "Def", "SpA", "SpD", "Spe"]

export const CHAMPIONS = {
    level: 50,
    iv: 31,
    totalSP: 66,
    maxPerStat: 32,
    evPerSP: 8,
}

// [name, boosted stat index, lowered stat index]  (index into STAT_KEYS; equal = neutral)
export const NATURES = [
    ["Hardy", 1, 1], ["Lonely", 1, 2], ["Brave", 1, 5], ["Adamant", 1, 3], ["Naughty", 1, 4],
    ["Bold", 2, 1], ["Docile", 2, 2], ["Relaxed", 2, 5], ["Impish", 2, 3], ["Lax", 2, 4],
    ["Timid", 5, 1], ["Hasty", 5, 2], ["Serious", 5, 5], ["Jolly", 5, 3], ["Naive", 5, 4],
    ["Modest", 3, 1], ["Mild", 3, 2], ["Quiet", 3, 5], ["Bashful", 3, 3], ["Rash", 3, 4],
    ["Calm", 4, 1], ["Gentle", 4, 2], ["Sassy", 4, 5], ["Careful", 4, 3], ["Quirky", 4, 4],
].map(([name, up, down]) => ({ name, up: up === down ? null : up, down: up === down ? null : down, same: up === down ? up : null }))

export const NEUTRAL_NATURE = "Hardy"

export function getNature(name) {
    return NATURES.find((n) => n.name === name) || NATURES[0]
}

// "Adamant (+Atk, -SpA)" / "Hardy (+Atk, -Atk)"  (neutral natures raise and lower the same stat)
export function natureLabel(name) {
    const n = getNature(name)
    if (n.up === null) return `${n.name} (+${STAT_SHORT[n.same]}, -${STAT_SHORT[n.same]})`
    return `${n.name} (+${STAT_SHORT[n.up]}, -${STAT_SHORT[n.down]})`
}

// 1.1, 0.9 or 1 for one stat under a nature
export function natureMultiplier(natureName, statIndex) {
    const n = getNature(natureName)
    if (statIndex === n.up) return 1.1
    if (statIndex === n.down) return 0.9
    return 1
}

// The main-series stat formula (Gen 3 onward)
export function calcStat(base, statIndex, { level = 50, iv = 31, ev = 0, nature = NEUTRAL_NATURE } = {}) {
    const core = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100)
    if (statIndex === 0) {
        if (base === 1) return 1 // Shedinja always has 1 HP
        return core + level + 10
    }
    return Math.floor((core + 5) * natureMultiplier(nature, statIndex))
}

// All six stats with a nature, perfect IVs and no training
export function naturedStats(base, nature = NEUTRAL_NATURE, level = 50) {
    return base.map((b, i) => calcStat(b, i, { level, nature }))
}

// Six stats for a Champions build: Level 50, 31 IVs, the given SP spread and nature
export function championsStats(base, sp = [0, 0, 0, 0, 0, 0], nature = NEUTRAL_NATURE) {
    return base.map((b, i) =>
        calcStat(b, i, { level: CHAMPIONS.level, iv: CHAMPIONS.iv, ev: (sp[i] || 0) * CHAMPIONS.evPerSP, nature })
    )
}

// The highest each stat can go in Champions: 32 SP in it and a nature that boosts it
// (each stat is maxed on its own; no single build reaches all six at once)
export function championsMaxStats(base) {
    return base.map((b, i) =>
        calcStat(b, i, {
            level: CHAMPIONS.level,
            iv: CHAMPIONS.iv,
            ev: CHAMPIONS.maxPerStat * CHAMPIONS.evPerSP,
            nature: i === 0 ? NEUTRAL_NATURE : NATURES.find((n) => n.up === i).name,
        })
    )
}

// The lowest each stat can be in Champions: 0 SP and a nature that lowers it
export function championsMinStats(base) {
    return base.map((b, i) =>
        calcStat(b, i, {
            level: CHAMPIONS.level,
            iv: CHAMPIONS.iv,
            ev: 0,
            nature: i === 0 ? NEUTRAL_NATURE : NATURES.find((n) => n.down === i).name,
        })
    )
}

export const spUsed = (sp) => sp.reduce((a, b) => a + (b || 0), 0)
export const spRemaining = (sp) => CHAMPIONS.totalSP - spUsed(sp)

// Sets one stat's SP while keeping the spread legal: never past 32 in one stat,
// never past 66 in total. Returns a new array.
export function setStatPoints(sp, statIndex, value) {
    const others = spUsed(sp) - (sp[statIndex] || 0)
    const allowed = Math.min(CHAMPIONS.maxPerStat, CHAMPIONS.totalSP - others)
    const clamped = Math.max(0, Math.min(allowed, Math.round(Number(value) || 0)))
    const next = sp.slice()
    next[statIndex] = clamped
    return next
}

// Reads what someone typed into a stat's points box. Returns the number if it's a whole
// number that fits (0-32 and within the points left), or null if it doesn't.
export function parseStatPoints(sp, statIndex, typed) {
    const t = String(typed ?? "").trim()
    if (!/^\d+$/.test(t)) return null
    const value = Number(t)
    const others = spUsed(sp) - (sp[statIndex] || 0)
    if (value > CHAMPIONS.maxPerStat || value + others > CHAMPIONS.totalSP) return null
    return value
}

// Typed points -> new spread. Anything invalid sets that stat back to the minimum (0).
export function typeStatPoints(sp, statIndex, typed) {
    const value = parseStatPoints(sp, statIndex, typed)
    const next = sp.slice()
    next[statIndex] = value === null ? 0 : value
    return next
}

export const EMPTY_SPREAD = [0, 0, 0, 0, 0, 0]
