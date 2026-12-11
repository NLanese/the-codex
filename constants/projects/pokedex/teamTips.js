// Tips tab: hardcoded advice that shows when a team matches a rule.
// teamTips(dex, team) -> [{ id, text }]
//   team: [{ p, build }] (the Pokémon and its saved build)
// Stats are the build's Lv. 50 Champions stats (stat points and nature), the same numbers the cards show.

import { displayName, chosenAbility, chosenItem } from "./dexData";
import { championsStats, NEUTRAL_NATURE } from "./statMath";
import { defensiveMatchupsWith } from "./damageCalc";
import { teamRoles } from "./teamRoles";

const HP = 0
const DEF = 2
const SPD = 4
const SPE = 5

// Slow team: average Speed below this, or this many Pokémon below SLOW_MON
const SLOW_AVERAGE = 110
const SLOW_MON = 90
const SLOW_COUNT = 4
// The lone Tailwind setter is fragile with more weaknesses than this, or a defensive stat (HP/Def/SpD) below FRAIL_STAT
const MAX_WEAKNESSES = 3
const FRAIL_STAT = 100
// Trick Room keeps these moving last
const FAST_MON = 135
const FAST_COUNT = 2
const GROUND_WEAK_COUNT = 3
// Contact vs special is lopsided at 5 to 1 or worse (and at least this many on the bigger side)
const LOPSIDED_RATIO = 5
const LOPSIDED_MIN = 4

const SCREENS = ["light-screen", "reflect", "aurora-veil"]
const BOOST_ANSWERS = ["haze", "psych-up"]
const WEATHER_MOVES = ["rain-dance", "sunny-day", "snowscape", "sandstorm"]
// Abilities that replace or suppress the weather as soon as they come in
const WEATHER_ABILITIES = ["cloud-nine", "air-lock", "drizzle", "drought", "sand-stream", "snow-warning", "orichalcum-pulse", "primordial-sea", "desolate-land", "delta-stream"]

const listNames = (ps) => {
    const names = ps.map(displayName)
    return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
}

export function teamTips(dex, team) {
    if (!team.length) return []
    const roles = teamRoles(dex, team)
    const mons = team.map(({ p, build = {} }) => {
        const moves = new Set(build.moves || [])
        const ability = dex.abilities[chosenAbility(p, dex, build)]?.slug || null
        const chart = defensiveMatchupsWith(p.types, ability)
        return {
            p,
            moves,
            ability,
            item: chosenItem(p, dex, build),
            stats: championsStats(p.base, build.sp || [0, 0, 0, 0, 0, 0], build.nature || NEUTRAL_NATURE),
            weaknesses: Object.values(chart).filter((x) => x > 1).length,
            groundWeak: chart.ground > 1,
        }
    })
    const knows = (slug) => mons.filter((m) => m.moves.has(slug))
    const tips = []

    // 1. Speed control, for slow teams. Prankster utility Pokémon don't count toward the team's speed.
    const utility = new Set(roles.utility)
    const counted = mons.filter((m) => !(utility.has(m.p) && m.ability === "prankster"))
    const speeds = counted.map((m) => m.stats[SPE])
    const average = speeds.length ? speeds.reduce((a, b) => a + b, 0) / speeds.length : Infinity
    const slow = average < SLOW_AVERAGE || speeds.filter((s) => s < SLOW_MON).length >= SLOW_COUNT
    if (slow) {
        const tailwind = knows("tailwind")
        const trickRoom = knows("trick-room")
        if (!tailwind.length && !trickRoom.length) {
            tips.push({ id: "slow-no-control", text: "This is a slow team with no Tailwind or Trick Room setter. Faster teams will move first almost every turn." })
        } else if (tailwind.length === 1 && !trickRoom.length) {
            const setter = tailwind[0]
            const frail = setter.weaknesses > MAX_WEAKNESSES || [HP, DEF, SPD].some((i) => setter.stats[i] < FRAIL_STAT)
            if (frail && setter.item?.id !== "focussash") {
                tips.push({ id: "slow-fragile-tailwind", text: `${displayName(setter.p)} is your only speed control, and it could be knocked out before it sets Tailwind. A Focus Sash or a second setter would help.` })
            }
        }
        const fast = mons.filter((m) => m.stats[SPE] > FAST_MON)
        if (trickRoom.length && fast.length >= FAST_COUNT) {
            tips.push({ id: "trick-room-fast", text: `Under Trick Room, ${listNames(fast.map((m) => m.p))} will move last, so you'll rarely have two Pokémon moving first.` })
        }
    }

    // 2. Earthquake
    const groundWeak = mons.filter((m) => m.groundWeak)
    if (groundWeak.length >= GROUND_WEAK_COUNT) {
        tips.push({ id: "earthquake", text: `${listNames(groundWeak.map((m) => m.p))} are all weak to Ground. An Earthquake could take out both of your Pokémon on the field.` })
    }

    // 3. Screens
    if (!SCREENS.some((s) => knows(s).length)) {
        tips.push({ id: "no-screens", text: "No Light Screen, Reflect or Aurora Veil on this team." })
    }

    // 4. Contact vs special balance
    const contact = roles.contact.length
    const special = roles.special.length
    const [big, small] = contact >= special ? [contact, special] : [special, contact]
    if (big >= LOPSIDED_MIN && big >= LOPSIDED_RATIO * small) {
        tips.push({ id: "lopsided", text: `${contact} contact attacker${contact === 1 ? "" : "s"} to ${special} special. One good ${contact > special ? "physical" : "special"} wall can stop most of this team.` })
    }

    // 5. Stat boosting
    const boostAnswer = BOOST_ANSWERS.some((s) => knows(s).length) || mons.some((m) => m.ability === "oblivious" || m.p.slug === "ditto")
    if (!boostAnswer) {
        tips.push({ id: "boosting", text: "No Haze, Psych Up, Oblivious or Ditto. Teams that stack stat boosts will be hard to stop." })
    }

    // 6. Fake Out
    if (!knows("fake-out").length) {
        tips.push({ id: "no-fake-out", text: "No Fake Out on this team." })
    }

    // 7. Weather
    const weather = WEATHER_MOVES.some((s) => knows(s).length) || mons.some((m) => WEATHER_ABILITIES.includes(m.ability))
    if (!weather) {
        tips.push({ id: "no-weather", text: "No weather moves or Cloud Nine, so you have no way to cancel the opponent's weather." })
    }

    return tips
}
