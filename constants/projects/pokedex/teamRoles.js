// Team roles for the Team Collector's Stats and Tips tabs

// Roles, from base stats and learned moves ("Contact" here means physical):
//   Contact attacker: Atk more than 20 above SpAtk, or damaging moves but no special ones
//   Special attacker: SpAtk more than 20 above Atk, or damaging moves but no physical ones
//   Utility: 3 or more status moves
// Each Pokémon gets one role at most: Utility is checked first, and when both attacker rules fit,
// its moves decide (no physical moves -> special, otherwise contact).
const ROLE_GAP = 20
const UTILITY_STATUS_MOVES = 3

export function teamRoles(dex, team) {
    const roles = { contact: [], special: [], utility: [] }
    for (const { p, build } of team) {
        const moves = (build.moves || []).map((slug) => dex.moves.find((m) => m.slug === slug)).filter(Boolean)
        const count = (cat) => moves.filter((m) => m.cat === cat).length
        const physical = count("physical")
        const special = count("special")
        const attacks = physical + special
        const [, atk, , spa] = p.base
        const contact = atk - ROLE_GAP > spa || (attacks > 0 && special === 0)
        const specialist = atk + ROLE_GAP < spa || (attacks > 0 && physical === 0)
        if (count("status") >= UTILITY_STATUS_MOVES) roles.utility.push(p)
        else if (contact && specialist) {
            // Both rules fit (say, physical stats but only special moves): the moves it actually runs decide
            if (physical === 0) roles.special.push(p)
            else roles.contact.push(p)
        } else if (contact) roles.contact.push(p)
        else if (specialist) roles.special.push(p)
    }
    return roles
}
