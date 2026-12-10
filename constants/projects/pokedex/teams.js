//////////////////////////////
// Saved teams              //
//////////////////////////////
//
// A team is up to 6 Pokémon. Each member has its own build (nature, Stat Points, ability, item,
// learned moves): a copy of the build it was added with, edited when the member is opened from
// the Team Collector. The Pokédex itself saves nothing.
//   team: { id, name, members: [{ id, slug, build }] }

export const TEAM_SIZE = 6

// Teams a Pokémon (this exact form) can still join: room left and not already on it
export const teamsWithRoomFor = (teams, slug) =>
    teams.filter((t) => t.members.length < TEAM_SIZE && !t.members.some((m) => m.slug === slug))

const nextId = (list) => Math.max(0, ...list.map((x) => x.id || 0)) + 1
const copy = (build) => JSON.parse(JSON.stringify(build || {}))

// A new team, with one Pokémon in it or (no slug) empty
export function createTeam(teams, slug, build) {
    const id = nextId(teams)
    return [...teams, { id, name: `Team ${id}`, members: slug ? [{ id: 1, slug, build: copy(build) }] : [] }]
}

export const MAX_TEAM_NAME = 40

// A blank name goes back to the default "Team <id>"
export function renameTeam(teams, teamId, name) {
    const clean = String(name || "").replace(/\s+/g, " ").trim().slice(0, MAX_TEAM_NAME)
    return teams.map((t) => (t.id === teamId ? { ...t, name: clean || `Team ${t.id}` } : t))
}

export function addToTeam(teams, teamId, slug, build) {
    return teams.map((t) =>
        t.id === teamId && t.members.length < TEAM_SIZE && !t.members.some((m) => m.slug === slug)
            ? { ...t, members: [...t.members, { id: nextId(t.members), slug, build: copy(build) }] }
            : t
    )
}

export const findMember = (teams, teamId, memberId) =>
    teams.find((t) => t.id === teamId)?.members.find((m) => m.id === memberId) || null

// Save an edited build onto a team member
export function setMemberBuild(teams, teamId, memberId, build) {
    return teams.map((t) => (t.id === teamId ? { ...t, members: t.members.map((m) => (m.id === memberId ? { ...m, build } : m)) } : t))
}

export function removeFromTeam(teams, teamId, index) {
    return teams.map((t) => (t.id === teamId ? { ...t, members: t.members.filter((_, i) => i !== index) } : t))
}

// Swap a member for another form of the same species, keeping its build
export function switchMemberForm(teams, teamId, index, slug) {
    return teams.map((t) => (t.id === teamId ? { ...t, members: t.members.map((m, i) => (i === index ? { ...m, slug } : m)) } : t))
}

export function deleteTeam(teams, teamId) {
    return teams.filter((t) => t.id !== teamId)
}

// Saved data can be edited or stale: keep only well-formed teams
export function cleanTeams(saved) {
    if (!Array.isArray(saved)) return []
    return saved
        .filter((t) => t && typeof t.id === "number" && Array.isArray(t.members))
        .map((t) => {
            const members = t.members.filter((m) => m && typeof m.slug === "string").slice(0, TEAM_SIZE)
            // Members saved before members had ids get one
            let next = nextId(members.filter((m) => typeof m.id === "number"))
            return {
                id: t.id,
                name: typeof t.name === "string" && t.name.trim() ? t.name.slice(0, MAX_TEAM_NAME) : `Team ${t.id}`,
                members: members.map((m) => (typeof m.id === "number" ? m : { ...m, id: next++ })),
            }
        })
}
