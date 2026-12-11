// Damage calculation, following Pokémon Showdown's (Gen 9) formula at level 50.
//
// Covers: the base formula, the random roll (85-100%), STAB, type effectiveness, and the
// abilities and held items below that change damage, Doubles spread damage, weather and stat
// stages (with Unaware), terrain, screens, Friend Guard, Helping Hand, Dig/Dive/Fly targets, burn, paralysis, poison, Speed
// (Electro Ball, Gyro Ball), move order, Gravity, Wonder Room, critical hits, and Psychic Terrain blocking priority.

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
// Moves these abilities leave alone (they set their own type)
const KEEPS_TYPE = new Set(["judgment", "multi-attack", "natural-gift", "revelation-dance", "techno-blast", "terrain-pulse", "weather-ball"])

// The move's type after the attacker's ability -> { type, boosted } (boosted = the 1.2× power bonus)
function abilityMoveType(ability, move) {
    const keeps = KEEPS_TYPE.has(move.slug)
    if (ability === "normalize" && !keeps && move.slug !== "hidden-power" && move.slug !== "struggle") return { type: "normal", boosted: true }
    if (TYPE_CHANGERS[ability] && move.type === "normal" && !keeps) return { type: TYPE_CHANGERS[ability], boosted: true }
    if (ability === "liquidvoice" && (move.tags || []).includes("sound")) return { type: "water", boosted: false }
    return { type: move.type, boosted: false }
}

// A move's type once the user's ability is applied: moveTypeWith("liquid-voice", hyperVoice) -> "water"
export const moveTypeWith = (abilitySlug, move) => abilityMoveType(id(abilitySlug), move).type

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

// Abilities that change how much a whole type hurts (beyond outright immunities), as a multiplier
const TYPE_DAMAGE = {
    thickfat: { fire: 0.5, ice: 0.5 },
    heatproof: { fire: 0.5 },
    waterbubble: { fire: 0.5 },
    purifyingsalt: { ghost: 0.5 },
    dryskin: { fire: 1.25 },
    fluffy: { fire: 2 },
}

