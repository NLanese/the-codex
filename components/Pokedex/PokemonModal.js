import React, { useEffect, useMemo, useState } from "react";
import ReactModal from "react-modal";
import useScrollLock from "./useScrollLock";
import { OstrichButton, OstrichTabBar, FormText, OstrichSelectionBox, OstrichDropDown } from "@ostrich_development/ostrich-components";

import StatPlanner, { NaturePicker } from "./StatPlanner";
import ItemPicker from "./ItemPicker";
import FormSwitcher, { MenuDropDown } from "./FormSwitcher";
import {
    buttonProps, tabBarProps, Types, TypeBadge, StatBar, SectionHeading, SectionLabel,
    ink, lime, limeDeep, muted, text, line, wash, card, boost, cut, font, STAT_COLORS,
} from "./pokedexTheme";
import {
    spriteUrl, dexLabel, displayName, methodLabels, capitalize, sum, splitShared, CHAMPIONS_MOVE_BIT,
    chosenAbility, chosenItem, MOVE_TAGS, moveTagList,
} from "../../constants/projects/pokedex/dexData";
import { defensiveMatchups, multiplierLabel } from "../../constants/projects/pokedex/typeChart";
import { damageSummary, WEATHERS, COUNTED_MOVES, parseCount } from "../../constants/projects/pokedex/damageCalc";
import { TEAM_SIZE, teamsWithRoomFor, createTeam, addToTeam } from "../../constants/projects/pokedex/teams";
import {
    STAT_LABELS, NEUTRAL_NATURE, naturedStats, championsMaxStats, championsStats, getNature,
} from "../../constants/projects/pokedex/statMath";

export const MAX_OPEN = 3
export const DEFAULT_BUILD = { nature: NEUTRAL_NATURE, sp: [0, 0, 0, 0, 0, 0], ability: null, item: null }

// Order moves are grouped by in the Moves section (types not listed go last, alphabetically)
export const MOVE_TYPE_ORDER = [
    "normal", "grass", "water", "fire", "electric", "flying", "rock", "ground", "ice",
    "bug", "poison", "fighting", "psychic", "dark", "steel", "dragon", "fairy", "ghost",
]
const typeRank = (type) => {
    const i = MOVE_TYPE_ORDER.indexOf(type)
    return i === -1 ? MOVE_TYPE_ORDER.length : i
}

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]
const BEST = limeDeep

// Highest value in a row, only when there's something to compare against
const bestOf = (vals) => (vals.length > 1 ? Math.max(...vals) : null)

// One section of the modal: a heading across every column, then one cell per Pokémon
// One Pokémon's cell in the comparison grid; a line separates each Pokémon from the one before it
const COLUMN_GAP = 18
function columnCell(i, count) {
    return {
        minWidth: 0,
        alignSelf: "stretch",
        paddingLeft: i > 0 ? COLUMN_GAP : 0,
        paddingRight: i < count - 1 ? COLUMN_GAP : 0,
        borderLeft: i > 0 ? "1px solid #cdd2e0" : "none",
    }
}

// (no title: just the divider, for sections that title themselves)
// spaceAbove: extra room above the section's divider
// columns: how many Pokémon columns, when the section has more than one row of cells
function Section({ title, right, children, spaceAbove = 0, columns }) {
    const cols = columns || React.Children.count(children)
    return (
        <>
            <div style={{
                gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
                padding: title || right ? "14px 0 8px" : "6px 0 0", borderTop: `1px solid ${line}`, marginTop: 6 + spaceAbove,
            }}>
                {title && <SectionHeading>{title}</SectionHeading>}
                {right}
            </div>
            {React.Children.map(children, (c, i) => <div style={columnCell(i % cols, cols)}>{c}</div>)}
        </>
    )
}

// A list of stat rows with bars; `highlight[i]` marks the best value in that row
// extra: an optional column on the right, { label, values, highlight } (used for Champions max)
function StatRows({ values, max, colorFor, highlight, total, highlightTotal, extra }) {
    return (
        <div style={{ display: "grid", gridTemplateColumns: extra ? "58px 36px 1fr 118px" : "58px 36px 1fr", alignItems: "center", columnGap: 8, rowGap: 5 }}>
            {extra && (
                <>
                    <span /><span /><span />
                    <span style={{ fontSize: 11, fontWeight: 700, color: muted, textAlign: "center", textTransform: "uppercase", letterSpacing: 0.3, whiteSpace: "nowrap" }}>{extra.label}</span>
                </>
            )}
            {values.map((v, i) => (
                <React.Fragment key={i}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: colorFor ? colorFor(i) : text }}>{STAT_LABELS[i]}</span>
                    <span style={{ fontSize: 14, textAlign: "right", fontWeight: highlight?.[i] ? 800 : 600, color: highlight?.[i] ? BEST : text, fontVariantNumeric: "tabular-nums" }}>{v}</span>
                    <StatBar value={v} max={max} color={STAT_COLORS[i]} />
                    {extra && (
                        <span style={{ fontSize: 14, textAlign: "center", fontWeight: 800, color: extra.highlight?.[i] ? BEST : text, fontVariantNumeric: "tabular-nums" }}>
                            {extra.values[i]}
                        </span>
                    )}
                </React.Fragment>
            ))}
            <span style={{ fontSize: 13, fontWeight: 800, paddingTop: 4 }}>Total</span>
            <span style={{ fontSize: 15, textAlign: "right", fontWeight: 800, paddingTop: 4, color: highlightTotal ? BEST : text }}>{total}</span>
            <span />
            {extra && <span />}
        </div>
    )
}

// One Pokémon in an evolution line (the open one is dark; clicking another adds it to the modal)
function EvoButton({ node, current, dex, onOpen }) {
    const main = dex.mainByDex.get(node.s)
    const isCurrent = node.s === current
    return (
        <OstrichButton
            {...buttonProps(isCurrent ? "dark" : "light", { padding: "3px 10px 3px 4px", fontSize: 13 })}
            imgSrc={main ? spriteUrl(main) : undefined}
            imgAlt=""
            imageStyle={{ width: 34, height: 34, imageRendering: "pixelated" }}
            contentStyle={{ display: "flex", alignItems: "center", gap: 4 }}
            label={node.n}
            onClick={() => main && !isCurrent && onOpen(main.slug)}
        />
    )
}

