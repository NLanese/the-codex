// React
import React, { useEffect, useState } from "react";

// Jotai
import { useAtom } from "jotai";
import { directoryDataState, tabBarState } from "../../../jotai/atoms";

// Ostrich
import { OstCard } from "@ostrich_development/ostrich-components";

// Showcase Kit
import { Page, Hero, ActionButton, PillTabs, Section, Chip, Avatar, Notice, DOC, jumpTo } from "../../../components/Showcase/showcaseKit";
import { P, SubHeading, FactRow, Panel, Timeline } from "../../../components/Showcase/caseStudyKit";


/////////////
// Helpers //
/////////////

const HORIZONS = ["today", "week", "month"]

// Worst to best, with the colors each rating shows in
const TIER_LOOK = {
    smart: { label: "Smart", bg: "#dcfce9", fg: "#11733f" },
    safe: { label: "Safe", bg: "#e1efff", fg: "#1d5fa8" },
    unsafe: { label: "Unsafe", bg: "#fff1e0", fg: "#a5531c" },
    perilous: { label: "Perilous", bg: "#fdecea", fg: "#8a1c12" },
}

const signed = (x, digits = 1) => (x == null ? "—" : `${x > 0 ? "+" : ""}${Number(x).toFixed(digits)}%`)

function niceDate(iso) {
    return iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : ""
}

function niceTime(iso) {
    return iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "unknown"
}

