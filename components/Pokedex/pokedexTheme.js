import React from "react";
import { TYPE_COLORS, capitalize } from "../../constants/projects/pokedex/dexData";

// Shared colours, the Ostrich theme, and small display pieces for the Pokédex
// (same ink/lime family as the rest of The Codex)

export const ink = "#11013b"
export const inkSoft = "#2a1a6e"
export const text = "#1b1640"
export const muted = "#6b6f86"
export const line = "#dfe3ee"
export const wash = "#f4f6fb"
export const card = "#ffffff"
export const lime = "#82ffb8"
export const limeDeep = "#1f9d5c"
export const violet = "#7e71c9"
export const boost = "#d1495b"   // nature raises this stat
export const cut = "#3a7bd5"     // nature lowers this stat
export const font = "Gilroy, 'Segoe UI', system-ui, sans-serif"

// Stat colours (fixed order HP -> Speed), used for bars and sliders
export const STAT_COLORS = ["#4caf7a", "#e5904b", "#e6c24a", "#5b8def", "#9a7bd9", "#e2618f"]

// One theme for every Ostrich component in the Pokédex (wrap the page in <OstrichTheme theme={POKEDEX_THEME}>)
export const POKEDEX_THEME = {
    colors: {
        text,
        mutedText: muted,
        softText: muted,
        border: line,
        surface: wash,
        card,
        hover: "#e3e7f3",
        active: ink,
        accent: lime,
        accentBorder: limeDeep,
        submit: lime,
        marker: "#c9cede",
        focusRing: "rgba(130, 255, 184, 0.45)",
    },
    font,
    radius: { sm: 8, md: 10, lg: 14 },
    shadows: {
        normal: "0 3px 10px rgba(17, 1, 59, 0.08)",
        soft: "0 2px 6px rgba(17, 1, 59, 0.08)",
        subtle: "none",
    },
}

// Style props for OstrichButton: <OstrichButton {...buttonProps("dark")} label="..." />
export function buttonProps(variant = "dark", extra = {}) {
    const variants = {
        dark: { backgroundColor: ink, color: "white", border: `1px solid ${ink}` },
        lime: { backgroundColor: lime, color: ink, border: `1px solid ${limeDeep}` },
        light: { backgroundColor: card, color: text, border: `1px solid ${line}` },
        ghost: { backgroundColor: "transparent", color: muted, border: "1px solid transparent", boxShadow: "none" },
    }
    const v = variants[variant] || variants.dark
    return {
        style: { padding: "7px 14px", borderRadius: 8, minHeight: 0, width: "auto", margin: 0, ...v, ...extra },
        labelStyle: { color: v.color, fontFamily: font, fontSize: extra.fontSize || 14, fontWeight: 600, whiteSpace: "nowrap" },
        hoverDarken: variant === "ghost" ? 0 : 8,
        disabledStyle: { opacity: 0.45, cursor: "not-allowed" },
    }
}

// Shared look for Ostrich tab bars used as toggles inside the Pokédex
export const tabBarProps = {
    noShadow: true,
    style: { border: `1px solid ${line}`, borderRadius: 10, overflow: "hidden", backgroundColor: wash },
    tabStyle: { backgroundColor: wash, border: "none", height: 36, padding: "0 12px", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" },
    hoverTabStyle: { backgroundColor: "#e3e7f3" },
    activeTabStyle: { backgroundColor: ink },
    labelStyle: { fontFamily: font, fontSize: 13, fontWeight: 600, color: text, margin: 0, padding: 0, lineHeight: 1.2, whiteSpace: "nowrap" },
    activeLabelStyle: { color: lime },
}

// Card surface used for every panel
export const cardStyle = {
    backgroundColor: card, borderRadius: 14, border: `1px solid ${line}`,
    boxShadow: "0 3px 10px rgba(17, 1, 59, 0.06)", boxSizing: "border-box", padding: 16, width: "100%",
    cursor: "default",
}

// Heading for each section of the Pokémon modal: small uppercase label with an accent bar,
// so it reads differently from the content under it (ability names, move names...)
export function SectionHeading({ children, style }) {
    return (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, ...style }}>
            <span aria-hidden style={{ width: 4, height: 16, borderRadius: 2, background: `linear-gradient(180deg, ${violet}, ${ink})`, flexShrink: 0 }} />
            <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase", color: inkSoft, whiteSpace: "nowrap" }}>
                {children}
            </span>
        </span>
    )
}

// Small sentence-case label with a hairline after it
export function SectionLabel({ children, right, style }) {
    return (
        <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "14px 0 8px", ...style }}>
            <span style={{ color: muted, fontSize: 13, fontWeight: 700, whiteSpace: "nowrap" }}>{children}</span>
            <span style={{ flex: 1, height: 1, backgroundColor: line }} />
            {right}
        </div>
    )
}

export function TypeBadge({ type, small = false }) {
    return (
        <span style={{
            display: "inline-block", padding: small ? "2px 7px" : "3px 10px", borderRadius: 6,
            backgroundColor: TYPE_COLORS[type] || "#888", color: "white", fontSize: small ? 11 : 12,
            fontWeight: 700, letterSpacing: 0.3, textShadow: "0 1px 1px rgba(0,0,0,0.25)", whiteSpace: "nowrap",
        }}>
            {capitalize(type)}
        </span>
    )
}

export function Types({ types, small }) {
    return (
        <span style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
            {types.map((t) => <TypeBadge key={t} type={t} small={small} />)}
        </span>
    )
}

// Horizontal bar scaled against `max` (values above max just fill it)
export function StatBar({ value, max = 255, color = violet, height = 8, track = wash }) {
    const pct = Math.max(2, Math.min(100, (value / max) * 100))
    return (
        <div style={{ flex: 1, height, backgroundColor: track, borderRadius: height, overflow: "hidden", minWidth: 30 }}>
            <div style={{ width: `${pct}%`, height: "100%", backgroundColor: color, borderRadius: height }} />
        </div>
    )
}
