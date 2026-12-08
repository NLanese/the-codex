// React
import React, { useState } from "react";

// Ostrich
import { OstrichButton, OstCard, OstrichTabBar } from "@ostrich_development/ostrich-components";

// Hub
import { STATE_VIEW } from "../../constants/projects/arapahoe_yr/coloradoBudget";
import { COUNTY_VIEW } from "../../constants/projects/arapahoe_yr/arapahoeBudget";
import { money } from "../../constants/projects/arapahoe_yr/budgetFormat";
import { flagBlue, flagBlueDeep, flagRed, flagGold, white, text, muted, line, wash, font, buttonProps, Panel, SectionHeading } from "./ayrTheme";

// Budget tab for the Arapahoe Young Republicans Hub: a Colorado / Arapahoe County switch, then the same
// view for either one. Numbers live in constants/projects/arapahoe_yr/coloradoBudget.js and
// arapahoeBudget.js (millions of dollars), each exporting a *_VIEW object in the same shape.

const VIEWS = { "Colorado": STATE_VIEW, "Arapahoe County": COUNTY_VIEW }

// Colour of each tab while it's selected (Ostrich per-tab `activeStyle`)
const TAB_ACTIVE_COLORS = { "Colorado": flagRed, "Arapahoe County": flagBlue }

const INCOME_COLOR = flagBlue
const SPENDING_COLOR = flagRed

const pct = (part, whole) => `${((part / whole) * 100).toFixed(1)}%`