// Type matchups for a Pokémon once its ability is counted: Levitate makes Ground 0,
// Thick Fat halves Fire and Ice, Wonder Guard leaves only super effective hits, etc.
// defensiveMatchupsWith(["fire", "psychic"], "levitate").ground -> 0
export function defensiveMatchupsWith(types, abilitySlug) {
    const ability = id(abilitySlug || "")
    const chart = defensiveMatchups(types)
    for (const type of Object.keys(chart)) {
        const move = { type, tags: [] }
        if (IMMUNITIES[ability]?.(move) || (ability === "wonderguard" && chart[type] <= 1)) chart[type] = 0
        else chart[type] *= TYPE_DAMAGE[ability]?.[type] ?? 1
    }
    return chart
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

export const isResistBerry = (item) => !!RESIST_BERRIES[id(item)]

function itemDamageTaken(item, m, eff) {
    const berry = RESIST_BERRIES[item]
    if (berry && berry === m.type && (eff > 1 || berry === "normal")) return 2048
    return null
}

////////////////////////////
// Weather                //
////////////////////////////

export const WEATHERS = { sun: "Sun", rain: "Rain", sand: "Sandstorm", snow: "Snow" }
const WEATHER_BALL = { sun: "fire", rain: "water", sand: "rock", snow: "ice" }

// Sun and rain: 1.5× or 0.5× damage for Fire and Water moves (Hydro Steam is boosted in sun too)
function weatherDamage(weather, m) {
    if (weather === "sun") return m.slug === "hydro-steam" || m.type === "fire" ? 6144 : m.type === "water" ? 2048 : null
    if (weather === "rain") return m.type === "water" ? 6144 : m.type === "fire" ? 2048 : null
    return null
}

////////////////////////////
// Stat stages            //
////////////////////////////

// A stat at a stage from -6 to +6: +1 = 1.5×, +2 = 2×, ... -1 = 2/3, -2 = 1/2, ...
export function stageStat(stat, stage = 0) {
    const n = Math.max(-6, Math.min(6, stage || 0))
    return n >= 0 ? tr((stat * (2 + n)) / 2) : tr((stat * 2) / (2 - n))
}

////////////////////////////
// Counted moves          //
////////////////////////////

// Moves whose power depends on a count the player enters in the Testing Space
//   beat-up: one hit per healthy party member, each 5 + (that ally's base Attack ÷ 10) power.
//            The Pokédex doesn't know the teammates, so every hit uses the user's own base Attack.
//   last-respects: 50 + 50 per fainted ally.   rage-fist: 50 + 50 per time it was hit (350 max)
// Multi-hit moves that hit a set number of times
const FIXED_HITS = {
    "bonemerang": 2, "double-hit": 2, "double-iron-bash": 2, "double-kick": 2, "dragon-darts": 2, "dual-chop": 2,
    "dual-wingbeat": 2, "gear-grind": 2, "tachyon-cutter": 2, "twin-beam": 2, "twineedle": 2,
    "surging-strikes": 3, "triple-dive": 3,
}
// Multi-hit moves whose number of hits varies: [fewest, most, the count to start on]
const VARIABLE_HITS = {
    "arm-thrust": [2, 5, 3], "barrage": [2, 5, 3], "bone-rush": [2, 5, 3], "bullet-seed": [2, 5, 3], "comet-punch": [2, 5, 3],
    "double-slap": [2, 5, 3], "fury-attack": [2, 5, 3], "fury-swipes": [2, 5, 3], "icicle-spear": [2, 5, 3], "pin-missile": [2, 5, 3],
    "rock-blast": [2, 5, 3], "scale-shot": [2, 5, 3], "spike-cannon": [2, 5, 3], "tail-slap": [2, 5, 3], "water-shuriken": [2, 5, 3],
    "triple-axel": [1, 3, 3], "triple-kick": [1, 3, 3], "population-bomb": [1, 10, 10],
}
// Each hit of these is stronger than the last: hit k has k × the move's power (Triple Axel: 20, 40, 60)
const ESCALATING = new Set(["triple-axel", "triple-kick"])

export const COUNTED_MOVES = {
    "beat-up": { label: "Hits", min: 1, max: 6 },
    "last-respects": { label: "Fainted allies", min: 0, max: 5 },
    "rage-fist": { label: "Times hit", min: 0, max: 6 },
    ...Object.fromEntries(Object.entries(VARIABLE_HITS).map(([slug, [min, max, start]]) => [slug, { label: "Hits", min, max, start }])),
}

// The counts a move can have for this attacker: Skill Link always hits the most times, Loaded Dice
// at least 4 times (Triple Axel and Triple Kick: every hit lands)
export function countRange(slug, attacker) {
    const rule = COUNTED_MOVES[slug]
    if (!rule) return null
    let { min, max } = rule
    if (VARIABLE_HITS[slug]) {
        if (id(attacker?.ability) === "skilllink") min = max
        else if (id(attacker?.item) === "loadeddice") min = ESCALATING.has(slug) ? max : Math.min(max, 4)
    }
    return { label: rule.label, min, max, start: Math.min(max, Math.max(min, rule.start ?? rule.min)) }
}

// A typed count -> a valid number, or null if it isn't one (the box then resets to the start)
export function parseCount(slug, typed, range = COUNTED_MOVES[slug]) {
    const t = String(typed ?? "").trim()
    if (!range || !/^\d+$/.test(t)) return null
    const n = Number(t)
    return n >= range.min && n <= range.max ? n : null
}

// The move's power (and number of hits) for a count. powers: each hit's power when they differ.
function countedMove(move, count, attacker) {
    if (move.singleHit) return { move, hits: 1 }
    if (FIXED_HITS[move.slug]) return { move, hits: FIXED_HITS[move.slug] }
    const rule = countRange(move.slug, attacker)
    if (!rule) return { move, hits: 1 }
    const n = Math.min(rule.max, Math.max(rule.min, count ?? rule.start))
    if (VARIABLE_HITS[move.slug]) {
        return { move, hits: n, powers: ESCALATING.has(move.slug) ? Array.from({ length: n }, (_, k) => move.power * (k + 1)) : null }
    }
    switch (move.slug) {
        case "beat-up": return { move: { ...move, power: 5 + tr((attacker.base?.[1] ?? 0) / 10) }, hits: n }
        case "last-respects": return { move: { ...move, power: 50 + 50 * n }, hits: 1 }
        case "rage-fist": return { move: { ...move, power: Math.min(350, 50 + 50 * n) }, hits: 1 }
        default: return { move, hits: 1 }
    }
}

////////////////////////////
// The calculation        //
////////////////////////////

// Every possible damage roll, lowest to highest (16 rolls: 85% to 100%)
//   attacker / defender: { types: [...], stats: [hp, atk, def, spa, spd, spe], ability?: slug, item?: id, slug? }
//   move: { slug, type, cat: "physical" | "special", power, tags?: [...], spread?: true }
//   options: doubles: a spread move hitting more than one target (0.75×)
//            weather: "sun" | "rain" | "sand" | "snow" | null      level: 50 in Champions
//            count: hits of a multi-hit move, or the count for Beat Up, Last Respects and Rage Fist (see COUNTED_MOVES)
//   attacker.base (base stats) is needed for Beat Up
//   attacker / defender .boosts: { atk, def, spa, spd, spe } stat stages from -6 to +6
// Grounded: not Flying type, no Levitate, no Air Balloon (terrain only affects grounded Pokémon). Gravity grounds everyone.
export const isGrounded = (pokemon, gravity = false) =>
    gravity || (!pokemon.types.includes("flying") && id(pokemon.ability) !== "levitate" && id(pokemon.item) !== "airballoon")

// Terrain power changes (4096 = 1×): a grounded attacker's matching move is 1.3×; Misty Terrain halves
// Dragon moves and Grassy Terrain halves Earthquake, Bulldoze and Magnitude against a grounded target
const TERRAIN_TYPES = { electric: "electric", grassy: "grass", psychic: "psychic" }
const GRASSY_HALVED = new Set(["earthquake", "bulldoze", "magnitude"])
function terrainPower(terrain, move, attacker, defender, gravity) {
    if (!terrain) return null
    if (TERRAIN_TYPES[terrain] === move.type && isGrounded(attacker, gravity)) return 5325
    if (terrain === "misty" && move.type === "dragon" && isGrounded(defender, gravity)) return 2048
    if (terrain === "grassy" && GRASSY_HALVED.has(move.slug) && isGrounded(defender, gravity)) return 2048
    return null
}

// screens: the defending side's { reflect, lightScreen, auroraVeil }. Reflect cuts physical damage, Light Screen
// special, Aurora Veil both (they don't stack): ½ in Singles, ⅔ in Doubles. Infiltrator gets past them.
// A target mid-Dig, Dive or Fly/Bounce (screens.underground / underwater / airborne) takes double damage
// from the few moves that reach it there
const HITS_HIDDEN = {
    underground: new Set(["earthquake", "magnitude"]),
    underwater: new Set(["surf", "whirlpool"]),
    airborne: new Set(["gust", "twister"]),
}
// Everything else misses a hidden target, except these (at normal damage) and anything with No Guard
const REACHES_HIDDEN = {
    underground: new Set(["earthquake", "magnitude", "fissure"]),
    underwater: new Set(["surf", "whirlpool"]),
    airborne: new Set(["gust", "twister", "thunder", "hurricane", "sky-uppercut", "smack-down", "thousand-arrows"]),
}
function missesHidden(screens, move, atkAbility, defAbility) {
    if (atkAbility === "noguard" || defAbility === "noguard") return false
    const where = Object.keys(REACHES_HIDDEN).find((w) => screens?.[w])
    return !!where && !REACHES_HIDDEN[where].has(move.slug)
}
// Priority attacks (the move data has no priority field). Grassy Glide is left out: it only has
// priority in Grassy Terrain, which can't be up at the same time as Psychic Terrain.
const PRIORITY_MOVES = new Set([
    "quick-attack", "aqua-jet", "bullet-punch", "ice-shard", "mach-punch", "shadow-sneak", "sucker-punch", "vacuum-wave",
    "extreme-speed", "fake-out", "first-impression", "accelerock", "water-shuriken", "jet-punch", "thunderclap", "feint",
    "upper-hand", "zippy-zap",
])
// Gale Wings (Flying moves, at full HP, which the Test Space assumes) and Triage (draining moves) add priority
const hasPriority = (move, atkAbility) =>
    PRIORITY_MOVES.has(move.slug) || (atkAbility === "galewings" && move.type === "flying") || (atkAbility === "triage" && move.tags.includes("heal"))

const hiddenDamage = (screens, move) =>
    Object.keys(HITS_HIDDEN).some((where) => screens?.[where] && HITS_HIDDEN[where].has(move.slug)) ? 8192 : null

// Brick Break, Psychic Fangs and Raging Bull break screens before they hit.
const SCREEN_BREAKERS = new Set(["brick-break", "psychic-fangs", "raging-bull"])
function screenDamage(screens, physical, doubles, atkAbility, move) {
    if (!screens || atkAbility === "infiltrator" || SCREEN_BREAKERS.has(move.slug)) return null
    const up = screens.auroraVeil || (physical ? screens.reflect : screens.lightScreen)
    return up ? (doubles ? 2732 : 2048) : null
}

// Recoil: the attacker takes this share of the damage it deals
export const RECOIL = {
    "brave-bird": 1 / 3, "double-edge": 1 / 3, "flare-blitz": 1 / 3, "volt-tackle": 1 / 3, "wood-hammer": 1 / 3, "wave-crash": 1 / 3,
    "take-down": 1 / 4, "submission": 1 / 4, "wild-charge": 1 / 4, "head-charge": 1 / 4,
    "head-smash": 1 / 2, "light-of-ruin": 1 / 2,
}
// Moves that cost half the attacker's max HP whatever they do
const HALF_HP_COST = new Set(["mind-blown", "steel-beam", "chloroblast"])
// Reckless powers up recoil moves and moves that hurt the user on a miss
const CRASH_MOVES = new Set(["jump-kick", "high-jump-kick", "axe-kick", "supercell-slam"])

// HP the attacker loses using this move, from damageSummary()'s result (null if none).
// Rock Head stops recoil; Magic Guard stops both. Rounded as in Pokémon Showdown.
export function recoilDamage(attacker, move, summary) {
    const ability = id(attacker.ability)
    if (ability === "magicguard") return null
    const hp = attacker.stats[0]
    const pct = (d) => Math.round((d / hp) * 1000) / 10
    if (HALF_HP_COST.has(move.slug)) {
        const cost = Math.round(hp / 2)
        return { min: cost, max: cost, minPct: pct(cost), maxPct: pct(cost) }
    }
    const share = RECOIL[move.slug]
    if (!share || ability === "rockhead" || !summary || summary.missed || summary.effectiveness === 0 || summary.disguise) return null
    // Based on the HP the target actually loses, so overkill damage adds no recoil
    const of = (d) => Math.max(1, Math.round(Math.min(d, summary.hp) * share))
    return { min: of(summary.min), max: of(summary.max), minPct: pct(of(summary.min)), maxPct: pct(of(summary.max)) }
}

// Moves that heal the user. DRAIN: a share of the damage dealt. HEALS: a share of the user's max HP.
const DRAIN = {
    "absorb": 1 / 2, "mega-drain": 1 / 2, "giga-drain": 1 / 2, "drain-punch": 1 / 2, "horn-leech": 1 / 2, "leech-life": 1 / 2,
    "parabolic-charge": 1 / 2, "bitter-blade": 1 / 2, "matcha-gotcha": 1 / 2, "dream-eater": 1 / 2, "bouncy-bubble": 1 / 2,
    "draining-kiss": 3 / 4, "oblivion-wing": 3 / 4,
}
const HEALS = {
    "recover": 1 / 2, "roost": 1 / 2, "soft-boiled": 1 / 2, "slack-off": 1 / 2, "milk-drink": 1 / 2, "heal-order": 1 / 2, "wish": 1 / 2,
    "life-dew": 1 / 4, "jungle-healing": 1 / 4, "rest": 1, "lunar-blessing": 1 / 4,
}
// Synthesis, Morning Sun and Moonlight heal more in sun, less in other weather; Shore Up more in sand
function weatherHeal(slug, weather) {
    if (["synthesis", "morning-sun", "moonlight"].includes(slug)) return weather === "sun" ? 0.667 : weather ? 0.25 : 0.5
    if (slug === "shore-up") return weather === "sand" ? 0.667 : 0.5
    return null
}

// HP the user gets back from its move -> { min, max, minPct, maxPct, ooze? } or null. Big Root gives
// 1.3× from draining moves (and Strength Sap). Liquid Ooze turns a drain into damage (ooze: true).
export function healAmount(attacker, defender, move, summary, weather = null) {
    const hp = attacker.stats[0]
    const pct = (d) => Math.round((d / hp) * 1000) / 10
    // Never more than its max HP (Liquid Ooze damage isn't capped the same way, but can't do more either)
    const out = (lo, hi, extra = {}) => {
        const [min, max] = [Math.min(lo, hp), Math.min(hi, hp)]
        return { min, max, minPct: pct(min), maxPct: pct(max), ...extra }
    }
    const bigRoot = id(attacker.item) === "bigroot"
    const rooted = (n) => (bigRoot ? applyMod(n, 5324) : n)
    if ([attacker.ability, defender?.ability].some((a) => ["cloudnine", "airlock"].includes(id(a)))) weather = null

    const share = DRAIN[move.slug]
    if (share) {
        if (!summary || summary.missed || summary.effectiveness === 0 || summary.disguise) return null
        // Based on the HP the target actually loses
        const of = (d) => rooted(Math.max(1, Math.round(Math.min(d, summary.hp) * share)))
        return out(of(summary.min), of(summary.max), id(defender?.ability) === "liquidooze" ? { ooze: true } : {})
    }
    // Strength Sap: the target's Attack (after its stat stages)
    if (move.slug === "strength-sap") {
        if (!defender) return null
        const n = rooted(stageStat(defender.stats[1], defender.boosts?.atk || 0))
        return out(n, n, id(defender.ability) === "liquidooze" ? { ooze: true } : {})
    }
    // Weather heals use the games' 4096ths rounding; the rest round to the nearest HP (Wish rounds down)
    const factor = weatherHeal(move.slug, weather)
    if (factor) { const n = modify(hp, factor); return out(n, n) }
    const fraction = HEALS[move.slug]
    if (!fraction) return null
    const n = Math.max(1, move.slug === "wish" ? Math.floor(hp * fraction) : Math.round(hp * fraction))
    return out(n, n)
}

// Status: pokemon.burned / .paralyzed / .poisoned (one at a time). Facade, Guts, Marvel Scale, Hex and
// Quick Feet work with any of them; burns also halve physical damage, paralysis halves Speed.
const statused = (pokemon) => !!(pokemon.burned || pokemon.paralyzed || pokemon.poisoned)

// Speed in battle: stages, items, abilities, weather and paralysis (for Electro Ball and Gyro Ball)
const WEATHER_SPEED = { swiftswim: "rain", chlorophyll: "sun", sandrush: "sand", slushrush: "snow" }
export function battleSpeed(pokemon, weather = null) {
    const ability = id(pokemon.ability)
    const item = id(pokemon.item)
    const mods = []
    if (item === "choicescarf") mods.push(6144)
    if (item === "ironball") mods.push(2048)
    if (WEATHER_SPEED[ability] && WEATHER_SPEED[ability] === weather) mods.push(8192)
    if (ability === "quickfeet" && statused(pokemon)) mods.push(6144)
    let speed = applyMod(stageStat(pokemon.stats[5], pokemon.boosts?.spe || 0), chain(mods))
    if (pokemon.paralyzed && ability !== "quickfeet") speed = tr(speed / 2)
    return speed
}

// Power for moves that depend on both Pokémon's Speed
function speedPower(move, attacker, defender, weather) {
    const mine = battleSpeed(attacker, weather)
    const theirs = battleSpeed(defender, weather)
    if (move.slug === "electro-ball") {
        const ratio = theirs > 0 ? Math.floor(mine / theirs) : 0
        return [40, 60, 80, 120, 150][Math.min(ratio, 4)]
    }
    if (move.slug === "gyro-ball") return mine > 0 ? Math.min(150, Math.floor((25 * theirs) / mine) + 1) : 1
    return null
}

// Critical hits: attacker.crit, or moves that always crit. Battle Armor and Shell Armor stop them.
const ALWAYS_CRIT = new Set(["frost-breath", "storm-throw", "wicked-blow", "surging-strikes", "flower-trick", "zippy-zap"])
function isCrit(attacker, defender, move) {
    const blocked = ["battlearmor", "shellarmor"].includes(id(defender.ability))
    // Merciless: every hit on a poisoned target is a critical hit
    const merciless = id(attacker.ability) === "merciless" && defender.poisoned
    return !blocked && (!!attacker.crit || ALWAYS_CRIT.has(move.slug) || merciless)
}

// Move order (attacker.order: "first" | "last") and status that change power
const DOUBLED_MOVING_LAST = new Set(["payback", "revenge", "avalanche"])   // Revenge/Avalanche: assumes the target hit it first
const DOUBLED_MOVING_FIRST = new Set(["bolt-beak", "fishious-rend"])
const DOUBLED_ON_STATUSED = new Set(["hex", "infernal-parade"])
function situationalPower(m, attacker, defender) {
    let power = m.power
    if (m.slug === "facade" && statused(attacker)) power *= 2
    if (DOUBLED_ON_STATUSED.has(m.slug) && statused(defender)) power *= 2
    if (m.slug === "smelling-salts" && defender.paralyzed) power *= 2
    if ((m.slug === "venoshock" || m.slug === "barb-barrage") && defender.poisoned) power *= 2
    if (DOUBLED_MOVING_LAST.has(m.slug) && attacker.order === "last") power *= 2
    if (DOUBLED_MOVING_FIRST.has(m.slug) && attacker.order === "first") power *= 2
    return power
}

// gravity: Flying types, Levitate and Air Balloon lose their Ground immunity and touch the terrain.
// wonderRoom: the defender's Defense and Sp. Def stats trade places (stat stages stay put).
// Moves whose type depends on the user's form: Aura Wheel is Dark for Hangry Morpeko
export function moveForUser(attacker, move) {
    if (move?.slug === "aura-wheel" && attacker?.slug === "morpeko-hangry") return { ...move, type: "dark" }
    return move
}

// Disguise (Mimikyu): the first hit that would damage it breaks the disguise instead, costing 1/8 of
// its max HP. Mold Breaker and the like, and moves that ignore abilities, go straight through.
const ABILITY_IGNORERS = new Set(["moldbreaker", "teravolt", "turboblaze", "neutralizinggas"])
const IGNORES_ABILITIES = new Set(["sunsteel-strike", "moongeist-beam", "photon-geyser", "menacing-moonraze-maelstrom", "searing-sunraze-smash", "light-that-burns-the-sky"])
const breaksDisguise = (attacker, defender, m) =>
    !!defender.disguised && !ABILITY_IGNORERS.has(id(attacker.ability)) && !IGNORES_ABILITIES.has(m.slug)

// Metronome (the item): each use of the same move in a row does 20% more, up to 2× (attacker.metronomeUses:
// earlier uses in a row, 0 on the first)
const METRONOME = [null, 4915, 5734, 6553, 7372, 8192]
export const METRONOME_STEPS = METRONOME.length

export function damageRolls(attacker, defender, move, {
    doubles = false, weather = null, terrain = null, screens = null, count = null, level = LEVEL, gravity = false, wonderRoom = false,
} = {}) {
    if (!move) return null
    move = moveForUser(attacker, move)
    const counted = countedMove(move, count, attacker)
    move = counted.move
    // Hits with different power (Triple Axel): each worked out on its own, then added up
    if (counted.powers) {
        const options = { doubles, weather, terrain, screens, count, level, gravity, wonderRoom }
        const each = counted.powers.map((power, k) =>
            damageRolls(attacker, k ? { ...defender, disguised: false } : defender, { ...move, power, singleHit: true }, options))
        const first = each[0]
        if (!first || first.missed || first.effectiveness === 0) return first
        return { ...first, rolls: first.rolls.map((_, r) => each.reduce((sum, e) => sum + e.rolls[r], 0)), hits: counted.hits }
    }
    if (move.cat === "status") return null
    const physical = move.cat === "physical"
    const atkAbility = id(attacker.ability)
    const defAbility = id(defender.ability)
    const atkItem = id(attacker.item)
    const defItem = id(defender.item)

    // Cloud Nine and Air Lock cancel the weather
    if ([atkAbility, defAbility].some((a) => a === "cloudnine" || a === "airlock")) weather = null

    // Electro Ball and Gyro Ball: power from the two Pokémon's Speed
    const fromSpeed = speedPower(move, attacker, defender, weather)
    if (fromSpeed) move = { ...move, power: fromSpeed }
    if (!move.power) return null

    // Weather Ball becomes the weather's type with 100 power
    const ball = move.slug === "weather-ball" && WEATHER_BALL[weather]
    const moved = ball ? { ...move, type: ball, power: 100 } : move

    // Type-changing abilities (Pixilate, Liquid Voice, Normalize...) act first
    const typed = abilityMoveType(atkAbility, moved)
    const m = { ...moved, type: typed.type, tags: move.tags || [] }

    // A target mid-Dig, Dive or Fly can only be hit by a few moves
    if (missesHidden(screens, m, atkAbility, defAbility)) return { rolls: Array(16).fill(0), effectiveness: null, missed: true, type: m.type }
    // Psychic Terrain shields a grounded target from priority attacks
    if (terrain === "psychic" && hasPriority(m, atkAbility) && isGrounded(defender, gravity)) {
        return { rolls: Array(16).fill(0), effectiveness: null, missed: true, blocked: true, type: m.type }
    }

    // Under Gravity a Flying type takes Ground moves as if it had only its other type
    const grounding = gravity && m.type === "ground"
    const defTypes = grounding ? defender.types.filter((t) => t !== "flying") : defender.types
    let effectiveness = defTypes.length ? defensiveMatchups(defTypes)[m.type] ?? 1 : 1
    const immuneBy = (!(grounding && defAbility === "levitate") && IMMUNITIES[defAbility]?.(m)) || (defAbility === "wonderguard" && effectiveness <= 1)
    // Air Balloon: Ground moves miss until it pops (not under Gravity)
    if (m.type === "ground" && defItem === "airballoon" && !gravity && m.slug !== "thousand-arrows") effectiveness = 0
    if (immuneBy) effectiveness = 0
    if (effectiveness === 0) return { rolls: Array(16).fill(0), effectiveness, immuneByAbility: !!immuneBy, type: m.type }

    const keep = (list) => list.filter((x) => x != null)

    // 1. Move power
    const solarHalved = (m.slug === "solar-beam" || m.slug === "solar-blade") && ["rain", "sand", "snow"].includes(weather)
    const sandForce = atkAbility === "sandforce" && weather === "sand" && ["rock", "ground", "steel"].includes(m.type)
    const basePower = situationalPower(m, attacker, defender)
    const analytic = atkAbility === "analytic" && attacker.order === "last"
    const flareBoost = atkAbility === "flareboost" && attacker.burned && !physical
    const toxicBoost = atkAbility === "toxicboost" && attacker.poisoned && physical
    const powerMods = keep([
        typed.boosted ? 4915 : null, abilityPower(atkAbility, m, basePower), itemPower(atkItem, m, physical),
        analytic ? 5325 : null, flareBoost ? 6144 : null, toxicBoost ? 6144 : null,
        attacker.helpingHand ? 6144 : null,   // an ally's Helping Hand: 1.5× power
        // Knock Off: 1.5× power if the target holds an item it can lose. A Mega's Mega Stone can't be
        // knocked off, so no boost against Megas (defender.megaStone).
        m.slug === "knock-off" && defender.item && !defender.megaStone ? 6144 : null,
        atkAbility === "reckless" && (RECOIL[m.slug] || CRASH_MOVES.has(m.slug)) ? 4915 : null,
        solarHalved ? 2048 : null, sandForce ? 5325 : null, terrainPower(terrain, m, attacker, defender, gravity),
    ])
    const power = Math.max(1, applyMod(basePower, chain(powerMods)))

    // 2. Attacking and defending stats
    const solarPower = atkAbility === "solarpower" && weather === "sun" && !physical
    const guts = atkAbility === "guts" && statused(attacker) && physical
    const marvelScale = defAbility === "marvelscale" && statused(defender) && physical
    const atkMods = keep([abilityAttack(atkAbility, m, physical), itemAttack(atkItem, physical, attacker), abilityAttackTaken(defAbility, m), solarPower ? 6144 : null, guts ? 6144 : null])
    const defMods = keep([abilityDefense(defAbility, physical), itemDefense(defItem, physical), marvelScale ? 6144 : null])
    // Stat stages first (Unaware ignores the other Pokémon's), then the modifiers
    // A critical hit ignores the stat stages that would hurt the attacker (its drops, the target's boosts)
    const crit = isCrit(attacker, defender, m)
    let atkStage = defAbility === "unaware" ? 0 : attacker.boosts?.[physical ? "atk" : "spa"] || 0
    let defStage = atkAbility === "unaware" ? 0 : defender.boosts?.[physical ? "def" : "spd"] || 0
    if (crit) {
        atkStage = Math.max(0, atkStage)
        defStage = Math.min(0, defStage)
    }
    const atk = applyMod(stageStat(attacker.stats[physical ? 1 : 3], atkStage), chain(atkMods))
    // Sandstorm: Rock types get 1.5× Sp. Def. Snow: Ice types get 1.5× Defense.
    const defIndex = physical !== wonderRoom ? 2 : 4   // Wonder Room swaps which stat each category hits
    let defStat = stageStat(defender.stats[defIndex], defStage)
    if ((weather === "sand" && !physical && defender.types.includes("rock")) || (weather === "snow" && physical && defender.types.includes("ice"))) {
        defStat = modify(defStat, 1.5)
    }
    const def = applyMod(defStat, chain(defMods))

    // 3. Base damage, then each roll
    let base = tr(tr(tr((2 * level) / 5 + 2) * power * atk / def) / 50) + 2
    const spreadHit = doubles && !!move.spread
    if (spreadHit) base = applyMod(base, 3072)   // spread moves do 0.75× in Doubles
    const weatherMod = weatherDamage(weather, m)
    if (weatherMod) base = applyMod(base, weatherMod)
    if (crit) base = tr(base * 1.5)
    // STAB from the attacker's current types (a Protean/Libero Pokémon's are whatever type it's set to)
    const stab = attacker.types.includes(m.type)
    const stabMod = stab ? (atkAbility === "adaptability" ? 8192 : 6144) : null
    const finalMods = keep([
        abilityDamage(atkAbility, effectiveness), itemDamage(atkItem, effectiveness),
        abilityDamageTaken(defAbility, m, effectiveness, physical), itemDamageTaken(defItem, m, effectiveness),
        crit ? null : screenDamage(screens, physical, doubles, atkAbility, m),   // crits go through screens
        crit && atkAbility === "sniper" ? 6144 : null,
        screens?.friendGuard ? 3072 : null,   // an ally's Friend Guard: ¾ damage
        hiddenDamage(screens, m),
        atkItem === "metronome" ? METRONOME[Math.min(attacker.metronomeUses || 0, METRONOME.length - 1)] : null,
    ])
    const finalMod = chain(finalMods)

    const burnHalved = physical && attacker.burned && atkAbility !== "guts" && m.slug !== "facade"
    const rolls = []
    for (let r = 85; r <= 100; r++) {
        let d = tr((base * r) / 100)
        if (stabMod) d = applyMod(d, stabMod)
        // Type effectiveness: doubled or halved step by step, as in the games
        for (let e = effectiveness; e > 1; e /= 2) d *= 2
        for (let e = effectiveness; e < 1; e *= 2) d = tr(d / 2)
        // A burned attacker's physical moves do half (not with Guts, or Facade)
        if (burnHalved) d = applyMod(d, 2048)
        if (finalMods.length) d = applyMod(d, finalMod)
        rolls.push(Math.max(1, d))
    }
    // Multi-hit moves (Beat Up): every hit rolls the same here, so the totals multiply
    const hits = counted.hits
    // Disguise takes the first hit for 1/8 of max HP; any further hits of the same move land normally
    if (breaksDisguise(attacker, defender, m)) {
        const chip = tr(defender.stats[0] / 8)
        return { rolls: rolls.map((d) => chip + d * (hits - 1)), effectiveness, stab, type: m.type, spreadHit, hits, power: basePower, crit, disguise: true }
    }
    return { rolls: hits > 1 ? rolls.map((d) => d * hits) : rolls, effectiveness, stab, type: m.type, spreadHit, hits, power: basePower, crit }
}

// Summary for display: damage range and % of the defender's HP
export function damageSummary(attacker, defender, move, options) {
    const result = damageRolls(attacker, defender, move, options)
    if (!result) return null
    const hp = defender.stats[0]
    const min = result.rolls[0]
    const max = result.rolls[result.rolls.length - 1]
    const pct = (d) => Math.round((d / hp) * 1000) / 10
    return { ...result, hp, min, max, minPct: pct(min), maxPct: pct(max) }
}
