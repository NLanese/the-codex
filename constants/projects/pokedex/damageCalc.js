// Damage calculation, following Pokémon Showdown's (Gen 9) formula at level 50.
//
// Covers: the base formula, the random roll (85-100%), STAB, type effectiveness, and the
// abilities and held items below that change damage. Not yet: critical hits, weather,
// terrain, screens, stat boosts, burns, or Doubles spread damage.

import { defensiveMatchups } from "./typeChart"

export const LEVEL = 50

const tr = (n) => Math.trunc(n)
const id = (slug) => String(slug || "").replace(/-/g, "")   // "tough-claws" -> "toughclaws"

// Showdown's modifiers are in 4096ths: 1.5× = 6144, 1.3× = 5325 (Tough Claws) or 5324 (Life Orb)

// value × modifier (in 4096ths), rounded half down
function applyMod(value, mod4096) {
    return tr((tr(value * mod4096) + 2048 - 1) / 4096)
}
export const modify = (value, multiplier) => applyMod(value, tr(multiplier * 4096))

// Several modifiers on the same step stack the way Showdown chains them
function chain(mods) {
    let m = 4096
    for (const x of mods) m = (m * x + 2048) >> 12
    return m
}

////////////////////////////
// Abilities              //
////////////////////////////

// Normal moves that become another type, with 1.2× power
const TYPE_CHANGERS = { aerilate: "flying", pixilate: "fairy", refrigerate: "ice", galvanize: "electric", dragonize: "dragon" }

// Defender abilities that make it immune to a move
const IMMUNITIES = {
    levitate: (m) => m.type === "ground",
    flashfire: (m) => m.type === "fire",
    wellbakedbody: (m) => m.type === "fire",
    waterabsorb: (m) => m.type === "water",
    stormdrain: (m) => m.type === "water",
    dryskin: (m) => m.type === "water",
    voltabsorb: (m) => m.type === "electric",
    lightningrod: (m) => m.type === "electric",
    motordrive: (m) => m.type === "electric",
    sapsipper: (m) => m.type === "grass",
    eartheater: (m) => m.type === "ground",
    bulletproof: (m) => m.tags.includes("bullet"),
    soundproof: (m) => m.tags.includes("sound"),
}

// Attacker ability: move power
function abilityPower(ability, m, power) {
    switch (ability) {
        case "sharpness": return m.tags.includes("slicing") ? 6144 : null
        case "toughclaws": return m.tags.includes("contact") ? 5325 : null
        case "ironfist": return m.tags.includes("punch") ? 4915 : null
        case "strongjaw": return m.tags.includes("bite") ? 6144 : null
        case "megalauncher": return m.tags.includes("pulse") ? 6144 : null
        case "punkrock": return m.tags.includes("sound") ? 5325 : null
        case "technician": return power <= 60 ? 6144 : null
        default: return null
    }
}

// Attacker ability: its Attack / Sp. Atk
function abilityAttack(ability, m, physical) {
    switch (ability) {
        case "hugepower": case "purepower": return physical ? 8192 : null
        case "gorillatactics": return physical ? 6144 : null
        case "waterbubble": return m.type === "water" ? 8192 : null
        case "steelworker": return m.type === "steel" ? 6144 : null
        case "dragonsmaw": return m.type === "dragon" ? 6144 : null
        case "rockypayload": return m.type === "rock" ? 6144 : null
        case "transistor": return m.type === "electric" ? 5325 : null
        case "firemane": return m.type === "fire" ? 6144 : null
        default: return null
    }
}

// Defender ability: lowers the attacker's Attack / Sp. Atk
function abilityAttackTaken(ability, m) {
    switch (ability) {
        case "thickfat": return m.type === "fire" || m.type === "ice" ? 2048 : null
        case "heatproof": case "waterbubble": return m.type === "fire" ? 2048 : null
        case "purifyingsalt": return m.type === "ghost" ? 2048 : null
        default: return null
    }
}

// Defender ability: its Defense / Sp. Def
function abilityDefense(ability, physical) {
    return ability === "furcoat" && physical ? 8192 : null
}

// Attacker ability: final damage
function abilityDamage(ability, eff) {
    return ability === "tintedlens" && eff < 1 ? 8192 : null
}

// Defender ability: final damage (Multiscale and Shadow Shield assume full HP)
function abilityDamageTaken(ability, m, eff, physical) {
    switch (ability) {
        case "multiscale": case "shadowshield": return 2048
        case "filter": case "solidrock": case "prismarmor": return eff > 1 ? 3072 : null
        case "icescales": return physical ? null : 2048
        case "fluffy": return m.type === "fire" ? 8192 : m.tags.includes("contact") ? 2048 : null
        case "punkrock": return m.tags.includes("sound") ? 2048 : null
        case "auraguard": return m.tags.includes("contact") ? 2048 : null
        default: return null
    }
}

////////////////////////////
// Items                  //
////////////////////////////

// Type-boosting items: 1.2× power for moves of their type
const TYPE_ITEMS = {
    charcoal: "fire", mysticwater: "water", miracleseed: "grass", magnet: "electric", nevermeltice: "ice",
    blackbelt: "fighting", poisonbarb: "poison", softsand: "ground", sharpbeak: "flying", twistedspoon: "psychic",
    silverpowder: "bug", hardstone: "rock", spelltag: "ghost", dragonfang: "dragon", blackglasses: "dark",
    metalcoat: "steel", silkscarf: "normal", fairyfeather: "fairy",
}