// One labelled horizontal bar, anchored on the left
function Bar({ label, amount, max, color, height = 14, bold = false, note }) {
    const width = Math.max(0.5, Math.min(100, (Math.abs(amount) / max) * 100))
    return (
        <div style={{ display: "grid", gap: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                <span style={{ fontSize: bold ? 15 : 14, fontWeight: bold ? 800 : 600, color: text }}>{label}</span>
                <span style={{ fontSize: bold ? 15 : 14, fontWeight: 800, color: amount < 0 ? muted : text, whiteSpace: "nowrap" }}>
                    {money(amount)}{note && <span style={{ fontWeight: 600, color: muted, marginLeft: 6 }}>{note}</span>}
                </span>
            </div>
            <div style={{ height, borderRadius: height, backgroundColor: wash, overflow: "hidden" }}>
                <div style={{ width: `${width}%`, height: "100%", borderRadius: height, backgroundColor: amount < 0 ? "#c3cad9" : color, transition: "width 0.4s" }} />
            </div>
        </div>
    )
}

// Blend two hex colours: t = 0 gives a, t = 1 gives b
function mix(a, b, t) {
    const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
    const [x, y] = [n(a), n(b)]
    return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")
}

// Top 10 pieces (largest first) plus "Everything else", which makes the pieces add up to `total`
function topTen(items, total, otherLabel) {
    const top = [...items].sort((a, b) => b.amount - a.amount).slice(0, 10)
    const rest = total - top.reduce((sum, i) => sum + i.amount, 0)
    return rest > 0.05 ? [...top, { label: otherLabel, amount: rest, other: true }] : top
}

// One bar split into shaded pieces; hover (or tap) a piece to see its name and amount
function StackedBar({ label, total, segments, dark, light, height = 34 }) {
    const [active, setActive] = useState(null)
    let left = 0
    const pieces = segments.map((seg, i) => {
        const width = (seg.amount / total) * 100
        const piece = {
            ...seg, left, width,
            color: seg.other ? "#c3cad9" : mix(dark, light, segments.length > 2 ? i / (segments.length - 2) : 0),
        }
        left += width
        return piece
    })
    const shown = active === null ? null : pieces[active]
    const tipLeft = shown ? Math.min(85, Math.max(15, shown.left + shown.width / 2)) : 0

    return (
        <div style={{ display: "grid", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                <span style={{ fontSize: 15, fontWeight: 800, color: text }}>{label}</span>
                <span style={{ fontSize: 15, fontWeight: 800, color: text, whiteSpace: "nowrap" }}>{money(total)}</span>
            </div>
            <div style={{ position: "relative" }} onMouseLeave={() => setActive(null)}>
                <div style={{ display: "flex", height, borderRadius: height, overflow: "hidden", backgroundColor: wash }}>
                    {pieces.map((p, i) => (
                        <OstCard
                            key={p.label}
                            noShadow
                            role="img"
                            aria-label={`${p.label}: ${money(p.amount)}`}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => setActive(active === i ? null : i)}
                            style={{
                                width: `${p.width}%`, height: "100%", margin: 0, padding: 0, borderRadius: 0,
                                backgroundColor: p.color, cursor: "pointer", flexShrink: 0,
                                boxShadow: i ? `inset 1px 0 0 ${white}` : "none", transition: "background-color 0.15s",
                            }}
                            // Ostrich darkens a clickable card on hover unless hoverStyle sets a colour: lighten instead,
                            // and keep the piece full size when pressed (OstCard's default press shrinks it)
                            hoverStyle={{ backgroundColor: mix(p.color, "#ffffff", 0.3) }}
                            pressedStyle={{ transform: "scale(1)" }}
                        />
                    ))}
                </div>
                {shown && (
                    <OstCard rounded noShadow style={{
                        position: "absolute", bottom: height + 8, left: `${tipLeft}%`, transform: "translateX(-50%)", zIndex: 5,
                        margin: 0, padding: "8px 12px", borderRadius: 10, backgroundColor: text, color: white,
                        boxShadow: "0 6px 18px rgba(0, 26, 69, 0.3)", cursor: "default", pointerEvents: "none",
                        maxWidth: 280, width: "max-content",
                    }}>
                        <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3 }}>{shown.label}</div>
                        <div style={{ fontSize: 15, fontWeight: 800, color: flagGold }}>
                            {money(shown.amount)} <span style={{ fontSize: 12, fontWeight: 600, color: "#c3cad9" }}>· {pct(shown.amount, total)}</span>
                        </div>
                        {shown.note && <div style={{ fontSize: 12, color: "#c3cad9", marginTop: 2 }}>{shown.note}</div>}
                    </OstCard>
                )}
            </div>
        </div>
    )
}

// A breakdown row with an optional "show details" list under it.
// `summary` rows (e.g. "same total, by what it pays for") have no bar of their own.
function BreakdownRow({ item, whole, color }) {
    const [open, setOpen] = useState(false)
    const details = item.details
    const detailsMax = details ? Math.max(...details.map((d) => Math.abs(d.amount))) : 1
    return (
        <div style={{ borderTop: `1px solid ${line}`, padding: "12px 0" }}>
            {item.summary
                ? <div style={{ fontSize: 14, fontWeight: 700, color: text }}>{item.label}</div>
                : <Bar label={item.label} amount={item.amount} max={whole} color={color} note={pct(item.amount, whole)} />}
            {details && (
                <>
                    <OstrichButton
                        {...buttonProps("light", { marginTop: 8, padding: "4px 10px", fontSize: 12 })}
                        label={open ? "Hide details" : "Show details"}
                        onClick={() => setOpen(!open)}
                    />
                    {open && (
                        <OstCard rounded noShadow style={{ margin: "10px 0 0", padding: 12, borderRadius: 10, backgroundColor: wash, borderTop: `1px solid ${line}`, borderRight: `1px solid ${line}`, borderBottom: `1px solid ${line}`, borderLeft: `1px solid ${line}`, cursor: "default", display: "grid", gap: 10 }}>
                            {details.map((d) => (
                                <Bar key={d.label} label={d.label} amount={d.amount} max={detailsMax} color={color} height={8} />
                            ))}
                            {item.detailsNote && <div style={{ fontSize: 12, color: muted, lineHeight: 1.45 }}>{item.detailsNote}</div>}
                        </OstCard>
                    )}
                </>
            )}
        </div>
    )
}

// Income vs spending bars and the two breakdowns, for one budget
function BudgetView({ view, isMobile }) {
    const { income, spending } = view
    const max = Math.max(income, spending)
    const diff = income - spending

    return (
        <div style={{ display: "grid", gap: 16 }}>

            {/* Income vs spending */}
            <Panel>
                <SectionHeading>{view.title}</SectionHeading>
                <div style={{ fontSize: 14, color: muted, margin: "-4px 0 16px", lineHeight: 1.45 }}>{view.subtitle}</div>
                <div style={{ display: "grid", gap: 18 }}>
                    {/* Each bar is as long as its share of the larger total, so the two stay comparable */}
                    <div style={{ width: `${(income / max) * 100}%` }}>
                        <StackedBar label="Expected income" total={income} height={isMobile ? 26 : 34}
                            segments={topTen(view.incomeSegments, income, view.otherIncomeLabel)}
                            dark={flagBlueDeep} light="#a9bde6" />
                    </div>
                    <div style={{ width: `${(spending / max) * 100}%` }}>
                        <StackedBar label="Expected spending" total={spending} height={isMobile ? 26 : 34}
                            segments={topTen(view.spendingSegments, spending, view.otherSpendingLabel)}
                            dark="#7a0018" light="#f0a8b5" />
                    </div>
                </div>
                <div style={{ fontSize: 12, color: muted, marginTop: 8 }}>
                    {isMobile ? "Tap" : "Hover over"} a section of a bar to see what it is. Each bar shows its 10 largest pieces.
                </div>
                <OstCard rounded noShadow style={{ margin: "18px 0 0", padding: "10px 14px", borderRadius: 10, backgroundColor: wash, borderTop: `1px solid ${line}`, borderRight: `1px solid ${line}`, borderBottom: `1px solid ${line}`, borderLeft: `5px solid ${flagGold}`, cursor: "default", fontSize: 14, color: text }}>
                    Income is projected to be <b>{money(Math.abs(diff))} {diff >= 0 ? "more" : "less"}</b> than spending. {view.extraNote}
                </OstCard>
            </Panel>

            {/* Breakdowns */}
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: 16, alignItems: "start" }}>
                <Panel>
                    <SectionHeading>Where the money comes from</SectionHeading>
                    {view.incomeBreakdown.map((b) => <BreakdownRow key={b.id} item={b} whole={income} color={INCOME_COLOR} />)}
                    <div style={{ borderTop: `1px solid ${line}`, paddingTop: 10, display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800, color: text }}>
                        <span>Total</span><span>{money(income)}</span>
                    </div>
                </Panel>

                <Panel>
                    <SectionHeading>Where the money goes</SectionHeading>
                    {view.spendingBreakdown.map((b) => <BreakdownRow key={b.id} item={b} whole={spending} color={SPENDING_COLOR} />)}
                    <div style={{ borderTop: `1px solid ${line}`, paddingTop: 10, display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800, color: text }}>
                        <span>Total</span><span>{money(spending)}</span>
                    </div>
                </Panel>
            </div>

            {/* Key terms */}
            {view.glossary?.length > 0 && (
                <Panel>
                    <SectionHeading>Key terms</SectionHeading>
                    <div style={{ display: "grid", gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: 12 }}>
                        {view.glossary.map((g) => (
                            <OstCard key={g.term} rounded noShadow style={{
                                margin: 0, padding: "12px 14px", borderRadius: 10, backgroundColor: wash, cursor: "default",
                                borderTop: `1px solid ${line}`, borderRight: `1px solid ${line}`, borderBottom: `1px solid ${line}`, borderLeft: `4px solid ${flagGold}`,
                            }}>
                                <div style={{ fontSize: 14, fontWeight: 800, color: flagBlue, marginBottom: 4 }}>{g.term}</div>
                                <div style={{ fontSize: 13, lineHeight: 1.5, color: text }}>{g.definition}</div>
                            </OstCard>
                        ))}
                    </div>
                </Panel>
            )}

            {/* Sources (not a DefinitionList: its definitions render inside <p>, which can't hold the Open button) */}
            <Panel>
                <SectionHeading>Sources</SectionHeading>
                <div style={{ display: "grid", gap: 8 }}>
                    {view.sources.map((src) => (
                        <div key={src.url} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", borderTop: `1px solid ${line}`, paddingTop: 8 }}>
                            <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 14, fontWeight: 700, color: text }}>{src.label}</div>
                                <div style={{ fontSize: 12, color: muted }}>{src.note}</div>
                            </div>
                            <OstrichButton {...buttonProps("light", { padding: "4px 10px", fontSize: 12 })} label="Open ↗"
                                onClick={() => window.open(src.url, "_blank", "noopener,noreferrer")} />
                        </div>
                    ))}
                </div>
            </Panel>
        </div>
    )
}