// Some methods list several options ("Level up at Eterna Forest / Pinwheel Forest / ...");
// show the first and keep the rest in the tooltip
const shortHow = (how) => (how || "Evolves").split(" / ")[0]

// Arrow between stages, with how it evolves written under it
function EvoArrow({ how }) {
    return (
        <span title={how} style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", flexShrink: 0, maxWidth: 120 }}>
            <span style={{ fontSize: 16, color: muted, lineHeight: 1 }}>→</span>
            {how && <span style={{ fontSize: 11, color: muted, textAlign: "center", lineHeight: 1.25 }}>{shortHow(how)}</span>}
        </span>
    )
}

// The rest of a line after `node`, all on one row. A branch (like Eevee's) becomes one group
// with each option and how to get it.
function EvoRest({ node, current, dex, onOpen }) {
    if (!node.to.length) return null
    if (node.to.length === 1) {
        const child = node.to[0]
        return (
            <>
                <EvoArrow how={child.how || "Evolves"} />
                <EvoButton node={child} current={current} dex={dex} onOpen={onOpen} />
                <EvoRest node={child} current={current} dex={dex} onOpen={onOpen} />
            </>
        )
    }
    return (
        <>
            <EvoArrow />
            <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 8, padding: 6, border: `1px dashed ${line}`, borderRadius: 10 }}>
                {node.to.map((child) => (
                    <span key={child.s} style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
                        <span title={child.how} style={{ fontSize: 11, color: muted, maxWidth: 160, lineHeight: 1.25 }}>{shortHow(child.how)}</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <EvoButton node={child} current={current} dex={dex} onOpen={onOpen} />
                            <EvoRest node={child} current={current} dex={dex} onOpen={onOpen} />
                        </span>
                    </span>
                ))}
            </span>
        </>
    )
}

