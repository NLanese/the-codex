import React from "react";
import { OstrichButton } from "@ostrich_development/ostrich-components";
import { buttonProps, cardStyle, SectionHeading, Types, card, line, muted, text, font } from "./pokedexTheme";
import { displayName, spriteUrl } from "../../constants/projects/pokedex/dexData";
import { natureLabel, NEUTRAL_NATURE } from "../../constants/projects/pokedex/statMath";
import { TEAM_SIZE } from "../../constants/projects/pokedex/teams";

// The Team Collector tab: every saved team, each with its members.
// onDeleteTeam(teamId)   onRemoveMember(teamId, memberIndex)   onOpen(slug) opens a Pokémon's details
export default function TeamCollector({ dex, teams, onDeleteTeam, onRemoveMember, onOpen }) {
    if (!teams.length) {
        return (
            <div style={{ ...cardStyle, padding: 30, textAlign: "center", color: muted, fontSize: 15 }}>
                No teams yet.
            </div>
        )
    }
    return (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
            {teams.map((team) => (
                <div key={team.id} style={{ ...cardStyle, padding: 18 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
                        <SectionHeading>{team.name}</SectionHeading>
                        <span style={{ fontSize: 13, color: muted }}>{team.members.length}/{TEAM_SIZE}</span>
                        <span style={{ flex: 1 }} />
                        <OstrichButton {...buttonProps("light", { padding: "5px 12px", fontSize: 13 })} label="Delete team" aria-label={`Delete ${team.name}`} onClick={() => onDeleteTeam(team.id)} />
                    </div>
                    {team.members.length ? (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 10 }}>
                            {team.members.map((member, i) => (
                                <Member key={`${member.slug}-${i}`} dex={dex} member={member} onRemove={() => onRemoveMember(team.id, i)} onOpen={onOpen} />
                            ))}
                        </div>
                    ) : (
                        <div style={{ fontSize: 13, color: muted }}>This team is empty.</div>
                    )}
                </div>
            ))}
        </div>
    )
}

// One team member: sprite, name, types, and its saved build
function Member({ dex, member, onRemove, onOpen }) {
    const p = dex.bySlug.get(member.slug)
    const build = member.build || {}
    const ability = p ? dex.abilities.find((a) => a.slug === build.ability) || dex.abilities[p.abilities[0]?.[0]] : null
    const item = build.item && !p?.isMega ? dex.itemById.get(build.item) : null
    const moves = (build.moves || []).map((slug) => dex.moves.find((m) => m.slug === slug)?.name).filter(Boolean)
    const row = (label, value) => (
        <>
            <span style={{ color: muted, fontWeight: 700 }}>{label}</span>
            <span>{value}</span>
        </>
    )
    return (
        <div style={{ display: "flex", gap: 10, padding: 10, borderRadius: 10, border: `1px solid ${line}`, backgroundColor: card, alignItems: "flex-start" }}>
            {p && <img src={spriteUrl(p)} alt="" width={56} height={56} loading="lazy" style={{ imageRendering: "pixelated", flexShrink: 0 }} />}
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span
                        role="button"
                        tabIndex={0}
                        onClick={() => p && onOpen(p.slug)}
                        onKeyDown={(e) => e.key === "Enter" && p && onOpen(p.slug)}
                        style={{ fontWeight: 700, fontSize: 15, color: text, cursor: p ? "pointer" : "default" }}
                    >
                        {p ? displayName(p) : member.slug}
                    </span>
                    {p && <Types types={p.types} small />}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 10, rowGap: 2, fontSize: 12.5, lineHeight: 1.4, marginTop: 6, fontFamily: font }}>
                    {row("Ability", ability?.name || "—")}
                    {row("Item", item?.name || "—")}
                    {row("Nature", natureLabel(build.nature || NEUTRAL_NATURE))}
                    {row("Moves", moves.length ? moves.join(", ") : "—")}
                </div>
            </div>
            <OstrichButton
                {...buttonProps("ghost", { padding: "0 6px", fontSize: 15 })}
                label="×"
                aria-label={`Remove ${p ? displayName(p) : member.slug} from the team`}
                onClick={onRemove}
            />
        </div>
    )
}
