import React, { useState } from "react";
import { OstrichButton, OstrichTabBar, FormText } from "@ostrich_development/ostrich-components";
import { buttonProps, tabBarProps, cardStyle, SectionHeading, SectionLabel, Types, TypeBadge, StatBar, card, line, muted, text, violet, font } from "./pokedexTheme";
import { defensiveMatchups } from "../../constants/projects/pokedex/typeChart";
import { MOVE_TYPE_ORDER } from "./PokemonModal";
import { displayName, spriteUrl, chosenAbility } from "../../constants/projects/pokedex/dexData";
import { moveTypeWith, defensiveMatchupsWith } from "../../constants/projects/pokedex/damageCalc";
import { NEUTRAL_NATURE, STAT_SHORT, championsStats, getNature } from "../../constants/projects/pokedex/statMath";
import { TEAM_SIZE, MAX_TEAM_NAME } from "../../constants/projects/pokedex/teams";
import FormSwitcher from "./FormSwitcher";
import { teamTips } from "../../constants/projects/pokedex/teamTips";
import { teamRoles } from "../../constants/projects/pokedex/teamRoles";

// The Team Collector tab: every saved team, each with its members.
// onDeleteTeam(teamId)   onRemoveMember(teamId, memberIndex)   onOpen(teamId, memberId) opens that member's build
// onSwitchForm(teamId, memberIndex, newSlug)
export default function TeamCollector({ dex, teams, onCreateTeam, onRenameTeam, onDeleteTeam, onRemoveMember, onOpen, onSwitchForm, onTest }) {
    const newTeam = <OstrichButton {...buttonProps("dark")} label="New team" onClick={onCreateTeam} />
    if (!teams.length) {
        return (
            <div style={{ ...cardStyle, padding: 30, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, color: muted, fontSize: 15 }}>
                No teams yet.
                {newTeam}
            </div>
        )
    }
    return (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>{newTeam}</div>
            {teams.map((team) => (
                <div key={team.id} style={{ ...cardStyle, padding: 18 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
                        <TeamName name={team.name} onRename={(name) => onRenameTeam(team.id, name)} />
                        <span style={{ fontSize: 13, color: muted }}>{team.members.length}/{TEAM_SIZE}</span>
                        <span style={{ flex: 1 }} />
                        <OstrichButton {...buttonProps("light", { padding: "5px 12px", fontSize: 13 })} label="Delete team" aria-label={`Delete ${team.name}`} onClick={() => onDeleteTeam(team.id)} />
                    </div>
                    {team.members.length ? (
                        // Members and analysis sit side by side when there's room, and stack when there isn't
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
                            <div style={{ flex: "1 1 720px", maxWidth: 960, minWidth: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
                                {team.members.map((member, i) => (
                                    <Member key={member.id ?? `${member.slug}-${i}`} dex={dex} member={member} onRemove={() => onRemoveMember(team.id, i)} onOpen={() => onOpen(team.id, member.id)} onSwitch={(slug) => onSwitchForm(team.id, i, slug)} onTest={() => onTest(member)} />
                                ))}
                            </div>
                            <div style={{ flex: "1 1 340px", minWidth: 0 }}>
                                <TeamAnalysis dex={dex} members={team.members} />
                            </div>
                        </div>
                    ) : (
                        <div style={{ fontSize: 13, color: muted }}>This team is empty.</div>
                    )}
                </div>
            ))}
        </div>
    )
}

// A team's name, with a Rename button that swaps it for a text box (Enter or Save keeps it, Cancel drops it)
function TeamName({ name, onRename }) {
    const [draft, setDraft] = useState(null)   // null while not renaming
    const small = buttonProps("light", { padding: "5px 12px", fontSize: 13 })
    if (draft === null) {
        return (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                <SectionHeading>{name}</SectionHeading>
                <OstrichButton {...small} label="Rename" aria-label={`Rename ${name}`} onClick={() => setDraft(name)} />
            </span>
        )
    }
    const save = () => {
        onRename(draft)
        setDraft(null)
    }
    return (
        <form
            onSubmit={(e) => { e.preventDefault(); save() }}
            onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
            style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}
        >
            <span style={{ width: 220 }}>
                <FormText
                    fieldObj={{ id: "teamName", type: "text", placeholder: "Team name", required: false }}
                    currentValue={draft}
                    onChange={(u) => setDraft(String(u.value ?? "").slice(0, MAX_TEAM_NAME))}
                    style={{ boxShadow: "none", border: "none", padding: 0, margin: 0, backgroundColor: "transparent", width: "100%" }}
                    inputStyle={{ fontFamily: font, fontSize: 15, fontWeight: 700, border: `1px solid ${line}`, borderRadius: 8, padding: "6px 10px", width: "100%", boxSizing: "border-box", backgroundColor: card, color: text }}
                />
            </span>
            <OstrichButton {...buttonProps("dark", { padding: "5px 12px", fontSize: 13 })} label="Save" onClick={save} />
            <OstrichButton {...small} label="Cancel" onClick={() => setDraft(null)} />
        </form>
    )
}

// A grid of every type with a count in each cell, redder/greener as the count rises.
// countFor(type) -> the Pokémon it counts (their names show on hover)
const SHADES = {
    bad: ["#fbd3d8", "#f08a98", "#d1293d"],
    good: ["#d4f2df", "#7fd3a2", "#1f9d5c"],
}
function TypeCountGrid({ title, tone, countFor }) {
    return (
        <div>
            <SectionLabel style={{ marginTop: 0 }}>{title}</SectionLabel>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(74px, 1fr))", gap: 6 }}>
                {MOVE_TYPE_ORDER.map((t) => {
                    const who = countFor(t)
                    const n = who.length
                    const bg = n ? SHADES[tone][Math.min(n, 3) - 1] : "transparent"
                    const fg = !n ? "#9aa0b4" : n >= 3 ? "white" : tone === "bad" ? "#a3172a" : "#17804a"
                    return (
                        <div
                            key={t}
                            title={n ? who.map(displayName).join(", ") : undefined}
                            style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "5px 2px", borderRadius: 8, border: `1px solid ${line}`, backgroundColor: card }}
                        >
                            <TypeBadge type={t} small />
                            <span style={{ minWidth: 30, textAlign: "center", fontSize: 13, fontWeight: 800, borderRadius: 6, padding: "1px 6px", backgroundColor: bg, color: fg }}>
                                {n}
                            </span>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

// Weaknesses: members each attacking type hits super effectively, after their abilities (Levitate, Thick Fat...).
// Coverage: members with a learned damaging move that's super effective on each type (after abilities like Liquid Voice).
// Each team member's Lv. 50 stats from its stat points and nature, looked up by Pokémon
const builtStatsOf = (team) => {
    const stats = new Map(team.map(({ p, build }) => [p, championsStats(p.base, build.sp || [0, 0, 0, 0, 0, 0], build.nature || NEUTRAL_NATURE)]))
    return (p) => stats.get(p)
}

// The team's Lv. 50 stats (from each build), stat by stat: total, median, and how many are high (above 150) or low (below 90)
const TEAM_STAT_LABELS = ["HP", "Atk", "Def", "SpAtk", "SpDef", "Spd"]
const HIGH_STAT = 150
const LOW_STAT = 90

const median = (values) => {
    if (!values.length) return null
    const sorted = [...values].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

// Atk only counts the contact attackers and SpAtk only the special attackers; the other stats count everyone
const ROLE_FOR_STAT = { 1: ["contact", "Contact attackers"], 3: ["special", "Special attackers"] }

// statsOf(p): the Pokémon's Lv. 50 stats from its build, the same numbers its card's back shows
function TeamStats({ team, roles, statsOf }) {
    const cell = { padding: "7px 8px", textAlign: "center", fontVariantNumeric: "tabular-nums" }
    // A count with the Pokémon it counts on hover
    const count = (who, tone) => (
        <td style={{ ...cell, fontWeight: 700, color: who.length ? tone : muted }} title={who.length ? who.map(displayName).join(", ") : undefined}>
            {who.length}
        </td>
    )
    return (
        <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5, fontFamily: font, color: text }}>
                <thead>
                    <tr style={{ color: muted, fontSize: 12.5 }}>
                        <th style={{ ...cell, textAlign: "left" }}>Stat</th>
                        <th style={cell}>Total</th>
                        <th style={cell}>Median</th>
                        <th style={cell}>Above {HIGH_STAT}</th>
                        <th style={cell}>Below {LOW_STAT}</th>
                    </tr>
                </thead>
                <tbody>
                    {TEAM_STAT_LABELS.map((label, i) => {
                        const [role, roleLabel] = ROLE_FOR_STAT[i] || []
                        const pool = role ? roles[role] : team
                        const values = pool.map((p) => statsOf(p)[i])
                        return (
                            <tr key={label} style={{ borderTop: `1px solid ${line}` }}>
                                <td style={{ ...cell, textAlign: "left", fontWeight: 700 }}>
                                    {label}
                                    {roleLabel && <div style={{ fontSize: 11.5, fontWeight: 600, color: muted }}>{roleLabel}</div>}
                                </td>
                                <td style={cell}>{values.reduce((a, b) => a + b, 0)}</td>
                                <td style={cell}>{median(values) ?? "—"}</td>
                                {count(pool.filter((p) => statsOf(p)[i] > HIGH_STAT), "#17804a")}
                                {count(pool.filter((p) => statsOf(p)[i] < LOW_STAT), "#a3172a")}
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}

function TeamRoles({ dex, team }) {
    const roles = teamRoles(dex, team)
    const tiles = [["Contact Attackers", roles.contact], ["Special Attackers", roles.special], ["Utility", roles.utility]]
    return (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
            {tiles.map(([label, who]) => (
                <div
                    key={label}
                    title={who.length ? who.map(displayName).join(", ") : undefined}
                    style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "10px 6px", border: `1px solid ${line}`, borderRadius: 10, backgroundColor: card, textAlign: "center" }}
                >
                    <span style={{ fontSize: 22, fontWeight: 800, color: who.length ? text : muted, fontVariantNumeric: "tabular-nums" }}>{who.length}</span>
                    <span style={{ fontSize: 12.5, color: muted, fontWeight: 600 }}>{label}</span>
                </div>
            ))}
        </div>
    )
}

function TeamTips({ tips }) {
    if (!tips.length) return <div style={{ padding: 16, textAlign: "center", color: muted, fontSize: 14 }}>No tips for this team.</div>
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {tips.map((tip) => (
                <div key={tip.id} style={{ padding: "10px 12px", border: `1px solid ${line}`, borderLeft: `4px solid ${violet}`, borderRadius: 8, backgroundColor: card, fontSize: 13.5, lineHeight: 1.45, color: text }}>
                    {tip.text}
                </div>
            ))}
        </div>
    )
}

const ANALYSIS_TABS = ["Coverage", "Stats", "Summary", "Tips"]

function TeamAnalysis({ dex, members }) {
    const [tab, setTab] = useState(ANALYSIS_TABS[0])
    const team = members.map((m) => ({ p: dex.bySlug.get(m.slug), build: m.build || {} })).filter((x) => x.p)
    const abilityOf = ({ p, build }) => dex.abilities[chosenAbility(p, dex, build)]?.slug
    const defending = team.map((x) => defensiveMatchupsWith(x.p.types, abilityOf(x)))
    const attackTypes = team.map(({ p, build }) => {
        const ability = abilityOf({ p, build })
        const types = (build.moves || [])
            .map((slug) => dex.moves.find((m) => m.slug === slug))
            .filter((m) => m && m.cat !== "status" && m.power)
            .map((m) => moveTypeWith(ability, m))
        return [...new Set(types)]
    })
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <OstrichTabBar {...tabBarProps} tabs={ANALYSIS_TABS.map((t) => ({ title: t, onClick: () => setTab(t) }))} value={tab} />
            {tab === "Stats" && (
                <>
                    <TeamStats team={team.map((x) => x.p)} roles={teamRoles(dex, team)} statsOf={builtStatsOf(team)} />
                    <TeamRoles dex={dex} team={team} />
                </>
            )}
            {tab === "Tips" && <TeamTips tips={teamTips(dex, team)} />}
            {tab === "Coverage" && (
                <>
                    <TypeCountGrid title="Weaknesses" tone="bad" countFor={(t) => team.filter((x, i) => defending[i][t] > 1).map((x) => x.p)} />
                    <TypeCountGrid title="Coverage" tone="good" countFor={(t) => team.filter((x, i) => attackTypes[i].some((a) => defensiveMatchups([t])[a] > 1)).map((x) => x.p)} />
                </>
            )}
        </div>
    )
}

// One team member: sprite, name, types, and its saved build
const FLIP_ICON = "/assets/boughtIcons/033-repeat.svg"

function Member({ dex, member, onRemove, onOpen, onSwitch, onTest }) {
    const [flipped, setFlipped] = useState(false)   // the back shows its stats
    const p = dex.bySlug.get(member.slug)
    const build = member.build || {}
    const ability = p ? dex.abilities.find((a) => a.slug === build.ability) || dex.abilities[p.abilities[0]?.[0]] : null
    const item = build.item && !p?.isMega ? dex.itemById.get(build.item) : null
    const moves = (build.moves || []).map((slug) => dex.moves.find((m) => m.slug === slug)?.name).filter(Boolean)
    const name = p ? displayName(p) : member.slug
    const row = (label, value) => (
        <>
            <span style={{ color: muted, fontWeight: 700 }}>{label}</span>
            <span>{value}</span>
        </>
    )
    // Buttons on the card work on their own without opening the card
    const own = { onClick: (e) => e.stopPropagation(), onKeyDown: (e) => e.stopPropagation() }
    const face = { gridArea: "1 / 1", display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: 10, border: `1px solid ${line}`, backgroundColor: card, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }

    // Sprite, name and types, then flip and remove. On both sides so the card can be flipped back.
    const header = (
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {p && <img src={spriteUrl(p)} alt="" width={56} height={56} loading="lazy" style={{ imageRendering: "pixelated", flexShrink: 0 }} />}
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontWeight: 700, fontSize: 15, color: text }}>{name}</span>
                {p && <Types types={p.types} small />}
            </div>
            <span {...own} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 2 }}>
                {p && (
                    <OstrichButton
                        {...buttonProps("ghost", { padding: "3px 5px" })}
                        imgSrc={FLIP_ICON}
                        imgOnly
                        imgAlt=""
                        imageStyle={{ width: 16, height: 16, display: "block" }}
                        aria-label={flipped ? `Show ${name}'s build` : `Show ${name}'s stats`}
                        aria-pressed={flipped}
                        onClick={() => setFlipped((f) => !f)}
                    />
                )}
                <OstrichButton
                    {...buttonProps("ghost", { padding: "0 6px", fontSize: 15 })}
                    label="×"
                    aria-label={`Remove ${name} from the team`}
                    onClick={onRemove}
                />
            </span>
        </div>
    )

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div
                role={p ? "button" : undefined}
                tabIndex={p ? 0 : undefined}
                aria-label={p ? `Open ${name}` : undefined}
                onClick={() => p && onOpen()}
                onKeyDown={(e) => e.target === e.currentTarget && e.key === "Enter" && p && onOpen()}
                style={{ perspective: 900, cursor: p ? "pointer" : "default" }}
            >
                {/* Both faces share one grid cell, so the card is as tall as the taller side */}
                <div style={{ display: "grid", transformStyle: "preserve-3d", transition: "transform 0.45s ease", transform: flipped ? "rotateY(180deg)" : "none" }}>
                    {/* Front: the build */}
                    <div style={face} aria-hidden={flipped}>
                        {header}
                        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 10, rowGap: 2, fontSize: 12.5, lineHeight: 1.4, fontFamily: font }}>
                            {row("Ability", ability?.name || "—")}
                            {row("Item", item?.name || "—")}
                            {row("Nature", build.nature || NEUTRAL_NATURE)}
                            {row("Moves", moves.length ? moves.join(", ") : "—")}
                        </div>
                        {p && (
                            <div {...own} style={{ cursor: "default" }}>
                                <FormSwitcher dex={dex} pokemon={p} onSwitch={onSwitch} battleOnly />
                            </div>
                        )}
                    </div>
                    {/* Back: its stats */}
                    <div style={{ ...face, transform: "rotateY(180deg)" }} aria-hidden={!flipped}>
                        {header}
                        {p && <MemberStats p={p} build={build} />}
                    </div>
                </div>
            </div>
            {/* Under the card: test this Pokémon, with its build, in the Test Space */}
            {p && (
                <OstrichButton
                    {...buttonProps("light", { width: "100%", height: 36, minHeight: 0, padding: "0 12px", fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" })}
                    label="Bring to Test Space"
                    aria-label={`Bring ${name} to the Test Space`}
                    onClick={onTest}
                />
            )}
        </div>
    )
}

// A team member's Lv. 50 Champions stats from its stat points and nature: value, bar, and the points behind it
function MemberStats({ p, build }) {
    const nature = build.nature || NEUTRAL_NATURE
    const sp = build.sp || [0, 0, 0, 0, 0, 0]
    const stats = championsStats(p.base, sp, nature)
    const effect = getNature(nature)   // { up, down } stat indexes, null for neutral natures
    return (
        <div style={{ display: "grid", gridTemplateColumns: "auto 34px 1fr auto", alignItems: "center", columnGap: 8, rowGap: 4, fontSize: 12.5, fontFamily: font }}>
            {STAT_SHORT.map((label, i) => {
                const tone = effect.up === i ? "#17804a" : effect.down === i ? "#a3172a" : text
                return (
                    <React.Fragment key={label}>
                        <span style={{ color: muted, fontWeight: 700 }}>{label}</span>
                        <span style={{ textAlign: "right", fontWeight: 700, color: tone, fontVariantNumeric: "tabular-nums" }}>{stats[i]}</span>
                        <StatBar value={stats[i]} max={250} height={6} />
                        <span style={{ minWidth: 34, textAlign: "right", color: muted, fontVariantNumeric: "tabular-nums" }}>{sp[i] ? `${sp[i]} SP` : ""}</span>
                    </React.Fragment>
                )
            })}
        </div>
    )
}
