import React from "react";
import { OstCard } from "@ostrich_development/ostrich-components";

// Colours and small display pieces for the Arapahoe Young Republicans Hub.
// Taken from the Colorado state flag: blue / white / blue stripes, a red "C" and a gold disc.

export const flagBlue = "#002868"
export const flagBlueDeep = "#001a45"
export const flagRed = "#BF0A30"
export const flagGold = "#FFD700"
export const goldDeep = "#c9a800"
export const white = "#ffffff"
export const text = "#0b1a3a"
export const muted = "#5d6680"
export const line = "#dde2ee"
export const wash = "#f3f5fa"
export const font = "Gilroy, 'Segoe UI', system-ui, sans-serif"

// Header tab bar colours while on the hub (see components/global/headerBar.js)
// activeBg / activeText: the selected tab is flag red with white text
export const AYR_TAB_COLORS = { background: flagBlue, accent: flagGold, border: white, activeBg: flagRed, activeText: white }

// One theme for every Ostrich component on the hub (wrap the page in <OstrichTheme theme={AYR_THEME}>)
export const AYR_THEME = {
    colors: {
        text,
        mutedText: muted,
        softText: muted,
        border: line,
        surface: wash,
        card: white,
        hover: "#e4e9f4",
        active: flagBlue,
        accent: flagRed,          // today's outline and event markers on the calendar
        accentBorder: flagRed,
        submit: flagGold,
        marker: "#c3cad9",
        link: flagRed,
        focusRing: "rgba(255, 215, 0, 0.5)",
    },
    font,
    radius: { sm: 8, md: 10, lg: 14 },
    shadows: {
        normal: "0 3px 10px rgba(0, 40, 104, 0.08)",
        soft: "0 2px 6px rgba(0, 40, 104, 0.08)",
        subtle: "none",
    },
}

// Card surface used for every panel (an OstCard: <Panel>...</Panel>)
export const cardStyle = {
    backgroundColor: white, borderRadius: 14, border: `1px solid ${line}`,
    boxShadow: "0 3px 10px rgba(0, 40, 104, 0.07)", boxSizing: "border-box", padding: 20, width: "100%",
    cursor: "default", margin: 0,
}

export function Panel({ children, style }) {
    return <OstCard rounded style={{ ...cardStyle, ...style }}>{children}</OstCard>
}

// Style props for OstrichButton: <OstrichButton {...buttonProps("blue")} label="..." />
export function buttonProps(variant = "blue", extra = {}) {
    const variants = {
        blue: { backgroundColor: flagBlue, color: white, border: `1px solid ${flagBlue}` },
        red: { backgroundColor: flagRed, color: white, border: `1px solid ${flagRed}` },
        gold: { backgroundColor: flagGold, color: flagBlue, border: `1px solid ${goldDeep}` },
        light: { backgroundColor: white, color: text, border: `1px solid ${line}` },
        ghost: { backgroundColor: "transparent", color: muted, border: "1px solid transparent", boxShadow: "none" },
    }
    const v = variants[variant] || variants.blue
    return {
        style: { display: "inline-flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", padding: "8px 16px", borderRadius: 8, minHeight: 0, width: "auto", margin: 0, ...v, ...extra },
        labelStyle: { color: v.color, fontFamily: font, fontSize: extra.fontSize || 14, fontWeight: 700, whiteSpace: "nowrap" },
        hoverDarken: variant === "ghost" ? 0 : 8,
        disabledStyle: { opacity: 0.45, cursor: "not-allowed" },
    }
}

// The flag's red "C" around a gold disc
export function ColoradoMark({ size = 64, style }) {
    return (
        <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden style={{ flexShrink: 0, ...style }}>
            <circle cx="60" cy="60" r="27" fill={flagGold} />
            <path d="M98.3 27.9 A50 50 0 1 0 98.3 92.1" fill="none" stroke={flagRed} strokeWidth="30" />
        </svg>
    )
}

// Thin blue-white-blue band, used as a divider
export function FlagStripe({ height = 6, style }) {
    return (
        <div aria-hidden style={{
            height, width: "100%", borderRadius: height,
            background: `linear-gradient(180deg, ${flagBlue} 0 33.3%, ${white} 33.3% 66.6%, ${flagBlue} 66.6% 100%)`,
            ...style,
        }} />
    )
}

// Small uppercase heading with a red bar beside it
export function SectionHeading({ children, style }) {
    return (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, ...style }}>
            <span aria-hidden style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: flagRed, flexShrink: 0 }} />
            <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase", color: flagBlue }}>
                {children}
            </span>
        </div>
    )
}