function money(x) {
    if (x == null) return "—"
    return x >= 1000 ? x.toLocaleString(undefined, { maximumFractionDigits: 0 }) : x.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

// The last 60 closes as a tiny line
function Spark({ values, width = 120, height = 34 }) {
    if (!values || values.length < 2) return null
    const lo = Math.min(...values), hi = Math.max(...values)
    const pts = values.map((v, i) => `${(i / (values.length - 1)) * width},${height - 2 - ((v - lo) / (hi - lo || 1)) * (height - 4)}`).join(" ")
    const up = values[values.length - 1] >= values[0]
    return (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" style={{ display: "block" }}>
            <polyline points={pts} fill="none" stroke={up ? "#11733f" : "#8a1c12"} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
    )
}

function TierChip({ tier, big }) {
    const look = TIER_LOOK[tier] || TIER_LOOK.safe
    return (
        <Chip color={look.fg} background={look.bg} border={null}
              style={{ fontWeight: 800, fontSize: big ? 15 : 13, padding: big ? "4px 14px" : "3px 11px", letterSpacing: 0.3 }}>
            {look.label}
        </Chip>
    )
}

export default function MarketWatchrProjectPage() {

    ///////////
    // State //
    ///////////

        const [directory, setDirectory] = useAtom(directoryDataState)
        const [activeTab, setActiveTab] = useAtom(tabBarState)

        // "loading" | "ready" | "error"
        const [status, setStatus] = useState("loading")
        const [data, setData] = useState(null)
        const [group, setGroup] = useState("All")
        const [open, setOpen] = useState(null)      // id of the market whose details are showing

    ////////////////
    // UseEffects //
    ////////////////

        useEffect(() => {
            setDirectory("Portfolio")
            setActiveTab("Ongoing Projects")
            fetch("/api/marketWatchr/predict", { signal: AbortSignal.timeout(90000) })
                .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
                .then(({ ok, json }) => {
                    if (!ok) throw new Error(json.message)
                    setData(json)
                    setStatus("ready")
                })
                .catch((err) => {
                    console.error("MarketWatchr request failed:", err)
                    setStatus("error")
                })
        }, [])

    ////////////////
    // Renderings //
    ////////////////

        function renderHorizonCell(m, h) {
            const x = m.horizons[h]
            return (
                <div key={h} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, minWidth: 0 }}>
                    <TierChip tier={x.tier} />
                    <div style={{ fontSize: 12, color: DOC.muted, textAlign: "center" }}>
                        {h === "today" ? x.label : niceDate(x.date)}
                    </div>
                </div>
            )
        }

        function renderDetails(m) {
            const number = (label, value, sub, color) => (
                <div style={{ flex: "1 1 120px" }}>
                    <div style={{ fontSize: 11.5, letterSpacing: 1.4, textTransform: "uppercase", color: DOC.muted, fontWeight: 700 }}>{label}</div>
                    <div style={{ fontSize: 21, fontWeight: 700, color: color || DOC.ink, marginTop: 2 }}>{value}</div>
                    {sub ? <div style={{ fontSize: 12.5, color: DOC.muted }}>{sub}</div> : null}
                </div>
            )
            const s = m.setup
            return (
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${DOC.line}` }}>
                    {m.newsTake || m.reason ? (
                        <div style={{ fontSize: 15, lineHeight: 1.55, color: DOC.ink, padding: "10px 14px", backgroundColor: DOC.wash, borderRadius: 10, marginBottom: 14 }}>
                            {m.newsTake ? <div><b>News:</b> {m.newsTake}</div> : null}
                            {m.reason ? <div style={{ marginTop: m.newsTake ? 4 : 0 }}><b>Adjustment:</b> {m.reason}</div> : null}
                        </div>
                    ) : null}

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
                        {HORIZONS.map((h) => {
                            const x = m.horizons[h], mod = x.model
                            const look = TIER_LOOK[x.tier]
                            return (
                                <OstCard key={h} noShadow style={{ backgroundColor: "white", border: `1px solid ${DOC.line}`, borderTop: `5px solid ${look.fg}`, borderRadius: 12, padding: "12px 14px" }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                        <div>
                                            <div style={{ fontSize: 15, fontWeight: 700, color: DOC.ink }}>{x.label}</div>
                                            <div style={{ fontSize: 12.5, color: DOC.muted }}>{niceDate(x.date)} · {x.days} {m.symbol === "BTC-USD" ? "day" : "session"}{x.days === 1 ? "" : "s"}</div>
                                        </div>
                                        <TierChip tier={x.tier} big />
                                    </div>
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 10 }}>
                                        {number("Up chance", `${mod.upChance.toFixed(0)}%`, `normal ${mod.normal.upChance.toFixed(0)}%`)}
                                        {number("Typical move", signed(mod.typical, 2), `normal ${signed(mod.normal.typical, 2)}`)}
                                        {number("Bad case", signed(mod.badCase, 1), `normal ${signed(mod.normal.badCase, 1)}`, mod.tail >= 1.25 ? "#8a1c12" : null)}
                                    </div>
                                    <div style={{ fontSize: 12.5, color: DOC.muted, marginTop: 8 }}>
                                        Stats model: {TIER_LOOK[mod.tier].label}
                                        {x.shift ? ` → news moved it ${x.shift > 0 ? "up" : "down"} one step` : ""} · {mod.analogs} similar days
                                    </div>
                                </OstCard>
                            )
                        })}
                    </div>

                    <div style={{ fontSize: 14, lineHeight: 1.6, color: DOC.text, marginTop: 14 }}>
                        <b>Setup now:</b> 5-day {signed(s.r5)}, 20-day {signed(s.r20)}, 60-day {signed(s.r60)}, {s.drawdown.toFixed(1)}% from its 1-year high,
                        volatility {s.vol.toFixed(0)}%/yr, {signed(s.trend)} vs its 200-day average.
                        {m.similarDays?.length ? <> <b>Most similar days:</b> {m.similarDays.map(niceDate).join(", ")}.</> : null}
                    </div>

                    <div style={{ fontSize: 13, letterSpacing: 1.8, textTransform: "uppercase", color: DOC.accentDeep, fontWeight: 700, marginTop: 16 }}>Headlines</div>
                    {m.headlines?.length ? (
                        <ul style={{ margin: "6px 0 0", paddingLeft: 20 }}>
                            {m.headlines.map((n) => (
                                <li key={n.link || n.title} style={{ fontSize: 14.5, lineHeight: 1.5, marginBottom: 4 }}>
                                    <a href={n.link} target="_blank" rel="noopener noreferrer" style={{ color: DOC.ink }}>{n.title}</a>
                                    <span style={{ color: DOC.muted }}> · {n.source || "news"}{n.published ? `, ${niceTime(n.published)}` : ""}</span>
                                </li>
                            ))}
                        </ul>
                    ) : <P style={{ marginTop: 6, color: DOC.muted }}>No headlines in the last two days.</P>}
                </div>
            )
        }

        function renderMarket(m) {
            const isOpen = open === m.id
            return (
                <OstCard key={m.id} noShadow style={{ backgroundColor: "white", border: `1px solid ${DOC.line}`, borderRadius: 16, padding: "14px 18px", boxShadow: "0 4px 14px rgba(17, 1, 59, 0.06)" }}>
                    <div
                        role="button" tabIndex={0} aria-expanded={isOpen}
                        onClick={() => m.ok && setOpen(isOpen ? null : m.id)}
                        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && m.ok) { e.preventDefault(); setOpen(isOpen ? null : m.id) } }}
                        className="mw-row"
                        style={{ cursor: m.ok ? "pointer" : "default" }}
                    >
                        <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 17.5, fontWeight: 700, color: DOC.ink }}>{m.name}</div>
                            <div style={{ fontSize: 13, color: DOC.muted, marginTop: 2 }}>
                                {m.symbol} · {money(m.lastClose)}
                                {m.live?.changePct != null ? <span style={{ color: m.live.changePct >= 0 ? "#11733f" : "#8a1c12", fontWeight: 700 }}> {signed(m.live.changePct, 2)} today</span> : null}
                            </div>
                        </div>
                        <div className="mw-spark"><Spark values={m.spark} /></div>
                        {m.ok ? HORIZONS.map((h) => renderHorizonCell(m, h)) : (
                            <div style={{ gridColumn: "span 3", fontSize: 14, color: DOC.muted }}>{m.reason}</div>
                        )}
                        <div className="mw-caret" style={{ fontSize: 18, color: DOC.muted, textAlign: "right" }}>{m.ok ? (isOpen ? "▴" : "▾") : ""}</div>
                    </div>
                    {isOpen ? renderDetails(m) : null}
                </OstCard>
            )
        }

        function renderRatings() {
            if (status === "loading") {
                return <Panel><div style={{ color: DOC.muted, fontSize: 17 }}>Pulling prices and headlines, and searching history for days like today…</div></Panel>
            }
            if (status === "error" || !data) {
                return <Notice>Couldn't rate the markets right now. Please try again in a little while.</Notice>
            }
            const groups = ["All", ...Array.from(new Set(data.markets.map((m) => m.group)))]
            const shown = data.markets.filter((m) => group === "All" || m.group === group)
            return (
                <div>
                    <style>{`
                        .mw-row { display: grid; grid-template-columns: minmax(170px, 1.6fr) 120px repeat(3, minmax(90px, 1fr)) 20px; gap: 14px; align-items: center; }
                        .mw-head { display: grid; grid-template-columns: minmax(170px, 1.6fr) 120px repeat(3, minmax(90px, 1fr)) 20px; gap: 14px; padding: 0 18px; }
                        @media (max-width: 760px) {
                            .mw-row, .mw-head { grid-template-columns: 1fr repeat(3, minmax(72px, auto)); }
                            .mw-spark, .mw-caret, .mw-head-spark, .mw-head-caret { display: none; }
                        }
                    `}</style>

                    {data.summary ? <P style={{ fontSize: 17.5, marginTop: 0 }}>{data.summary}</P> : null}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
                        {data.vix ? <Chip>VIX {data.vix.level} ({data.vix.level >= 30 ? "fear" : data.vix.level >= 20 ? "nervous" : "calm"})</Chip> : null}
                        <Chip>Prices {niceTime(data.pricesFetchedAt)}</Chip>
                        <Chip>News {data.newsUpdated ? niceTime(data.newsUpdated) : "unavailable"}</Chip>
                        <Chip>{data.newsCheck === "ai" ? "News checked by AI" : "News checked by headline tone (AI unavailable)"}</Chip>
                    </div>

                    <PillTabs tabs={groups} value={group} onChange={setGroup} ariaLabel="Choose a group of markets" />

                    <div className="mw-head" style={{ marginTop: 18, fontSize: 12, letterSpacing: 1.5, textTransform: "uppercase", color: DOC.muted, fontWeight: 700 }}>
                        <div>Market</div><div className="mw-head-spark">Last 3 months</div>
                        <div style={{ textAlign: "center" }}>Today</div><div style={{ textAlign: "center" }}>End of week</div><div style={{ textAlign: "center" }}>End of month</div>
                        <div className="mw-head-caret" />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
                        {shown.map(renderMarket)}
                    </div>
                    <div style={{ fontSize: 13.5, color: DOC.muted, marginTop: 12 }}>Click a market for its numbers, the most similar days in its history, and its headlines.</div>
                </div>
            )
        }

        function renderLegend() {
            const rows = [
                ["smart", "Better odds than normal for this market, without more downside than usual."],
                ["safe", "About this market's normal risk. Nothing unusual in either direction."],
                ["unsafe", "More downside than normal: the worst outcomes after days like this were clearly bigger, or it rose less often."],
                ["perilous", "Far more downside than normal and worse odds. History says stay out for this stretch."],
            ]
            return (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
                    {rows.map(([t, text]) => (
                        <OstCard key={t} noShadow style={{ backgroundColor: TIER_LOOK[t].bg, borderRadius: 14, padding: "12px 16px" }}>
                            <div style={{ fontSize: 17, fontWeight: 800, color: TIER_LOOK[t].fg }}>{TIER_LOOK[t].label}</div>
                            <div style={{ fontSize: 14.5, lineHeight: 1.5, color: DOC.text, marginTop: 4 }}>{text}</div>
                        </OstCard>
                    ))}
                </div>
            )
        }

        function renderHowItWorks() {
            return (
                <div>
                    <SubHeading style={{ marginTop: 0 }}>The idea</SubHeading>
                    <P>
                        Markets don't repeat, but they rhyme. When chip stocks drop 12% in a week on bad news, the next day is usually wild,
                        the next week is still shaky, and a month later things have often settled. MarketWatchr looks for the days in each
                        market's own history that looked most like today, checks what happened next over each horizon, and compares that with
                        what normally happens.
                    </P>

                    <SubHeading>Pipeline</SubHeading>
                    <Timeline items={[
                        {
                            when: "Data",
                            title: "Decades of daily prices",
                            body: <P style={{ margin: "0 0 12px" }}>
                                A Python pipeline downloads every market's full daily history from Yahoo Finance into a SQLite database (the S&P 500
                                goes back to 1927), and exports it for the site. Every 12 hours the site also tops it up with the latest closes on its own.
                            </P>,
                        },
                        {
                            when: "Model",
                            title: "Similar days in history",
                            body: <P style={{ margin: "0 0 12px" }}>
                                Each day is described by six numbers: its 5-, 20- and 60-day change, how far it is below its 1-year high, how jumpy
                                it's been, and where it sits against its 200-day average. The closest 2% of past days (40 to 250 of them) are compared
                                with the market's normal moves: how often it rose, its typical move, and its bad case (the worst 10% of outcomes).
                                That's what sets each rating, and the same prices always give the same answer.
                            </P>,
                        },
                        {
                            when: "News",
                            title: "Headlines, twice a day",
                            body: <P style={{ margin: "0 0 12px" }}>
                                Each market's headlines from the last two days are pulled from Google News at most twice a day (the pipeline also
                                keeps a running archive of them in the database). An AI reads them and can move a rating by at most one step, and
                                only for fresh news the prices haven't caught up with yet, like an export ban announced after the close.
                            </P>,
                        },
                    ]} />
                    <P>
                        Back-tested on the S&P 500 and Nasdaq, the ratings separate risk well: the worst 10% of outcomes after Unsafe and
                        Perilous days were about 1.3 to 3 times as bad as after Safe and Smart days, depending on the horizon. Telling up days
                        from down days is much harder, and no model does it reliably for a single day.
                    </P>
                </div>
            )
        }

    /////////////////
    // Main Return //
    /////////////////

        return (
            <Page>
                <Hero
                    eyebrow="AI Experiment · Market Data"
                    title="MarketWatchr"
                    intro="Is now a good time to get into GPUs, banks, oil or Bitcoin? MarketWatchr rates each market Safe, Smart, Unsafe or Perilous for today, the end of the week and the end of the month, from decades of price history and the latest financial news."
                    actions={[
                        <ActionButton key="r" label="See the ratings" onClick={() => jumpTo("ratings")} />,
                        <ActionButton key="h" label="How it works" variant="ghost" onClick={() => jumpTo("how-it-works")} />,
                    ]}
                    aside={<Avatar src="/assets/icons/big/MarketWatchr.svg" alt="" size={190} />}
                />

                <FactRow facts={[
                    { label: "Prices", value: "Yahoo Finance, since 1927" },
                    { label: "News", value: "Twice a day" },
                    { label: "Horizons", value: "Today · Week · Month" },
                    { label: "Running cost", value: "$0 / month" },
                ]} />

                <Section id="ratings" eyebrow="Right now" title="Market ratings">
                    {renderRatings()}
                </Section>

                <Section id="ratings-key" eyebrow="Key" title="What the ratings mean">
                    {renderLegend()}
                </Section>

                <Section id="how-it-works" eyebrow="Under the hood" title="How it works">
                    {renderHowItWorks()}
                </Section>

                <Notice>
                    This is a data project, not financial advice. It only knows prices and headlines, history doesn't have to repeat,
                    and nobody can call a single day. Don't bet the rent on a chip.
                </Notice>
            </Page>
        )
}
