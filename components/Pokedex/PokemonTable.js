import React from "react";
import { Types, line, muted, text, ink, lime, card, font, STAT_COLORS, StatBar } from "./pokedexTheme";
import { statsFor, sum, spriteUrl, dexLabel } from "../../constants/projects/pokedex/dexData";
import { STAT_SHORT } from "../../constants/projects/pokedex/statMath";

// Results table. Clicking a header sorts by it; clicking a row adds that Pokémon to the details modal.
// The header row sticks below the site's header bar (stickyTop) while the page scrolls.
// On phones the table scrolls sideways instead, which can't be combined with a sticky header.
export default function PokemonTable({ rows, dex, display, sort, onSort, openSlugs = [], onOpen, stickyTop = 0, isMobile = false }) {
    const statMax = display.mode === "champions" ? 400 : 255

    const th = (label, key, extra = {}) => {
        const activeSort = sort.key === key
        return (
            <th
                key={label}
                onClick={key ? () => onSort(key) : undefined}
                title={key ? "Sort by this column" : undefined}
                style={{
                    position: "sticky", top: isMobile ? 0 : stickyTop, zIndex: 5, backgroundColor: ink, color: activeSort ? lime : "white",
                    padding: "10px 8px", fontSize: 12, fontWeight: 700, textAlign: "left", whiteSpace: "nowrap",
                    cursor: key ? "pointer" : "default", userSelect: "none", ...extra,
                }}
            >
                {label}{activeSort ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}
            </th>
        )
    }

    const td = (children, extra = {}, key) => (
        <td key={key} style={{ padding: "6px 8px", borderBottom: `1px solid ${line}`, fontSize: 13, verticalAlign: "middle", ...extra }}>{children}</td>
    )

    if (!rows.length) {
        return (
            <div style={{ padding: 40, textAlign: "center", color: muted, fontFamily: font, backgroundColor: card, borderRadius: 14, border: `1px solid ${line}` }}>
                No Pokémon match these filters.
            </div>
        )
    }

    return (
        <div style={{
            maxWidth: 1060, margin: "0 auto", overflowX: isMobile ? "auto" : "visible",
            borderRadius: 14, border: `1px solid ${line}`, backgroundColor: card, fontFamily: font, color: text,
        }}>
            <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", minWidth: 780 }}>
                <thead>
                    <tr>
                        {th("#", "dex", { width: 64, borderTopLeftRadius: 13 })}
                        {th("Pokémon", "name")}
                        {th("Type", "type", { width: 120 })}
                        {th("Abilities", "abilities", { width: 150 })}
                        {STAT_SHORT.map((s, i) => th(s, `s${i}`, { textAlign: "right", width: 48 }))}
                        {th("Total", "total", { textAlign: "right", width: 56, borderTopRightRadius: 13 })}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((p, rowIndex) => {
                        const stats = statsFor(p, display)
                        const isOpen = openSlugs.includes(p.slug)
                        return (
                            <tr
                                key={p.slug}
                                onClick={() => onOpen(p.slug)}
                                title="Open details"
                                style={{ cursor: "pointer", backgroundColor: isOpen ? "#eefcf4" : rowIndex % 2 ? "#fbfcfe" : card }}
                            >
                                {td(<span style={{ color: muted, fontVariantNumeric: "tabular-nums" }}>{dexLabel(p.dex)}</span>)}
                                {td(
                                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                        <img src={spriteUrl(p)} alt="" width={40} height={40} loading="lazy" style={{ imageRendering: "pixelated", flexShrink: 0 }} />
                                        <span>
                                            <span style={{ fontWeight: 700, fontSize: 14 }}>{p.name}</span>
                                            {p.form && <span style={{ display: "block", fontSize: 12, color: muted }}>{p.form}</span>}
                                        </span>
                                        {isOpen && <span style={{ fontSize: 11, fontWeight: 700, color: "#1f9d5c" }}>● open</span>}
                                    </span>
                                )}
                                {td(<Types types={p.types} small />)}
                                {td(
                                    <span style={{ fontSize: 12, lineHeight: 1.4 }}>
                                        {p.abilities.map(([a, hidden]) => (
                                            <span key={a} style={{ display: "block", fontStyle: hidden ? "italic" : "normal", color: hidden ? muted : text }}>
                                                {dex.abilities[a]?.name}{hidden ? " (H)" : ""}
                                            </span>
                                        ))}
                                    </span>
                                )}
                                {stats.map((v, i) =>
                                    td(
                                        <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                                            <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{v}</span>
                                            <span style={{ width: 36, display: "flex" }}><StatBar value={v} max={statMax} color={STAT_COLORS[i]} height={4} /></span>
                                        </span>,
                                        { textAlign: "right" },
                                        i
                                    )
                                )}
                                {td(<b style={{ fontVariantNumeric: "tabular-nums" }}>{sum(stats)}</b>, { textAlign: "right" })}
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}