export default function BudgetTab({ isMobile }) {
    const [which, setWhich] = useState("Colorado")
    return (
        <div style={{ display: "grid", gap: 16 }}>
            <OstrichTabBar
                noShadow
                value={which}
                startingTabByTitle="Colorado"
                tabs={Object.keys(VIEWS).map((title) => ({
                    title,
                    onClick: () => setWhich(title),
                    activeStyle: { backgroundColor: TAB_ACTIVE_COLORS[title] },
                }))}
                style={{ borderRadius: 12, overflow: "hidden", borderTop: `1px solid ${line}`, borderRight: `1px solid ${line}`, borderBottom: `1px solid ${line}`, borderLeft: `1px solid ${line}`, backgroundColor: white, margin: 0 }}
                tabStyle={{ backgroundColor: white, borderTop: "none", borderLeft: "none", borderRight: "none", borderBottom: "4px solid transparent", height: 46, padding: "0 12px", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}
                hoverTabStyle={{ backgroundColor: "#e4e9f4" }}
                activeTabStyle={{ borderBottom: `4px solid ${flagGold}` }}
                labelStyle={{ fontFamily: font, fontSize: 15, fontWeight: 700, color: text, margin: 0, whiteSpace: "nowrap" }}
                activeLabelStyle={{ color: white }}
            />
            <BudgetView key={which} view={VIEWS[which]} isMobile={isMobile} />
        </div>
    )
}