// A whole evolution line on one row
function EvoLine({ node, current, dex, onOpen }) {
    return (
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <EvoButton node={node} current={current} dex={dex} onOpen={onOpen} />
            <EvoRest node={node} current={current} dex={dex} onOpen={onOpen} />
        </div>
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

// Physical / Special / Status label shown in each move's row
const CATEGORY_STYLE = {
    physical: { bg: "#fde4d6", fg: "#b5471b", label: "Physical" },
    special: { bg: "#dde7fd", fg: "#2c55b8", label: "Special" },
    status: { bg: "#e9eaf0", fg: "#555a70", label: "Status" },
}
export function CategoryBadge({ cat }) {
    const c = CATEGORY_STYLE[cat]
    if (!c) return <span style={{ color: muted }}>—</span>
    return (
        <span style={{ display: "inline-block", padding: "2px 7px", borderRadius: 6, fontSize: 11, fontWeight: 700, backgroundColor: c.bg, color: c.fg, whiteSpace: "nowrap" }}>
            {c.label}
        </span>
    )
}

// Weaknesses and resistances: every attacking type with its damage multiplier against these types
const MATCHUP_STYLE = {
    4: { bg: "#d1293d", fg: "white" },
    2: { bg: "#fbd3d8", fg: "#a3172a" },
    1: { bg: "transparent", fg: "#9aa0b4" },
    0.5: { bg: "#d4f2df", fg: "#17804a" },
    0.25: { bg: "#1f9d5c", fg: "white" },
    0: { bg: "#2b2a3d", fg: "white" },
}
function TypeMatchups({ types }) {
    const matchups = defensiveMatchups(types)
    const weak = MOVE_TYPE_ORDER.filter((t) => matchups[t] > 1)
    const immune = MOVE_TYPE_ORDER.filter((t) => matchups[t] === 0)
    return (
        <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(66px, 1fr))", gap: 6 }}>
                {MOVE_TYPE_ORDER.map((t) => {
                    const m = matchups[t]
                    const st = MATCHUP_STYLE[m] || MATCHUP_STYLE[1]
                    return (
                        <div key={t} title={`${capitalize(t)} moves do ${multiplierLabel(m)} damage`} style={{
                            display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "5px 2px",
                            borderRadius: 8, border: `1px solid ${line}`, backgroundColor: card,
                        }}>
                            <TypeBadge type={t} small />
                            <span style={{
                                minWidth: 30, textAlign: "center", fontSize: 13, fontWeight: 800, borderRadius: 6, padding: "1px 6px",
                                backgroundColor: st.bg, color: st.fg,
                            }}>
                                {multiplierLabel(m)}
                            </span>
                        </div>
                    )
                })}
            </div>
            <div style={{ fontSize: 12, color: muted, marginTop: 8, lineHeight: 1.45 }}>
                {weak.length ? <>Weak to <b style={{ color: "#a3172a" }}>{weak.map((t) => `${capitalize(t)}${matchups[t] === 4 ? " (4×)" : ""}`).join(", ")}</b>. </> : "No weaknesses. "}
                {immune.length ? <>Immune to <b style={{ color: text }}>{immune.map(capitalize).join(", ")}</b>. </> : null}
            </div>
        </div>
    )
}

// How this Pokémon learns a move: "Level up (Lv. 16), TM / TR / HM, Egg move"
function learnText(m) {
    return methodLabels(m.bits)
        .map((l) => (l === "Level up" && m.level !== null && m.level !== undefined
            ? `Level up (${m.level === 0 ? "on evolution" : `Lv. ${m.level}`})`
            : l))
        .join(", ")
}

// Moves list. Clicking a move opens its details underneath (click again to close).
// maxWidth: used when only one Pokémon is open, so the table doesn't stretch across the whole modal
export const TERRAINS = { electric: "Electric Terrain", grassy: "Grassy Terrain", psychic: "Psychic Terrain", misty: "Misty Terrain" }

// Weather / terrain dropdown for the Testing Space. options: { key: label }, value: key or null
export function FieldPicker({ options, none, value, onChange }) {
    const labels = [none, ...Object.values(options)]
    return (
        <OstrichDropDown
            rounded
            noShadow
            labelChanges
            openOnHover={false}
            label={options[value] || none}
            drawers={labels}
            onDrawerClick={(d) => {
                const label = typeof d === "string" ? d : d?.title
                onChange(Object.keys(options).find((k) => options[k] === label) || null)
            }}
            style={{ minWidth: 150, minHeight: 34, padding: 0, boxSizing: "border-box", border: `1px solid ${line}`, borderRadius: 8, backgroundColor: card }}
            labelAreaStyle={{ boxSizing: "border-box", padding: "0 10px" }}
            menuContainerStyle={{ left: 0 }}
            labelStyle={{ fontFamily: font, fontSize: 13, fontWeight: 600, color: text }}
            activeStyle={{ backgroundColor: card, borderRadius: 8 }}
            drawerStyle={{ backgroundColor: card, borderColor: line }}
            hoverDrawerStyle={{ backgroundColor: "#e3e7f3" }}
            activeDrawerStyle={{ backgroundColor: lime }}   // the selected item
            drawerLabelStyle={{ fontFamily: font, fontSize: 13, color: text, fontWeight: 500 }}
            menuStyle={{ zIndex: 60 }}
        />
    )
}

// Learned moves, under each Pokémon's move list: select one to test it, × to unlearn it
export const MOVESET_SIZE = 4

export function Moveset({ moves, indexes, selected, onSelect, onRemove, maxWidth }) {
    return (
        <div style={{ maxWidth, marginTop: 10 }}>
            <SectionLabel style={{ marginTop: 0 }}>Moveset ({moves.length}/{MOVESET_SIZE})</SectionLabel>
            <div role="radiogroup" aria-label="Learned moves" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 6 }}>
                {moves.map((m, i) => {
                    const idx = indexes[i]
                    const on = selected === idx
                    return (
                        <div
                            key={idx}
                            style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "6px 8px", borderRadius: 8, border: `1px solid ${on ? ink : line}`, backgroundColor: card }}
                        >
                            {/* Line 1: the move's name. Line 2: its type and category. */}
                            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                                <OstrichSelectionBox
                                    option={m.name}
                                    selected={on}
                                    onSelect={() => onSelect(idx)}
                                    style={{ alignItems: "center", minWidth: 0 }}
                                    markerAreaStyle={{ height: "auto" }}
                                    markerStyle={{ width: 16, height: 16, minWidth: 16, minHeight: 16, margin: 0, padding: 0, borderWidth: 1.5, borderColor: "#b9bfd3", backgroundColor: card }}
                                    selectedMarkerStyle={{ backgroundColor: ink, borderColor: ink }}
                                    labelStyle={{ fontFamily: font, fontSize: 13, fontWeight: 700, color: text, margin: 0, paddingLeft: 8, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                                />
                                <span style={{ display: "flex", gap: 6, paddingLeft: 24 }}>
                                    {m.type && <TypeBadge type={m.type} small />}
                                    <CategoryBadge cat={m.cat} />
                                </span>
                            </div>
                            <OstrichButton
                                {...buttonProps("ghost", { padding: "0 6px", fontSize: 15 })}
                                label="×"
                                aria-label={`Unlearn ${m.name}`}
                                onClick={() => onRemove(idx)}
                            />
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

// Stat stages for the Testing Space: an up and down arrow, 6 dots and the total for each stat.
// Raised stages turn dots green, lowered ones red.
const STAGE_STATS = [["atk", "Atk"], ["def", "Def"], ["spa", "SpAtk"], ["spd", "SpDef"], ["spe", "Spd"]]

export function StatStages({ stages, onChange }) {
    const set = (key, n) => onChange({ ...stages, [key]: Math.max(-6, Math.min(6, n)) })
    // Small square buttons with the arrow centered
    const arrow = { width: 20, height: 20, minWidth: 20, padding: 0, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, boxSizing: "border-box" }
    const arrowProps = (dir, label, n) => {
        const props = buttonProps("light", arrow)
        return { ...props, labelStyle: { ...props.labelStyle, lineHeight: 1, margin: 0, padding: 0, textAlign: "center" }, label: dir === "up" ? "▲" : "▼", "aria-label": `${dir === "up" ? "Raise" : "Lower"} ${label}`, disabled: dir === "up" ? n >= 6 : n <= -6 }
    }
    return (
        <div style={{ display: "grid", gridTemplateColumns: "auto auto auto auto 1fr", alignItems: "center", columnGap: 8, rowGap: 6, marginTop: 14, justifyContent: "start" }}>
            {STAGE_STATS.map(([key, label]) => {
                const n = stages[key] || 0
                return (
                    <React.Fragment key={key}>
                        <OstrichButton {...arrowProps("down", label, n)} onClick={() => set(key, n - 1)} />
                        <span style={{ fontSize: 13, fontWeight: 700, color: text, minWidth: 44, textAlign: "center" }}>{label}</span>
                        <OstrichButton {...arrowProps("up", label, n)} onClick={() => set(key, n + 1)} />
                        <span style={{ display: "flex", gap: 5 }} aria-hidden="true">
                            {[1, 2, 3, 4, 5, 6].map((i) => (
                                <span
                                    key={i}
                                    style={{
                                        width: 12, height: 12, borderRadius: "50%",
                                        backgroundColor: n >= i ? "#1f9d5c" : -n >= i ? "#d1293d" : ink,
                                    }}
                                />
                            ))}
                        </span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: n > 0 ? "#1f9d5c" : n < 0 ? "#d1293d" : muted, minWidth: 24 }} aria-label={`${label} stage`}>
                            {n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0"}
                        </span>
                    </React.Fragment>
                )
            })}
        </div>
    )
}

// Number box for moves that depend on a count (Beat Up's hits, Last Respects' fainted allies,
// Rage Fist's times hit). Valid numbers apply as you type; anything else resets to the minimum.
// range: { label, min, max, start } (countRange), for when the Pokémon changes it (Skill Link)
export function CountBox({ slug, value, onChange, range }) {
    const rule = range || COUNTED_MOVES[slug]
    const [draft, setDraft] = useState(null)
    const typed = (text) => {
        setDraft(text)
        const n = parseCount(slug, text, rule)
        if (n !== null) onChange(n)
    }
    const finish = () => {
        if (draft !== null && parseCount(slug, draft, rule) === null) onChange(rule.start ?? rule.min)
        setDraft(null)
    }
    const input = { width: 46, height: 32, boxSizing: "border-box", textAlign: "center", fontFamily: font, fontSize: 14, fontWeight: 700, color: text, border: `1px solid ${line}`, borderRadius: 8, backgroundColor: card, margin: 0, padding: 0 }
    return (
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <FormText
                fieldObj={{ id: `count-${slug}`, type: "text", required: false, inputProps: { inputMode: "numeric", "aria-label": rule.label } }}
                currentValue={draft ?? String(value)}
                onChange={(u) => typed(u.value)}
                onBlur={finish}
                onKeyDown={(e) => e.key === "Enter" && finish()}
                style={{ boxShadow: "none", border: "none", padding: 0, paddingBottom: 0, margin: 0, width: 46, backgroundColor: "transparent" }}
                titleRowStyle={{ display: "none" }}
                bubbleAreaStyle={{ display: "none" }}
                messagesStyle={{ display: "none" }}
                contentStyle={{ margin: 0, padding: 0, width: "100%" }}
                detailsStyle={{ margin: 0, padding: 0 }}
                inputStyle={input}
                focusedInputStyle={{ ...input, border: `1px solid ${ink}` }}
            />
            <span style={{ fontSize: 13, fontWeight: 600, color: text, whiteSpace: "nowrap" }}>{rule.label} <span style={{ color: muted, fontWeight: 500 }}>({rule.min === rule.max ? rule.min : `${rule.min}–${rule.max}`})</span></span>
        </span>
    )
}

// The Testing Space's answer: how much damage the move does to the other Pokémon (Champions builds, Lv. 50)
// terrain: TERRAINS key or null. screens: the target's side { reflect, lightScreen, auroraVeil }
export function TestResult({ move, attacker, target, defender, doubles, weather, terrain = null, screens = null, count }) {
    const name = displayName(target)
    const r = damageSummary(attacker, defender, move, { doubles, weather, terrain, screens, count })
    const say = (children) => <div style={{ fontSize: 14, lineHeight: 1.5 }}>{children}</div>
    if (!r) {
        return say(move.cat === "status"
            ? <><b>{move.name}</b> doesn't do damage.</>
            : <><b>{move.name}</b> has variable power.</>)
    }
    // A type-changing ability (Pixilate, Liquid Voice...) shows the move's new type
    const moveLabel = <><b>{move.name}</b>{r.type !== move.type ? ` (${capitalize(r.type)})` : ""}{r.hits > 1 ? ` (${r.hits} hits)` : ""}</>
    if (r.effectiveness === 0) return say(<>{name} is immune to {moveLabel}.</>)
    const range = (a, b, unit = "") => (a === b ? `${a}${unit}` : `${a}–${b}${unit}`)
    return say(<>{moveLabel} on {name}{r.spreadHit ? " in Doubles" : ""}: <b>{range(r.min, r.max)} damage</b> ({range(r.minPct, r.maxPct, "%")} of its {r.hp} HP)</>)
}

// learned: Set of move indexes already learned. canLearn: fewer than 4 learned. onLearn(idx)
export function MoveTable({ rows, expandedIdx, onToggle, maxWidth, learned, canLearn, onLearn }) {
    if (!rows.length) return <div style={{ fontSize: 13, color: muted, padding: "8px 0" }}>No moves match.</div>
    const cell = { padding: "5px 8px" }
    return (
        <div style={{ maxHeight: 420, maxWidth, overflowY: "auto", border: `1px solid ${line}`, borderRadius: 10, backgroundColor: card }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
                <thead>
                    <tr>
                        {["Move", "Type", "Category", "Pow.", "Acc.", "Effect"].map((h, i) => (
                            <th key={h} style={{ position: "sticky", top: 0, zIndex: 1, backgroundColor: wash, padding: "6px 8px", textAlign: i === 3 || i === 4 ? "right" : "left", fontSize: 12, color: muted }}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((m) => {
                        const open = expandedIdx === m.idx
                        return (
                            <React.Fragment key={m.idx}>
                                <tr
                                    onClick={() => onToggle(m.idx)}
                                    aria-expanded={open}
                                    style={{ borderTop: `1px solid ${line}`, verticalAlign: "top", cursor: "pointer", backgroundColor: open ? "#f3f1fc" : card }}
                                >
                                    <td style={{ ...cell, fontWeight: 600, whiteSpace: "nowrap" }}>
                                        <span style={{ display: "inline-block", width: 12, color: muted, fontSize: 10 }}>{open ? "▼" : "▶"}</span>
                                        {m.name}
                                    </td>
                                    <td style={cell}>{m.type ? <TypeBadge type={m.type} small /> : "—"}</td>
                                    <td style={cell}><CategoryBadge cat={m.cat} /></td>
                                    <td style={{ ...cell, textAlign: "right" }}>{m.power ?? "—"}</td>
                                    <td style={{ ...cell, textAlign: "right", whiteSpace: "nowrap" }}>{m.acc ? `${m.acc}%` : "—"}</td>
                                    <td style={{ ...cell, fontSize: 12, color: muted, lineHeight: 1.35, minWidth: 140 }}>{m.effect || "—"}</td>
                                </tr>
                                {open && (
                                    <tr style={{ backgroundColor: "#f3f1fc" }}>
                                        <td colSpan={6} style={{ padding: "4px 12px 10px 28px" }}>
                                            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 12, rowGap: 4, fontSize: 12.5, lineHeight: 1.4 }}>
                                                <span style={{ color: muted, fontWeight: 700 }}>PP</span>
                                                <span>{m.pp ?? "—"}</span>
                                                <span style={{ color: muted, fontWeight: 700 }}>Tags</span>
                                                <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                                                    {moveTagList(m).length ? moveTagList(m).map((t) => (
                                                        <span key={t} title={MOVE_TAGS[t].note} style={{ fontSize: 11.5, fontWeight: 600, padding: "1px 7px", borderRadius: 999, border: `1px solid ${line}`, backgroundColor: card, cursor: "help" }}>
                                                            {MOVE_TAGS[t].label}
                                                        </span>
                                                    )) : "—"}
                                                </span>
                                                {m.desc && m.desc !== m.effect && (
                                                    <>
                                                        <span style={{ color: muted, fontWeight: 700 }}>In game</span>
                                                        <span style={{ fontStyle: "italic" }}>{m.desc}</span>
                                                    </>
                                                )}
                                                <span style={{ color: muted, fontWeight: 700 }}>Learned by</span>
                                                <span>{learnText(m) || "—"}</span>
                                            </div>
                                            <div style={{ marginTop: 8 }}>
                                                <OstrichButton
                                                    {...buttonProps("dark", { padding: "5px 14px", fontSize: 13 })}
                                                    label={learned.has(m.idx) ? "Learned" : "Learn"}
                                                    disabled={learned.has(m.idx) || !canLearn}
                                                    onClick={() => onLearn(m.idx)}
                                                />
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </React.Fragment>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}

////////////////////
// Pokémon modal //
////////////////////

export default function PokemonModal({
    isOpen, onClose, dex, entries, onRemove, onClear, blocked, onDismissBlocked, builds, onBuild, onOpen, isMobile,
    teams = [], onTeams = () => {}, onSwitchForm = () => {},
}) {
    // One column per entry: the Pokémon, plus `key` (the column) and `teamName` for team members
    const list = entries.map((e) => {
        const p = dex.bySlug.get(e.slug)
        return p ? { ...p, key: e.key, teamName: e.teamName || null } : null
    }).filter(Boolean)
    const keys = list.map((p) => p.key)
    const [natures, setNatures] = useState({})
    const [level, setLevel] = useState(50)
    const [moveQuery, setMoveQuery] = useState("")
    const [moveCats, setMoveCats] = useState([])        // Physical / Special / Status toggles; none = all
    const [champsMoves, setChampsMoves] = useState(false) // only moves usable in Pokémon Champions
    const [openMoves, setOpenMoves] = useState({})   // { columnKey: moveIndex }: each Pokémon can have one move open
    const [tests, setTests] = useState({})           // { columnKey: { stage, target } }: Testing Space steps per Pokémon
    const setTest = (slug, step) => setTests((all) => ({ ...all, [slug]: step }))
    const [doubles, setDoubles] = useState({})       // { columnKey: true } = test spread moves as Doubles
    const [field, setField] = useState({ weather: null, terrain: null })   // Testing Space weather and terrain
    const [boosts, setBoosts] = useState({})         // { columnKey: { atk, def, spa, spd, spe } } stat stages, -6 to +6
    const [counts, setCounts] = useState({})         // { "pokemon:move": number } for Beat Up, Last Respects and Rage Fist
    const toggleCat = (c) => setMoveCats((all) => (all.includes(c) ? all.filter((x) => x !== c) : [...all, c]))
    // Learned moves (up to 4) are saved with the build as move slugs; the selected one is tested
    const moveIndexBySlug = useMemo(() => new Map(dex.moves.map((m, i) => [m.slug, i])), [dex])
    const movesetOf = (p) => (buildOf(p.key).moves || []).map((slug) => moveIndexBySlug.get(slug)).filter((i) => i !== undefined)
    const [selectedMoves, setSelectedMoves] = useState({})   // { columnKey: move index }

    // Forget a column's state once it closes, so reopening that Pokémon starts fresh
    useEffect(() => {
        const live = new Set(keys)
        const prune = (set) => set((m) => {
            const gone = Object.keys(m).filter((k) => !live.has(k) && !live.has(k.split("|")[0]))
            if (!gone.length) return m
            const next = { ...m }
            gone.forEach((k) => delete next[k])
            return next
        })
        ;[setNatures, setOpenMoves, setTests, setDoubles, setBoosts, setSelectedMoves, setCounts].forEach(prune)
    }, [keys.join("|")])
    const setMoveset = (p, indexes) => onBuild(p.key, { ...buildOf(p.key), moves: indexes.map((i) => dex.moves[i].slug) })
    const learnMove = (p, idx) => {
        const set = movesetOf(p)
        if (set.length < MOVESET_SIZE && !set.includes(idx)) setMoveset(p, [...set, idx])
    }
    const unlearnMove = (p, idx) => {
        setMoveset(p, movesetOf(p).filter((i) => i !== idx))
        if (selectedMoves[p.key] === idx) {
            setSelectedMoves((all) => ({ ...all, [p.key]: null }))
            setTest(p.key, { stage: "start" })
        }
    }
    const selectMove = (p, idx) => {
        setSelectedMoves((all) => ({ ...all, [p.key]: idx }))
        setTest(p.key, { stage: "start" })   // a newly selected move starts its test over
    }

    const toggleMove = (slug, idx) => {
        setOpenMoves((all) => ({ ...all, [slug]: all[slug] === idx ? null : idx }))
    }

    const natureOf = (slug) => natures[slug] || NEUTRAL_NATURE
    const buildOf = (slug) => builds[slug] || DEFAULT_BUILD
    const blockedPokemon = blocked ? dex.bySlug.get(blocked) : null

    // Rows for every comparison
    const natured = list.map((p) => naturedStats(p.base, natureOf(p.key), level))
    const maxC = list.map((p) => championsMaxStats(p.base))
    const builtStats = list.map((p) => championsStats(p.base, buildOf(p.key).sp, buildOf(p.key).nature))
    // A Pokémon as the damage calculator sees it: Champions build stats, chosen ability and held item
    const battler = (p, c) => {
        const build = buildOf(p.key)
        return {
            slug: p.slug,
            types: p.types,
            base: p.base,
            boosts: boosts[p.key],
            stats: builtStats[c],
            ability: dex.abilities[chosenAbility(p, dex, build)]?.slug,
            item: chosenItem(p, dex, build)?.id,
        }
    }
    const bestRow = (rows) => STAT_LABELS.map((_, i) => bestOf(rows.map((r) => r[i])))
    const bestTotal = (rows) => bestOf(rows.map(sum))

    const moves = useMemo(() => splitShared(list.map((p) => p.moveSet)), [keys.join("|"), dex])
    const games = useMemo(() => splitShared(list.map((p) => p.gameSet)), [keys.join("|"), dex])
    const sharedGames = list.length > 1 ? new Set(games.shared) : null

    function movesFor(p) {
        const q = moveQuery.trim().toLowerCase()
        return p.moves
            .map(([idx, bits, lvl]) => ({ ...dex.moves[idx], idx, bits, level: lvl }))
            .filter((m) => m.name && (!moveCats.length || moveCats.includes(m.cat)) && (!champsMoves || m.bits & CHAMPIONS_MOVE_BIT) && (!q || m.name.toLowerCase().includes(q) || (m.type || "").includes(q)))
            .sort((a, b) => typeRank(a.type) - typeRank(b.type) || a.name.localeCompare(b.name))   // type, then name
    }

    const columns = `repeat(${Math.max(list.length, 1)}, minmax(${(isMobile ? 280 : 300) + COLUMN_GAP}px, 1fr))`

    // Keep the page behind still while this is open
    useScrollLock(isOpen)

    return (
        <ReactModal
            isOpen={isOpen}
            onRequestClose={onClose}
            shouldCloseOnOverlayClick={true}
            style={{
                overlay: { zIndex: 9999, backgroundColor: "rgba(17, 1, 59, 0.75)", overscrollBehavior: "contain" },
                content: {
                    inset: isMobile ? "3% 2%" : "4% 5%", padding: isMobile ? 12 : 20,
                    backgroundColor: wash, border: `1px solid ${line}`, borderRadius: 16,
                    display: "flex", flexDirection: "column", fontFamily: font, color: text,
                    overscrollBehavior: "contain",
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
            <div style={{ flex: 1, minHeight: 0, overflow: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch" }}>
                <div style={{ display: "grid", gridTemplateColumns: columns, columnGap: 0, alignItems: "start", paddingBottom: 10 }}>

                    {/* Header per Pokémon */}
                    {list.map((p, c) => (
                        <div key={p.key} style={columnCell(c, list.length)}>
                        <div style={{ position: "relative", backgroundColor: card, border: `1px solid ${line}`, borderRadius: 14, padding: 12, display: "flex", gap: 12, alignItems: "center" }}>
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
                                <FormSwitcher dex={dex} pokemon={p} onSwitch={(slug) => onSwitchForm(p.key, slug)} style={{ marginTop: 8 }} />
                            </div>
                            <OstrichButton
                                {...buttonProps("ghost", { position: "absolute", top: 6, right: 6, padding: "2px 8px", fontSize: 16 })}
                                label="✕"
                                aria-label={`Remove ${displayName(p)}`}
                                onClick={() => onRemove(p.key)}
                            />
                        </div>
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
                            const n = getNature(natureOf(p.key))
                            return (
                                <div key={p.key}>
                                    <NaturePicker value={natureOf(p.key)} onChange={(name) => setNatures((all) => ({ ...all, [p.key]: name }))} style={{ marginBottom: 8, width: "100%" }} />
                                    <StatRows
                                        values={natured[c]} max={level === 100 ? 700 : 400}
                                        colorFor={(i) => (i === n.up ? boost : i === n.down ? cut : text)}
                                        highlight={bestRow(natured).map((b, i) => b !== null && natured[c][i] === b)}
                                        total={sum(natured[c])} highlightTotal={bestTotal(natured) === sum(natured[c])}
                                        extra={{
                                            label: "Champions max",
                                            values: maxC[c],
                                            highlight: bestRow(maxC).map((b, i) => b !== null && maxC[c][i] === b),
                                        }}
                                    />
                                </div>
                            )
                        })}
                    </Section>

                    <Section title="Type matchups">
                        {list.map((p) => <TypeMatchups key={p.key} types={p.types} />)}
                    </Section>

                    <Section>
                        {list.map((p, c) => (
                            <div key={p.key}>
                                <StatPlanner base={p.base} build={buildOf(p.key)} onChange={(b) => onBuild(p.key, b)} />
                                {list.length > 1 && (
                                    <div style={{ fontSize: 13, marginTop: 8 }}>
                                        Total <b style={{ color: bestTotal(builtStats) === sum(builtStats[c]) ? BEST : text }}>{sum(builtStats[c])}</b>
                                    </div>
                                )}
                            </div>
                        ))}
                    </Section>

                    <Section title="Ability & item">
                        {list.map((p) => {
                            const build = buildOf(p.key)
                            const chosen = chosenAbility(p, dex, build)
                            const setAbility = (a) => onBuild(p.key, { ...build, ability: dex.abilities[a]?.slug })
                            return (
                                <div key={p.key}>
                                    <SectionLabel style={{ marginTop: 0 }}>Ability</SectionLabel>
                                    <div role="radiogroup" aria-label={`${displayName(p)}'s ability`} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                        {p.abilities.map(([a, hidden]) => (
                                            <div key={a}>
                                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                    <OstrichSelectionBox
                                                        option={dex.abilities[a]?.name}
                                                        selected={chosen === a}
                                                        onSelect={() => setAbility(a)}
                                                        style={{ alignItems: "center" }}
                                                        markerAreaStyle={{ height: "auto" }}
                                                        markerStyle={{ width: 18, height: 18, minWidth: 18, minHeight: 18, margin: 0, padding: 0, borderWidth: 1.5, borderColor: "#b9bfd3", backgroundColor: card }}
                                                        selectedMarkerStyle={{ backgroundColor: ink, borderColor: ink }}
                                                        labelStyle={{ fontFamily: font, fontSize: 14, fontWeight: 700, color: text, margin: 0, paddingLeft: 8 }}
                                                    />
                                                    {hidden ? <span style={{ fontSize: 11, padding: "1px 6px", borderRadius: 6, backgroundColor: ink, color: lime }}>Hidden</span> : null}
                                                </div>
                                                <div style={{ fontSize: 13, color: muted, lineHeight: 1.4, paddingLeft: 26 }}>{dex.abilities[a]?.effect || "No description yet."}</div>
                                            </div>
                                        ))}
                                    </div>
                                    <SectionLabel>Held item</SectionLabel>
                                    {p.isMega ? (
                                        <div style={{ fontSize: 13, color: muted, lineHeight: 1.4 }}>Holds its Mega Stone</div>
                                    ) : (
                                        <ItemPicker dex={dex} item={chosenItem(p, dex, build)} onChange={(item) => onBuild(p.key, { ...build, item })} />
                                    )}
                                </div>
                            )
                        })}
                    </Section>

                    <Section
                        title="Moves"
                        right={
                            <span style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", flex: isMobile ? "1 1 100%" : 1 }}>
                                <span style={isMobile ? { flex: "1 1 100%" } : { flex: "1 1 180px", maxWidth: 260 }}>
                                    <FormText
                                        fieldObj={{ id: "moveSearch", type: "text", placeholder: "Search moves or types...", required: false }}
                                        currentValue={moveQuery}
                                        onChange={(u) => setMoveQuery(u.value)}
                                        style={{ boxShadow: "none", border: "none", padding: 0, margin: 0, backgroundColor: "transparent", width: "100%" }}
                                        inputStyle={{ fontFamily: font, fontSize: 13, border: `1px solid ${line}`, borderRadius: 8, padding: "6px 10px", width: "100%", boxSizing: "border-box", backgroundColor: card }}
                                    />
                                </span>
                                {/* Physical / Special / Status always stay together (their own row on phones) */}
                                <span style={{ display: "inline-flex", gap: 8, flexWrap: "nowrap", flex: isMobile ? "1 1 100%" : "0 0 auto" }}>
                                {["physical", "special", "status"].map((c) => {
                                    const on = moveCats.includes(c)
                                    return (
                                        <OstrichButton
                                            key={c}
                                            {...buttonProps(on ? "dark" : "light", { padding: "6px 14px", fontSize: 13 })}
                                            labelStyle={{ fontFamily: font, fontSize: 13, fontWeight: 700, color: on ? lime : text }}
                                            label={capitalize(c)}
                                            aria-pressed={on}
                                            onClick={() => toggleCat(c)}
                                        />
                                    )
                                })}
                                </span>
                                <OstrichSelectionBox
                                    option="Champions legal only"
                                    selected={champsMoves}
                                    singleOption={false}
                                    markerType="box"
                                    onSelect={() => setChampsMoves(!champsMoves)}
                                    style={{ alignItems: "center", marginLeft: 6 }}
                                    markerAreaStyle={{ height: "auto" }}
                                    markerStyle={{ width: 20, height: 20, minWidth: 20, minHeight: 20, margin: 0, padding: 0, borderRadius: 5, borderWidth: 1.5, borderColor: "#b9bfd3", backgroundColor: card }}
                                    selectedMarkerStyle={{ backgroundColor: ink, borderColor: ink }}
                                    labelStyle={{ fontFamily: font, fontSize: 13, fontWeight: 600, color: text, margin: 0, paddingLeft: 8, whiteSpace: "nowrap" }}
                                />
                            </span>
                        }
                    >
                        {list.map((p, c) => {
                            const rows = movesFor(p)
                            const noChampsMoves = champsMoves && !p.moves.some((mv) => mv[1] & CHAMPIONS_MOVE_BIT)
                            return (
                                <div key={p.key}>
                                    <div style={{ fontSize: 13, marginBottom: 6 }}>
                                        <b>{p.moves.length}</b> moves total
                                        {list.length > 1 && <span style={{ color: muted }}> · {moves.shared.length} shared by all · {moves.only[c].length} only this one</span>}
                                        {p.borrowed ? <span style={{ color: muted }}> · same as its main form</span> : null}
                                    </div>
                                    {noChampsMoves ? (
                                        <div style={{ fontSize: 13, color: muted, padding: "6px 0" }}>
                                            {dex.hasChampionsMoves
                                                ? `PokéAPI doesn't have ${displayName(p)}'s Champions moves yet.`
                                                : "Champions move lists aren't in the data yet. Re-run node scripts/pokedex/syncPokedex.mjs to add them."}
                                        </div>
                                    ) : (
                                        <>
                                            <MoveTable
                                                rows={rows}
                                                maxWidth={list.length === 1 ? 860 : undefined}
                                                expandedIdx={openMoves[p.key] ?? null}
                                                onToggle={(idx) => toggleMove(p.key, idx)}
                                                learned={new Set(movesetOf(p))}
                                                canLearn={movesetOf(p).length < MOVESET_SIZE}
                                                onLearn={(idx) => learnMove(p, idx)}
                                            />
                                            <Moveset
                                                moves={movesetOf(p).map((i) => dex.moves[i])}
                                                indexes={movesetOf(p)}
                                                selected={selectedMoves[p.key] ?? null}
                                                onSelect={(idx) => selectMove(p, idx)}
                                                onRemove={(idx) => unlearnMove(p, idx)}
                                                maxWidth={list.length === 1 ? 860 : undefined}
                                            />
                                        </>
                                    )}
                                </div>
                            )
                        })}
                    </Section>

                    {/* Testing Space: the expanded move is the one being tested.
                        Test <move> -> Test on <other Pokémon> -> damage it does to that Pokémon */}
                    <Section
                        title="Testing Space"
                        columns={list.length}
                        right={
                            <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <FieldPicker options={WEATHERS} none="No weather" value={field.weather} onChange={(weather) => setField((f) => ({ ...f, weather }))} />
                                <FieldPicker options={TERRAINS} none="No terrain" value={field.terrain} onChange={(terrain) => setField((f) => ({ ...f, terrain }))} />
                            </span>
                        }
                    >
                        {list.map((p, c) => {
                            const move = selectedMoves[p.key] != null && movesetOf(p).includes(selectedMoves[p.key]) ? dex.moves[selectedMoves[p.key]] : null
                            const step = tests[p.key] || { stage: "start" }
                            const others = list.filter((o) => o.key !== p.key)
                            let body
                            if (!move) {
                                body = <span style={{ fontSize: 13, color: muted }}>Select one of {displayName(p)}'s learned moves to test it.</span>
                            } else if (step.stage === "start") {
                                body = (
                                    <span style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                                        <OstrichButton {...buttonProps("dark")} label={`Test ${move.name}`} onClick={() => setTest(p.key, { stage: "targets" })} />
                                        {COUNTED_MOVES[move.slug] && (
                                            <CountBox
                                                slug={move.slug}
                                                value={counts[`${p.key}|${move.slug}`] ?? COUNTED_MOVES[move.slug].start ?? COUNTED_MOVES[move.slug].min}
                                                onChange={(n) => setCounts((all) => ({ ...all, [`${p.key}|${move.slug}`]: n }))}
                                            />
                                        )}
                                        {move.spread && (
                                            <OstrichSelectionBox
                                                option="Doubles"
                                                selected={!!doubles[p.key]}
                                                singleOption={false}
                                                markerType="box"
                                                onSelect={() => setDoubles((all) => ({ ...all, [p.key]: !all[p.key] }))}
                                                style={{ alignItems: "center" }}
                                                markerAreaStyle={{ height: "auto" }}
                                                markerStyle={{ width: 20, height: 20, minWidth: 20, minHeight: 20, margin: 0, padding: 0, borderRadius: 5, borderWidth: 1.5, borderColor: "#b9bfd3", backgroundColor: card }}
                                                selectedMarkerStyle={{ backgroundColor: ink, borderColor: ink }}
                                                labelStyle={{ fontFamily: font, fontSize: 13, fontWeight: 600, color: text, margin: 0, paddingLeft: 8, whiteSpace: "nowrap" }}
                                            />
                                        )}
                                    </span>
                                )
                            } else if (step.stage === "targets") {
                                body = others.length ? (
                                    <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                        {others.map((o) => (
                                            <OstrichButton key={o.key} {...buttonProps("dark")} label={`Test on ${displayName(o)}`} onClick={() => setTest(p.key, { stage: "result", target: o.key })} />
                                        ))}
                                    </span>
                                ) : (
                                    <span style={{ fontSize: 13, color: muted }}>Open another Pokémon to test {move.name} on.</span>
                                )
                            } else {
                                const target = list.find((o) => o.key === step.target)
                                body = (
                                    <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
                                        {target && <TestResult move={move} attacker={battler(p, c)} target={target} defender={battler(target, list.indexOf(target))} doubles={!!doubles[p.key]} weather={field.weather} terrain={field.terrain} count={counts[`${p.key}|${move.slug}`]} />}
                                        <OstrichButton {...buttonProps("light")} label="Back to testing" onClick={() => setTest(p.key, { stage: "targets" })} />
                                    </span>
                                )
                            }
                            return <div key={p.key} style={{ display: "flex", alignItems: "center", minHeight: 40 }}>{body}</div>
                        })}
                        {list.map((p) => (
                            <StatStages
                                key={`${p.key}-stages`}
                                stages={boosts[p.key] || {}}
                                onChange={(stages) => setBoosts((all) => ({ ...all, [p.key]: stages }))}
                            />
                        ))}
                    </Section>

                    {/* Teams: add this form to any team with room (a menu when there's a choice), or start a new one */}
                    <Section title="Team">
                        {list.map((p) => {
                            const build = buildOf(p.key)
                            const open = teamsWithRoomFor(teams, p.slug)
                            const on = teams.filter((t) => t.members.some((m) => m.slug === p.slug))
                            const add = (team) => onTeams(addToTeam(teams, team.id, p.slug, build))
                            // Menu labels: name and size, kept unique if two teams share a name
                            const labels = open.map((t) => `${t.name} (${t.members.length}/${TEAM_SIZE})`)
                                .map((l, i, all) => (all.indexOf(l) !== i ? `${l} #${open[i].id}` : l))
                            const onlyTeam = teams.length === 1 && open.length === 1 ? open[0] : null
                            return (
                                <div key={p.key} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 40, flexWrap: "wrap" }}>
                                    {onlyTeam ? (
                                        <>
                                            <OstrichButton {...buttonProps("dark")} label={`Add to ${onlyTeam.name}`} onClick={() => add(onlyTeam)} />
                                            <span style={{ fontSize: 13, color: muted }}>{onlyTeam.members.length}/{TEAM_SIZE}</span>
                                        </>
                                    ) : (
                                        <>
                                            {open.length > 0 && <MenuDropDown label="Add to Team" options={labels} onPick={(i) => add(open[i])} style={{ minHeight: 36, minWidth: 170 }} />}
                                            <OstrichButton
                                                {...buttonProps(open.length ? "light" : "dark")}
                                                label={`Create new Team with ${displayName(p)}`}
                                                onClick={() => onTeams(createTeam(teams, p.slug, build))}
                                            />
                                        </>
                                    )}
                                    {on.length > 0 && <span style={{ fontSize: 13, color: muted }}>On {on.map((t) => t.name).join(", ")}</span>}
                                </div>
                            )
                        })}
                    </Section>

                    <Section title="Evolution" spaceAbove={24}>
                        {list.map((p) => (
                            <div key={p.key}>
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
                            <div key={p.key}>
                                <div style={{ fontSize: 13, marginBottom: 6 }}><b>{p.games.length}</b> games</div>
                                {p.games.length ? <GamesByGen games={p.games} versions={dex.versions} shared={sharedGames} /> : <span style={{ fontSize: 13, color: muted }}>PokéAPI doesn't list any games yet.</span>}
                            </div>
                        ))}
                    </Section>
                </div>
            </div>
        </ReactModal>
    )
}