// Berries that halve a super effective hit of their type (Chilan: any Normal hit)
const RESIST_BERRIES = {
    occaberry: "fire", passhoberry: "water", wacanberry: "electric", rindoberry: "grass", yacheberry: "ice",
    chopleberry: "fighting", kebiaberry: "poison", shucaberry: "ground", cobaberry: "flying", payapaberry: "psychic",
    tangaberry: "bug", chartiberry: "rock", kasibberry: "ghost", habanberry: "dragon", colburberry: "dark",
    babiriberry: "steel", roseliberry: "fairy", chilanberry: "normal",
}

function itemPower(item, m, physical) {
    if (TYPE_ITEMS[item] === m.type) return 4915
    if (item === "muscleband" && physical) return 4505
    if (item === "wiseglasses" && !physical) return 4505
    if (item === "normalgem" && m.type === "normal") return 5325
    return null
}

function itemAttack(item, physical, attacker) {
    if (item === "choiceband" && physical) return 6144
    if (item === "choicespecs" && !physical) return 6144
    if (item === "lightball" && /^pikachu/.test(attacker.slug || "")) return 8192
    return null
}

function itemDefense(item, physical) {
    return item === "assaultvest" && !physical ? 6144 : null
}

function itemDamage(item, eff) {
    if (item === "lifeorb") return 5324
    if (item === "expertbelt" && eff > 1) return 4915
    return null
}

function itemDamageTaken(item, m, eff) {
    const berry = RESIST_BERRIES[item]
    if (berry && berry === m.type && (eff > 1 || berry === "normal")) return 2048
    return null
}

////////////////////////////
// The calculation        //
////////////////////////////

// Every possible damage roll, lowest to highest (16 rolls: 85% to 100%)
//   attacker / defender: { types: [...], stats: [hp, atk, def, spa, spd, spe], ability?: slug, item?: id, slug? }
//   move: { type, cat: "physical" | "special", power, tags?: [...] }   level: 50 in Champions
export function damageRolls(attacker, defender, move, level = LEVEL) {
    if (!move || move.cat === "status" || !move.power) return null
    const physical = move.cat === "physical"
    const atkAbility = id(attacker.ability)
    const defAbility = id(defender.ability)
    const atkItem = id(attacker.item)
    const defItem = id(defender.item)

    // Type-changing abilities turn Normal moves into their type first
    const changedType = move.type === "normal" ? TYPE_CHANGERS[atkAbility] : null
    const m = { ...move, type: changedType || move.type, tags: move.tags || [] }

    let effectiveness = defensiveMatchups(defender.types)[m.type] ?? 1
    const immuneBy = IMMUNITIES[defAbility]?.(m) || (defAbility === "wonderguard" && effectiveness <= 1)
    if (immuneBy) effectiveness = 0
    if (effectiveness === 0) return { rolls: Array(16).fill(0), effectiveness, immuneByAbility: !!immuneBy, type: m.type }

    const keep = (list) => list.filter((x) => x != null)

    // 1. Move power
    const powerMods = keep([changedType ? 4915 : null, abilityPower(atkAbility, m, move.power), itemPower(atkItem, m, physical)])
    const power = Math.max(1, applyMod(move.power, chain(powerMods)))

    // 2. Attacking and defending stats
    const atkMods = keep([abilityAttack(atkAbility, m, physical), itemAttack(atkItem, physical, attacker), abilityAttackTaken(defAbility, m)])
    const defMods = keep([abilityDefense(defAbility, physical), itemDefense(defItem, physical)])
    const atk = applyMod(attacker.stats[physical ? 1 : 3], chain(atkMods))
    const def = applyMod(defender.stats[physical ? 2 : 4], chain(defMods))

    // 3. Base damage, then each roll
    const base = tr(tr(tr((2 * level) / 5 + 2) * power * atk / def) / 50) + 2
    const stab = attacker.types.includes(m.type)
    const stabMod = stab ? (atkAbility === "adaptability" ? 8192 : 6144) : null
    const finalMods = keep([
        abilityDamage(atkAbility, effectiveness), itemDamage(atkItem, effectiveness),
        abilityDamageTaken(defAbility, m, effectiveness, physical), itemDamageTaken(defItem, m, effectiveness),
    ])
    const finalMod = chain(finalMods)

    const rolls = []
    for (let r = 85; r <= 100; r++) {
        let d = tr((base * r) / 100)
        if (stabMod) d = applyMod(d, stabMod)
        // Type effectiveness: doubled or halved step by step, as in the games
        for (let e = effectiveness; e > 1; e /= 2) d *= 2
        for (let e = effectiveness; e < 1; e *= 2) d = tr(d / 2)
        if (finalMods.length) d = applyMod(d, finalMod)
        rolls.push(Math.max(1, d))
    }
    return { rolls, effectiveness, stab, type: m.type }
}

// Summary for display: damage range and % of the defender's HP
export function damageSummary(attacker, defender, move) {
    const result = damageRolls(attacker, defender, move)
    if (!result) return null
    const hp = defender.stats[0]
    const min = result.rolls[0]
    const max = result.rolls[result.rolls.length - 1]
    const pct = (d) => Math.round((d / hp) * 1000) / 10
    return { ...result, hp, min, max, minPct: pct(min), maxPct: pct(max) }
}
