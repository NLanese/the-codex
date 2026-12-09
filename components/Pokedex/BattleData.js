import React, { useEffect, useMemo, useState } from "react";
import { OstrichButton, OstrichTabBar } from "@ostrich_development/ostrich-components";
import {
    buttonProps, tabBarProps, cardStyle, SectionHeading, SectionLabel, Types, TypeBadge, StatBar,
    ink, line, muted, text, wash, card, violet, font,
} from "./pokedexTheme";
import SearchPicker from "./SearchPicker";
import { displayName, spriteUrl } from "../../constants/projects/pokedex/dexData";
import { STAT_SHORT } from "../../constants/projects/pokedex/statMath";
import { BATTLE_DATA_URL, BATTLE_FORMATS, prepareBattleFormat, slugify } from "../../constants/projects/pokedex/battleData";

const PAGE_SIZE = 40
const SPREADS_SHOWN = 5

const formatDate = (iso) => iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : ""

// The Battle Data tab: the newest Pokémon Champions ranked season's usage, Singles or Doubles.
// onOpen(slug) opens a Pokémon in the details modal.
export default function BattleData({ dex, onOpen, isMobile }) {
    const [data, setData] = useState(null)
    const [loadError, setLoadError] = useState(null)
    const [format, setFormat] = useState("Doubles")
    const [query, setQuery] = useState("")
    const [shown, setShown] = useState(PAGE_SIZE)
    const [openRank, setOpenRank] = useState(null)   // one Pokémon expanded at a time

    useEffect(() => {
        fetch(BATTLE_DATA_URL)
            .then((r) => {
                if (!r.ok) throw new Error(`HTTP ${r.status}`)
                return r.json()
            })
            .then(setData)
            .catch((e) => setLoadError(e.message))
    }, [])

    const season = useMemo(() => data && prepareBattleFormat(dex, data[format.toLowerCase()]), [data, dex, format])
    const moveBySlug = useMemo(() => new Map(dex.moves.map((m) => [m.slug, m])), [dex])

    // Changing format or search starts the list over
    useEffect(() => {
        setShown(PAGE_SIZE)
        setOpenRank(null)
    }, [format, query])

    const rows = useMemo(() => {
        if (!season) return []
        const q = query.trim().toLowerCase()
        if (!q) return season.pokemon
        return season.pokemon.filter((e) => e.name.toLowerCase().includes(q) || (e.p && displayName(e.p).toLowerCase().includes(q)))
    }, [season, query])

    // Jump to another Pokémon in this list (from a teammate chip)
    const showRank = (rank) => {
        setQuery("")
        setShown((n) => Math.max(n, rank + 5))
        setOpenRank(rank)
        setTimeout(() => document.getElementById(`battle-${rank}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50)
    }

    if (loadError) {
        return (
            <div style={{ ...cardStyle, padding: 24, fontFamily: font, color: text }}>
                <p style={{ marginTop: 0, color: muted }}>Couldn't load <code>{BATTLE_DATA_URL}</code> ({loadError}). Build it with:</p>
                <pre style={{ backgroundColor: wash, padding: 12, borderRadius: 10, overflowX: "auto" }}>node scripts/pokedex/syncBattleData.mjs</pre>
            </div>
        )
    }
    if (!season) return <div style={{ ...cardStyle, padding: 30, textAlign: "center", color: muted, fontFamily: font }}>Loading battle data...</div>

    return (
        <div style={{ ...cardStyle, padding: isMobile ? 12 : 18, fontFamily: font, color: text }}>
            {/* Season, format, search */}
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginBottom: 12 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 4, marginRight: "auto" }}>
                    <SectionHeading>{season.title}</SectionHeading>
                    <span style={{ fontSize: 13, color: muted }}>
                        Regulation {season.regulation} · Updated {formatDate(season.updated)} · Data from{" "}
                        <a href={`${data.url}/${format.toLowerCase()}/`} target="_blank" rel="noreferrer" style={{ color: violet }}>{data.source}</a>
                    </span>
                </div>
                <SearchPicker options={[]} onQuery={setQuery} placeholder="Search..." style={{ flex: "0 1 220px", minWidth: 160 }} />
                <OstrichTabBar
                    {...tabBarProps}
                    tabs={BATTLE_FORMATS.map((f) => ({ title: f, onClick: () => setFormat(f) }))}
                    value={format}
                />
            </div>

            {/* Ranking */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {rows.slice(0, shown).map((e) => (
                    <BattleRow
                        key={e.rank}
                        entry={e}
                        open={openRank === e.rank}
                        onToggle={() => setOpenRank((r) => (r === e.rank ? null : e.rank))}
                        onOpen={onOpen}
                        onShowRank={showRank}
                        rankOf={(p) => season.pokemon.find((x) => x.p && p && x.p.slug === p.slug)?.rank}
                        moveBySlug={moveBySlug}
                        isMobile={isMobile}
                    />
                ))}
                {!rows.length && <div style={{ padding: 20, textAlign: "center", color: muted }}>No Pokémon match.</div>}
            </div>
            {rows.length > shown && (
                <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
                    <OstrichButton {...buttonProps("light")} label={`Show more (${rows.length - shown} left)`} onClick={() => setShown((n) => n + PAGE_SIZE)} />
                </div>
            )}
        </div>
    )
}

// One ranked Pokémon: a summary line, and its full data when opened
function BattleRow({ entry: e, open, onToggle, onOpen, onShowRank, rankOf, moveBySlug, isMobile }) {
    const p = e.p
    const name = p ? displayName(p) : e.name
    const types = p ? p.types : e.types.map((t) => t.toLowerCase())
    return (
        <div id={`battle-${e.rank}`} style={{ border: `1px solid ${line}`, borderRadius: 10, backgroundColor: card, scrollMarginTop: 90 }}>
            <div
                role="button"
                tabIndex={0}
                aria-expanded={open}
                onClick={onToggle}
                onKeyDown={(ev) => ev.key === "Enter" && onToggle()}
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 10px", cursor: "pointer" }}
            >
                <span style={{ width: 38, flexShrink: 0, fontWeight: 800, fontSize: 15, color: ink }}>#{e.rank}</span>
                {p ? <img src={spriteUrl(p)} alt="" width={40} height={40} loading="lazy" style={{ imageRendering: "pixelated", flexShrink: 0 }} /> : <span style={{ width: 40 }} />}
                <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0, flex: isMobile ? 1 : "0 0 220px" }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{name}</span>
                    <Types types={types} small />
                </div>
                {!isMobile && (
                    <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {e.moves.slice(0, 4).map(([m]) => m).join(" · ")}
                    </span>
                )}
                {!isMobile && e.items[0] && (
                    <span style={{ flex: "0 0 150px", fontSize: 13, color: text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.items[0][0]}</span>
                )}
                <span aria-hidden style={{ color: muted, fontSize: 14, transform: open ? "rotate(180deg)" : "none", transition: "transform 150ms" }}>▾</span>
            </div>

            {open && (
                <div style={{ padding: "4px 12px 12px", borderTop: `1px solid ${line}` }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "4px 22px" }}>
                        <UsageList title="Moves" rows={e.moves} badge={(row) => {
                            const m = moveBySlug.get(row[2] || slugify(row[0]))
                            return m ? <TypeBadge type={m.type} small /> : null
                        }} />
                        <div>
                            <UsageList title="Abilities" rows={e.abilities} />
                            <UsageList title="Held Items" rows={e.items} />
                        </div>
                        <div>
                            <UsageList title="Natures" rows={e.natures} />
                            <SectionLabel>Teammates</SectionLabel>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                {e.mates.map((m) => {
                                    const rank = rankOf(m.p)
                                    return (
                                        <button
                                            key={m.name}
                                            type="button"
                                            onClick={() => rank && onShowRank(rank)}
                                            disabled={!rank}
                                            title={m.p ? displayName(m.p) : m.name}
                                            style={{
                                                display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px 2px 2px",
                                                border: `1px solid ${line}`, borderRadius: 8, backgroundColor: wash, fontFamily: font,
                                                fontSize: 12.5, color: text, cursor: rank ? "pointer" : "default",
                                            }}
                                        >
                                            {m.p && <img src={spriteUrl(m.p)} alt="" width={28} height={28} loading="lazy" style={{ imageRendering: "pixelated" }} />}
                                            {m.p ? displayName(m.p) : m.name}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>
                    </div>

                    {e.spreads.length > 0 && <Spreads spreads={e.spreads.slice(0, SPREADS_SHOWN)} />}

                    {p && (
                        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
                            <OstrichButton {...buttonProps("dark")} label="Open in Pokédex" onClick={() => onOpen(p.slug)} />
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

// A named list of [name, %] rows with bars
function UsageList({ title, rows, badge }) {
    if (!rows.length) return null
    return (
        <div>
            <SectionLabel>{title}</SectionLabel>
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {rows.map((row) => (
                    <div key={row[0]} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 70px 46px", alignItems: "center", gap: 8, fontSize: 13 }}>
                        <span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={row[0]}>{row[0]}</span>
                            {badge?.(row)}
                        </span>
                        <StatBar value={row[1]} max={100} height={7} />
                        <span style={{ textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{row[1].toFixed(1)}%</span>
                    </div>
                ))}
            </div>
        </div>
    )
}

// The most used stat point spreads
function Spreads({ spreads }) {
    const cell = { padding: "4px 8px", textAlign: "center", fontVariantNumeric: "tabular-nums" }
    return (
        <div>
            <SectionLabel>Stat Points</SectionLabel>
            <div style={{ overflowX: "auto" }}>
                <table style={{ borderCollapse: "collapse", fontSize: 13, minWidth: 360 }}>
                    <thead>
                        <tr style={{ color: muted }}>
                            <th style={{ ...cell, textAlign: "left" }}>Use</th>
                            {STAT_SHORT.map((s) => <th key={s} style={cell}>{s}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {spreads.map(([use, sp], i) => (
                            <tr key={i} style={{ borderTop: `1px solid ${line}` }}>
                                <td style={{ ...cell, textAlign: "left", fontWeight: 700 }}>{use.toFixed(1)}%</td>
                                {sp.map((v, j) => <td key={j} style={{ ...cell, color: v ? text : "#b9bfd3" }}>{v || "·"}</td>)}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    )
}
