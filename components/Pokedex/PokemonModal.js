import React, { useMemo, useState } from "react";
import ReactModal from "react-modal";
import { OstrichButton, OstrichTabBar, FormText } from "@ostrich_development/ostrich-components";

import StatPlanner, { NaturePicker } from "./StatPlanner";
import {
    buttonProps, tabBarProps, Types, TypeBadge, StatBar,
    ink, lime, limeDeep, muted, text, line, wash, card, boost, cut, font, STAT_COLORS,
} from "./pokedexTheme";
import {
    spriteUrl, dexLabel, displayName, METHODS, capitalize, sum, splitShared,
} from "../../constants/projects/pokedex/dexData";
import {
    STAT_LABELS, NEUTRAL_NATURE, naturedStats, championsMaxStats, championsMinStats, championsStats, getNature,
} from "../../constants/projects/pokedex/statMath";

export const MAX_OPEN = 3
export const DEFAULT_BUILD = { nature: NEUTRAL_NATURE, sp: [0, 0, 0, 0, 0, 0] }

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]
const BEST = limeDeep

// Highest value in a row, only when there's something to compare against
const bestOf = (vals) => (vals.length > 1 ? Math.max(...vals) : null)

// One section of the modal: a heading across every column, then one cell per Pokémon
// (no title: just the divider, for sections that title themselves)
function Section({ title, right, children }) {
    return (
        <>
            <div style={{
                gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
                padding: title || right ? "14px 0 8px" : "6px 0 0", borderTop: `1px solid ${line}`, marginTop: 6,
            }}>
                {title && <span style={{ fontSize: 15, fontWeight: 800, color: ink }}>{title}</span>}
                {right}
            </div>
            {React.Children.map(children, (c) => <div style={{ minWidth: 0 }}>{c}</div>)}
        </>
    )
}

// A list of stat rows with bars; `highlight[i]` marks the best value in that row
function StatRows({ values, max, colorFor, highlight, total, highlightTotal }) {
    return (
        <div style={{ display: "grid", gridTemplateColumns: "58px 36px 1fr", alignItems: "center", columnGap: 8, rowGap: 5 }}>
            {values.map((v, i) => (
                <React.Fragment key={i}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: colorFor ? colorFor(i) : text }}>{STAT_LABELS[i]}</span>
                    <span style={{ fontSize: 14, textAlign: "right", fontWeight: highlight?.[i] ? 800 : 600, color: highlight?.[i] ? BEST : text, fontVariantNumeric: "tabular-nums" }}>{v}</span>
                    <StatBar value={v} max={max} color={STAT_COLORS[i]} />
                </React.Fragment>
            ))}
            <span style={{ fontSize: 13, fontWeight: 800, paddingTop: 4 }}>Total</span>
            <span style={{ fontSize: 15, textAlign: "right", fontWeight: 800, paddingTop: 4, color: highlightTotal ? BEST : text }}>{total}</span>
            <span />
        </div>
    )
}

// Evolution line as a vertical list; the open Pokémon is highlighted and the rest can be added
function EvoLine({ node, current, dex, onOpen, depth = 0 }) {
    const main = dex.mainByDex.get(node.s)
    const isCurrent = node.s === current
    return (
        <>
            <div style={{ display: "flex", alignItems: "center", gap: 6, paddingLeft: depth * 16, marginBottom: 4 }}>
                {depth > 0 && <span style={{ fontSize: 11, color: muted, minWidth: 0, maxWidth: 110 }}>↳ {node.how || "Evolves"}</span>}
                <OstrichButton
                    {...buttonProps(isCurrent ? "dark" : "light", { padding: "3px 10px 3px 4px", fontSize: 13 })}
                    imgSrc={main ? spriteUrl(main) : undefined}
                    imgAlt=""
                    imageStyle={{ width: 34, height: 34, imageRendering: "pixelated" }}
                    contentStyle={{ display: "flex", alignItems: "center", gap: 4 }}
                    label={node.n}
                    onClick={() => main && !isCurrent && onOpen(main.slug)}
                />
            </div>
            {node.to.map((child) => (
                <EvoLine key={child.s} node={child} current={current} dex={dex} onOpen={onOpen} depth={depth + 1} />
            ))}
        </>
    )
}

