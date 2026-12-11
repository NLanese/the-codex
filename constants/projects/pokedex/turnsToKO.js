// Estimated turns to KO (eTTK): how many turns of using the same move it takes to knock the target out,
// counting what the target does about it between hits.
//
// Counted:
//   - Focus Sash and Sturdy: a hit from full HP that would KO leaves it at 1 HP instead (once for Focus
//     Sash; Sturdy every time it's at full HP). Multi-hit moves get past both.
//   - Resist berries and Multiscale / Shadow Shield: only the first hit is softened (pass `later` for the
//     damage after that).
//   - Healing berries, once: Sitrus (¼ HP) and Oran (10 HP) at half HP or less; Figy, Wiki, Mago, Aguav
//     and Iapapa (⅓ HP) at a quarter or less; Enigma (¼ HP) after a super-effective hit.
//   - End of each turn: Leftovers (+1/16), Black Sludge (+1/16 for Poison types, −1/8 otherwise),
//     Grassy Terrain (+1/16 if grounded), sandstorm (−1/16 unless Rock, Ground or Steel), burn (−1/16),
//     poison (−1/8). Toxic Orb badly poisons and Flame Orb burns at the end of the first turn (bad poison
//     does 1/16, then 2/16...). Poison Heal turns poison of either kind into +1/8 a turn.
//   - Magic Guard: no end-of-turn damage.
//   - Knock Off (knocksOff): after the first hit, and after anything that hit set off (a berry, Focus Sash),
//     the item is gone for the rest of the fight, unless the target has Sticky Hold. Pass the damage
//     without the item's boost as `later`.
// Not counted: Focus Band, accuracy, the target's own moves.

const MAX_TURNS = 10
const id = (slug) => String(slug || "").replace(/-/g, "")

const LOW_BERRIES = new Set(["figyberry", "wikiberry", "magoberry", "aguavberry", "iapapaberry"])

// target: { hp, types, item, ability, burned, poisoned, paralyzed, grounded }
// first / later: damage per use of the move (later defaults to first; a list gives turns 2, 3... in order,
// its last entry repeating, as Metronome's growing boost does); hits: hits per use
// field: { weather, terrain }; superEffective: the move is super effective on the target
// -> number of turns, or null if it doesn't KO within MAX_TURNS
export function turnsToKO({ target, first, later = first, hits = 1, field = {}, superEffective = false, knocksOff = false }) {
    const max = target.hp
    if (!max || first <= 0) return null
    let item = id(target.item)
    const ability = id(target.ability)
    const magicGuard = ability === "magicguard"
    const poisonHeal = ability === "poisonheal"
    const sixteenth = Math.max(1, Math.floor(max / 16))
    const eighth = Math.max(1, Math.floor(max / 8))

    let hp = max
    let sash = item === "focussash"
    let berry = item   // a single-use berry, until it's eaten
    // Status: what it starts with, then what an orb gives it at the end of the first turn
    let status = target.burned ? "burn" : target.poisoned ? "poison" : target.paralyzed ? "paralysis" : null
    let toxicCounter = 0

    for (let turn = 1; turn <= MAX_TURNS; turn++) {
        // The hit
        const damage = turn === 1 ? first : Array.isArray(later) ? later[Math.min(turn - 2, later.length - 1)] : later
        const fromFull = hp === max
        const endure = hits <= 1 && fromFull && (sash || ability === "sturdy")
        if (endure && damage >= hp) {
            hp = 1
            if (item === "focussash") sash = false
        } else {
            hp -= damage
        }
        if (hp <= 0) return turn

        // Berries right after the hit
        if (berry === "sitrusberry" && hp <= max / 2) { hp += Math.floor(max / 4); berry = null }
        else if (berry === "oranberry" && hp <= max / 2) { hp += 10; berry = null }
        else if (LOW_BERRIES.has(berry) && hp <= max / 4) { hp += Math.floor(max / 3); berry = null }
        else if (berry === "enigmaberry" && superEffective) { hp += Math.floor(max / 4); berry = null }
        hp = Math.min(hp, max)

        // Knock Off takes whatever's left of the item
        if (knocksOff && item && id(target.ability) !== "stickyhold") {
            item = null
            berry = null
            sash = false
        }

        // End of the turn
        const types = target.types || []
        if (field.weather === "sand" && !magicGuard && !types.some((t) => ["rock", "ground", "steel"].includes(t))
            && !["overcoat", "sandveil", "sandrush", "sandforce"].includes(ability) && item !== "safetygoggles") hp -= sixteenth
        if (field.terrain === "grassy" && target.grounded) hp += sixteenth
        if (item === "leftovers") hp += sixteenth
        if (item === "blacksludge") hp += types.includes("poison") ? sixteenth : magicGuard ? 0 : -eighth
        hp = Math.min(hp, max)
        if (status === "burn" && !magicGuard) hp -= sixteenth
        if (status === "poison" || status === "toxic") {
            if (poisonHeal) hp = Math.min(max, hp + eighth)
            else if (!magicGuard) {
                if (status === "toxic") toxicCounter++
                hp -= status === "toxic" ? Math.max(1, Math.floor((max * toxicCounter) / 16)) : eighth
            }
        }
        if (hp <= 0) return turn
        // Orbs go off last, at the end of the turn, if it has no status yet
        if (!status && item === "toxicorb" && !types.includes("poison") && !types.includes("steel")) status = "toxic"
        if (!status && item === "flameorb" && !types.includes("fire")) status = "burn"
    }
    return null
}
