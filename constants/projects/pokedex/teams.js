//////////////////////////////
// Saved teams              //
//////////////////////////////
//
// A team is up to 6 Pokémon. Each member keeps a copy of its build (nature, Stat Points,
// ability, item, learned moves) from when it was added, so later edits don't change the team.
//   team: { id, name, members: [{ slug, build }] }

export const TEAM_SIZE = 6

// The team "Add to Team" adds to: the newest one, while it still has room
export function currentTeam(teams) {
    const last = teams[teams.length - 1]
    return last && last.members.length < TEAM_SIZE ? last : null
}

const nextId = (teams) => Math.max(0, ...teams.map((t) => t.id || 0)) + 1
const copy = (build) => JSON.parse(JSON.stringify(build || {}))

export function createTeam(teams, slug, build) {
    const id = nextId(teams)
    return [...teams, { id, name: `Team ${id}`, members: [{ slug, build: copy(build) }] }]
}

export function addToTeam(teams, teamId, slug, build) {
    return teams.map((t) =>
        t.id === teamId && t.members.length < TEAM_SIZE && !t.members.some((m) => m.slug === slug)
            ? { ...t, members: [...t.members, { slug, build: copy(build) }] }
            : t
    )
}

export function removeFromTeam(teams, teamId, index) {
    return teams.map((t) => (t.id === teamId ? { ...t, members: t.members.filter((_, i) => i !== index) } : t))
}

export function deleteTeam(teams, teamId) {
    return teams.filter((t) => t.id !== teamId)
}

// Saved data can be edited or stale: keep only well-formed teams
export function cleanTeams(saved) {
    if (!Array.isArray(saved)) return []
    return saved
        .filter((t) => t && typeof t.id === "number" && Array.isArray(t.members))
        .map((t) => ({
            id: t.id,
            name: typeof t.name === "string" ? t.name : `Team ${t.id}`,
            members: t.members.filter((m) => m && typeof m.slug === "string").slice(0, TEAM_SIZE),
        }))
}