function GamesByGen({ games, versions, shared }) {
    const groups = new Map()
    games.forEach((g) => {
        const v = versions[g]
        if (!v) return
        const gen = v.gen || 0
        if (!groups.has(gen)) groups.set(gen, [])
        groups.get(gen).push(v)
    })
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {[...groups.entries()].sort((a, b) => a[0] - b[0]).map(([gen, list]) => (
                <div key={gen} style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontSize: 12, color: muted, width: 52 }}>{gen ? `Gen ${ROMAN[gen] || gen}` : "Other"}</span>
                    {list.map((v) => {
                        const strong = shared ? shared.has(v.index) : true
                        return (
                            <span key={v.id} style={{
                                fontSize: 12, padding: "2px 8px", borderRadius: 999,
                                backgroundColor: strong ? ink : wash, color: strong ? "white" : muted, border: `1px solid ${strong ? ink : line}`,
                            }}>
                                {v.label}
                            </span>
                        )
                    })}
                </div>
            ))}
        </div>
    )
}

function MoveTable({ rows }) {
    if (!rows.length) return <div style={{ fontSize: 13, color: muted, padding: "8px 0" }}>No moves match.</div>
    return (
        <div style={{ maxHeight: 360, overflowY: "auto", border: `1px solid ${line}`, borderRadius: 10, backgroundColor: card }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
                <thead>
                    <tr>
                        {["Move", "Type", "Pow.", "Acc.", "Effect"].map((h, i) => (
                            <th key={h} style={{ position: "sticky", top: 0, zIndex: 1, backgroundColor: wash, padding: "6px 8px", textAlign: i === 2 || i === 3 ? "right" : "left", fontSize: 12, color: muted }}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((m) => (
                        <tr key={m.idx} style={{ borderTop: `1px solid ${line}`, verticalAlign: "top" }} title={`${capitalize(m.cat || "")}${m.pp ? ` · ${m.pp} PP` : ""}`}>
                            <td style={{ padding: "5px 8px", fontWeight: 600 }}>{m.name}</td>
                            <td style={{ padding: "5px 8px" }}>{m.type ? <TypeBadge type={m.type} small /> : "—"}</td>
                            <td style={{ padding: "5px 8px", textAlign: "right" }}>{m.power ?? "—"}</td>
                            <td style={{ padding: "5px 8px", textAlign: "right", whiteSpace: "nowrap" }}>{m.acc ? `${m.acc}%` : "—"}</td>
                            <td style={{ padding: "5px 8px", fontSize: 12, color: muted, lineHeight: 1.35, minWidth: 140 }}>{m.effect || "—"}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

////////////////////
// Pokémon modal //
////////////////////

export default function PokemonModal({
    isOpen, onClose, dex, slugs, onRemove, onClear, blocked, onDismissBlocked, builds, onBuild, onOpen, isMobile,
}) {
    const list = slugs.map((s) => dex.bySlug.get(s)).filter(Boolean)
    const [natures, setNatures] = useState({})
    const [level, setLevel] = useState(50)
    const [moveQuery, setMoveQuery] = useState("")
    const [moveMethod, setMoveMethod] = useState("All")
    const [moveScope, setMoveScope] = useState("All moves")

    const natureOf = (slug) => natures[slug] || NEUTRAL_NATURE
    const buildOf = (slug) => builds[slug] || DEFAULT_BUILD
    const blockedPokemon = blocked ? dex.bySlug.get(blocked) : null

    // Rows for every comparison
    const natured = list.map((p) => naturedStats(p.base, natureOf(p.slug), level))
    const minC = list.map((p) => championsMinStats(p.base))
    const maxC = list.map((p) => championsMaxStats(p.base))
    const builtStats = list.map((p) => championsStats(p.base, buildOf(p.slug).sp, buildOf(p.slug).nature))
    const bestRow = (rows) => STAT_LABELS.map((_, i) => bestOf(rows.map((r) => r[i])))
    const bestTotal = (rows) => bestOf(rows.map(sum))

    const moves = useMemo(() => splitShared(list.map((p) => p.moveSet)), [slugs.join("|"), dex])
    const games = useMemo(() => splitShared(list.map((p) => p.gameSet)), [slugs.join("|"), dex])
    const sharedGames = list.length > 1 ? new Set(games.shared) : null

    function movesFor(p, column) {
        const bit = METHODS.find((m) => m.label === moveMethod)?.bit || 0
        const q = moveQuery.trim().toLowerCase()
        let ids = null
        if (list.length > 1 && moveScope === "Shared by all") ids = new Set(moves.shared)
        if (list.length > 1 && moveScope === "Only this one") ids = new Set(moves.only[column])
        return p.moves
            .filter(([idx]) => !ids || ids.has(idx))
            .map(([idx, bits, lvl]) => ({ ...dex.moves[idx], idx, bits, level: lvl }))
            .filter((m) => m.name && (!bit || m.bits & bit) && (!q || m.name.toLowerCase().includes(q) || (m.type || "").includes(q)))
            .sort((a, b) => a.name.localeCompare(b.name))
    }

    const columns = `repeat(${Math.max(list.length, 1)}, minmax(${isMobile ? 280 : 300}px, 1fr))`

    return (
        <ReactModal
            isOpen={isOpen}
            onRequestClose={onClose}
            shouldCloseOnOverlayClick={true}
            style={{
                overlay: { zIndex: 9999, backgroundColor: "rgba(17, 1, 59, 0.75)" },
                content: {
                    inset: isMobile ? "3% 2%" : "4% 5%", padding: isMobile ? 12 : 20,
                    backgroundColor: wash, border: `1px solid ${line}`, borderRadius: 16,
                    display: "flex", flexDirection: "column", fontFamily: font, color: text,
                },
            }}
        >
            {/* Title row */}
            <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
                <h2 style={{ margin: 0, color: ink, fontSize: isMobile ? 19 : 23, fontWeight: 800 }}>
                    {list.length === 1 ? displayName(list[0]) : `Comparing ${list.length} Pokémon`}
                </h2>
                <span style={{ fontSize: 13, color: muted }}>{list.length} of {MAX_OPEN} open · click another Pokémon in the list to add it</span>
                <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                    {list.length > 1 && <OstrichButton {...buttonProps("ghost")} label="Remove all" onClick={onClear} />}
                    <OstrichButton {...buttonProps("light")} label="Close" onClick={onClose} />
                </span>
            </div>

            {blockedPokemon && (
                <div style={{
                    flexShrink: 0, display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", marginBottom: 10,
                    borderRadius: 10, backgroundColor: "#fff4e5", border: "1px solid #f3c27a", fontSize: 14,
                }}>
                    <span style={{ flex: 1 }}>
                        Only {MAX_OPEN} fit at once. Remove one with ✕ to add <b>{displayName(blockedPokemon)}</b>.
                    </span>
                    <OstrichButton {...buttonProps("ghost", { fontSize: 13 })} label="Dismiss" onClick={onDismissBlocked} />
                </div>
            )}

            {/* Columns */}
            <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
                <div style={{ display: "grid", gridTemplateColumns: columns, columnGap: 18, alignItems: "start", paddingBottom: 10 }}>

                    {/* Header per Pokémon */}
                    {list.map((p) => (
                        <div key={p.slug} style={{ position: "relative", backgroundColor: card, border: `1px solid ${line}`, borderRadius: 14, padding: 12, display: "flex", gap: 12, alignItems: "center" }}>
                            <img src={spriteUrl(p, true)} alt="" width={96} height={96} style={{ objectFit: "contain", flexShrink: 0 }} />
                            <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 12, color: muted }}>
                                    {dexLabel(p.dex)}{p.gen ? ` · Gen ${ROMAN[p.gen] || p.gen}` : ""}
                                </div>
                                <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.15 }}>{p.name}</div>
                                {p.form && <div style={{ fontSize: 13, color: muted }}>{p.form}</div>}
                                <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                                    <Types types={p.types} small />
                                    {p.tags.map((t) => <span key={t} style={{ fontSize: 11, color: muted, border: `1px solid ${line}`, borderRadius: 6, padding: "1px 6px" }}>{capitalize(t)}</span>)}
                                </div>
                            </div>
                            <OstrichButton
                                {...buttonProps("ghost", { position: "absolute", top: 6, right: 6, padding: "2px 8px", fontSize: 16 })}
                                label="✕"
                                aria-label={`Remove ${displayName(p)}`}
                                onClick={() => onRemove(p.slug)}
                            />
                        </div>
                    ))}

                    <Section
                        title="Natured stats"
                        right={
                            <OstrichTabBar
                                {...tabBarProps}
                                tabs={["Lv. 50", "Lv. 100"]}
                                value={`Lv. ${level}`}
                                startingTabByTitle={`Lv. ${level}`}
                                onTabClick={(t) => setLevel(t === "Lv. 100" ? 100 : 50)}
                                style={{ ...tabBarProps.style, width: 160 }}
                                aria-label="Level"
                            />
                        }
                    >
                        {list.map((p, c) => {
                            const n = getNature(natureOf(p.slug))
                            return (
                                <div key={p.slug}>
                                    <NaturePicker value={natureOf(p.slug)} onChange={(name) => setNatures((all) => ({ ...all, [p.slug]: name }))} style={{ marginBottom: 8, width: "100%" }} />
                                    <StatRows
                                        values={natured[c]} max={level === 100 ? 700 : 400}
                                        colorFor={(i) => (i === n.up ? boost : i === n.down ? cut : text)}
                                        highlight={bestRow(natured).map((b, i) => b !== null && natured[c][i] === b)}
                                        total={sum(natured[c])} highlightTotal={bestTotal(natured) === sum(natured[c])}
                                    />
                                    <div style={{ fontSize: 12, color: muted, marginTop: 6 }}>Perfect IVs, no training.</div>
                                </div>
                            )
                        })}
                    </Section>

                    <Section title="Pokémon Champions min – max">
                        {list.map((p, c) => {
                            const top = bestRow(maxC)
                            return (
                                <div key={p.slug}>
                                    <div style={{ display: "grid", gridTemplateColumns: "58px 1fr", rowGap: 5, columnGap: 8, fontSize: 14 }}>
                                        {STAT_LABELS.map((label, i) => (
                                            <React.Fragment key={label}>
                                                <span style={{ fontSize: 13, fontWeight: 700 }}>{label}</span>
                                                <span style={{ fontVariantNumeric: "tabular-nums" }}>
                                                    <span style={{ color: muted }}>{minC[c][i]} – </span>
                                                    <b style={{ color: top[i] !== null && maxC[c][i] === top[i] ? BEST : text }}>{maxC[c][i]}</b>
                                                </span>
                                            </React.Fragment>
                                        ))}
                                    </div>
                                    <div style={{ fontSize: 12, color: muted, marginTop: 6, lineHeight: 1.4 }}>
                                        Max: 32 Stat Points and a nature that boosts it. Min: none, and a nature that lowers it.
                                    </div>
                                </div>
                            )
                        })}
                    </Section>

                    <Section>
                        {list.map((p, c) => (
                            <div key={p.slug}>
                                <StatPlanner base={p.base} build={buildOf(p.slug)} onChange={(b) => onBuild(p.slug, b)} />
                                {list.length > 1 && (
                                    <div style={{ fontSize: 13, marginTop: 8 }}>
                                        Total <b style={{ color: bestTotal(builtStats) === sum(builtStats[c]) ? BEST : text }}>{sum(builtStats[c])}</b>
                                    </div>
                                )}
                            </div>
                        ))}
                    </Section>

                    <Section title="Abilities">
                        {list.map((p) => (
                            <div key={p.slug} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {p.abilities.map(([a, hidden]) => (
                                    <div key={a}>
                                        <span style={{ fontWeight: 700, fontSize: 14 }}>{dex.abilities[a]?.name}</span>
                                        {hidden ? <span style={{ marginLeft: 6, fontSize: 11, padding: "1px 6px", borderRadius: 6, backgroundColor: ink, color: lime }}>Hidden</span> : null}
                                        <div style={{ fontSize: 13, color: muted, lineHeight: 1.4 }}>{dex.abilities[a]?.effect || "No description yet."}</div>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </Section>

                    <Section title="Evolution">
                        {list.map((p) => (
                            <div key={p.slug}>
                                {p.evo.single || p.chain === null || p.chain === undefined ? (
                                    <span style={{ fontSize: 14, color: muted }}>Doesn't evolve</span>
                                ) : (
                                    <EvoLine node={dex.chains[p.chain]} current={p.dex} dex={dex} onOpen={onOpen} />
                                )}
                            </div>
                        ))}
                    </Section>

                    <Section title="Games" right={sharedGames && <span style={{ fontSize: 12, color: muted }}>Dark = every Pokémon here is in that game</span>}>
                        {list.map((p) => (
                            <div key={p.slug}>
                                <div style={{ fontSize: 13, marginBottom: 6 }}><b>{p.games.length}</b> games</div>
                                {p.games.length ? <GamesByGen games={p.games} versions={dex.versions} shared={sharedGames} /> : <span style={{ fontSize: 13, color: muted }}>PokéAPI doesn't list any games yet.</span>}
                            </div>
                        ))}
                    </Section>

                    <Section
                        title="Moves"
                        right={
                            <span style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", flex: 1 }}>
                                <span style={{ flex: "1 1 180px", maxWidth: 260 }}>
                                    <FormText
                                        fieldObj={{ id: "moveSearch", type: "text", placeholder: "Search moves or types...", required: false }}
                                        currentValue={moveQuery}
                                        onChange={(u) => setMoveQuery(u.value)}
                                        style={{ boxShadow: "none", border: "none", padding: 0, margin: 0, backgroundColor: "transparent", width: "100%" }}
                                        inputStyle={{ fontFamily: font, fontSize: 13, border: `1px solid ${line}`, borderRadius: 8, padding: "6px 10px", width: "100%", boxSizing: "border-box", backgroundColor: card }}
                                    />
                                </span>
                                <OstrichTabBar
                                    {...tabBarProps}
                                    tabs={["All", ...METHODS.slice(0, 4).map((m) => m.label)]}
                                    value={moveMethod}
                                    startingTabByTitle={moveMethod}
                                    onTabClick={(t) => setMoveMethod(typeof t === "string" ? t : t.title)}
                                    aria-label="How the move is learned"
                                />
                                {list.length > 1 && (
                                    <OstrichTabBar
                                        {...tabBarProps}
                                        tabs={["All moves", "Shared by all", "Only this one"]}
                                        value={moveScope}
                                        startingTabByTitle={moveScope}
                                        onTabClick={(t) => setMoveScope(typeof t === "string" ? t : t.title)}
                                        aria-label="Which moves"
                                    />
                                )}
                            </span>
                        }
                    >
                        {list.map((p, c) => {
                            const rows = movesFor(p, c)
                            return (
                                <div key={p.slug}>
                                    <div style={{ fontSize: 13, marginBottom: 6 }}>
                                        <b>{p.moves.length}</b> moves total
                                        {list.length > 1 && <span style={{ color: muted }}> · {moves.shared.length} shared by all · {moves.only[c].length} only this one</span>}
                                        {p.borrowed ? <span style={{ color: muted }}> · same as its main form</span> : null}
                                    </div>
                                    <MoveTable rows={rows} />
                                </div>
                            )
                        })}
                    </Section>
                </div>
            </div>
        </ReactModal>
    )
}
