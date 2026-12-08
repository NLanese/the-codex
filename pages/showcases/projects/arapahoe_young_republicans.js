// React + Next
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";

// Jotai
import { useAtom } from "jotai";
import { directoryDataState, tabBarState } from "../../../jotai/atoms";

// Ostrich
import { OstrichTheme, OstrichButton, OstCard, OstrichCalendar } from "@ostrich_development/ostrich-components";

// Hub
import useViewport from "../../../constants/functions/useViewport";
import { ORG, EVENTS, SOCIALS } from "../../../constants/projects/arapahoe_yr/hubData";
import {
    AYR_THEME, flagBlue, flagBlueDeep, flagRed, flagGold, white, text, muted, line, wash, font,
    buttonProps, Panel, ColoradoMark, FlagStripe, SectionHeading,
} from "../../../components/ArapahoeYR/ayrTheme";

// Header tab titles (components/global/headerBar.js)
const HOME = "Home"
const CALENDAR = "Calendar"
const SOCIALS_TAB = "Socials"

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

/////////////
// Helpers //
/////////////

const pad = (n) => String(n).padStart(2, "0")
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// "2027-01-14" -> local Date (not UTC, so the day never shifts)
function parseDate(key) {
    const [y, m, d] = String(key).split("-").map(Number)
    return new Date(y, (m || 1) - 1, d || 1)
}

function longDate(key) {
    return parseDate(key).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })
}

const openLink = (url) => window.open(url, "_blank", "noopener,noreferrer")

////////////////
// Components //
////////////////

// Date tile + title, time, place, description and an RSVP button
function EventCard({ event }) {
    const d = parseDate(event.date)
    return (
        <div style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: "10px 0" }}>
            <OstCard rounded noShadow style={{ width: 58, minWidth: 58, margin: 0, padding: 0, overflow: "hidden", textAlign: "center", border: `1px solid ${line}`, cursor: "default" }}>
                <div style={{ backgroundColor: flagRed, color: white, fontSize: 11, fontWeight: 800, letterSpacing: 1, padding: "3px 0" }}>
                    {MONTHS[d.getMonth()].slice(0, 3).toUpperCase()}
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: flagBlue, padding: "4px 0 6px" }}>{d.getDate()}</div>
            </OstCard>
            <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 17, fontWeight: 800, color: text }}>{event.title}</div>
                <div style={{ fontSize: 13, color: muted, marginTop: 2 }}>
                    {[longDate(event.date), event.time, event.location].filter(Boolean).join(" · ")}
                </div>
                {event.description && <div style={{ fontSize: 14, color: text, marginTop: 6, lineHeight: 1.45 }}>{event.description}</div>}
                {event.link && (
                    <OstrichButton {...buttonProps("red", { marginTop: 8, padding: "6px 12px", alignSelf: "flex-start" })} label="Details / RSVP →" onClick={() => openLink(event.link)} />
                )}
            </div>
        </div>
    )
}

function EmptyNote({ children }) {
    return (
        <OstCard rounded noShadow style={{ backgroundColor: wash, border: `1px dashed ${line}`, borderRadius: 12, padding: "18px 16px", margin: 0, color: muted, fontSize: 14, textAlign: "center", cursor: "default" }}>
            {children}
        </OstCard>
    )
}

export default function ArapahoeYoungRepublicans() {

    ///////////
    // State //
    ///////////

    // Header tab bar (see components/global/headerBar.js)
    const [, setDirectory] = useAtom(directoryDataState)
    const [currentTab, setCurrentTab] = useAtom(tabBarState)
    useEffect(() => {
        setDirectory("ArapahoeYR")
        setCurrentTab(HOME)
    }, [])

    const router = useRouter()
    const { width } = useViewport()
    const isMobile = width < 900

    // Events sorted by date; the calendar wants { name, desc, dateTime, color }
    const sorted = useMemo(() => [...EVENTS].filter((e) => e && e.title && e.date).sort((a, b) => a.date.localeCompare(b.date)), [])
    const calendarEvents = useMemo(() => sorted.map((e) => ({
        name: e.title,
        desc: [e.time, e.location].filter(Boolean).join(" · "),
        dateTime: parseDate(e.date),
        color: flagRed,
    })), [sorted])

    // Set on the client so the server render matches
    const [today, setToday] = useState(null)
    useEffect(() => { setToday(dateKey(new Date())) }, [])
    const upcoming = useMemo(() => (today ? sorted.filter((e) => e.date >= today) : []), [sorted, today])

    // The day picked on the calendar (only days with events can be clicked)
    const [picked, setPicked] = useState(null)

    const view = [HOME, CALENDAR, SOCIALS_TAB].includes(currentTab) ? currentTab : HOME

    ////////////////
    // Renderings //
    ////////////////

    function renderHero() {
        return (
            <OstCard rounded style={{ margin: 0, padding: 0, overflow: "hidden", borderRadius: 18, boxShadow: "0 10px 30px rgba(0, 40, 104, 0.25)", cursor: "default" }}>
                <div style={{
                    background: `linear-gradient(180deg, ${flagBlue} 0 33.3%, ${white} 33.3% 66.6%, ${flagBlue} 66.6% 100%)`,
                    display: "flex", alignItems: "center", justifyContent: "center", padding: isMobile ? "18px 0" : "26px 0",
                }}>
                    <ColoradoMark size={isMobile ? 90 : 120} />
                </div>
                <div style={{ backgroundColor: flagBlueDeep, color: white, padding: isMobile ? "18px 18px 20px" : "22px 28px 24px" }}>
                    <div style={{ color: flagGold, fontSize: 13, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase" }}>Arapahoe County, Colorado</div>
                    <h1 style={{ margin: "4px 0 6px", fontSize: isMobile ? 26 : 34, fontWeight: 800 }}>{ORG.name} Hub</h1>
                    <div style={{ opacity: 0.9, fontSize: 15, maxWidth: 700 }}>{ORG.intro}</div>
                </div>
            </OstCard>
        )
    }

    function renderHome() {
        const next = upcoming[0]
        return (
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "minmax(0, 1.3fr) minmax(0, 1fr)", gap: 16 }}>
                <Panel>
                    <SectionHeading>Next up</SectionHeading>
                    {next ? <EventCard event={next} /> : <EmptyNote>No upcoming events yet. Check back soon.</EmptyNote>}
                    <OstrichButton {...buttonProps("blue", { marginTop: 16, alignSelf: "flex-start" })} label="See the full calendar" onClick={() => setCurrentTab(CALENDAR)} />
                </Panel>

                <Panel>
                    <SectionHeading>About</SectionHeading>
                    {ORG.about.map((p, i) => (
                        <p key={i} style={{ margin: i ? "10px 0 0" : 0, fontSize: 15, lineHeight: 1.5, color: text }}>{p}</p>
                    ))}
                    <OstrichButton {...buttonProps("red", { marginTop: 16, alignSelf: "flex-start" })} label="Find us online" onClick={() => setCurrentTab(SOCIALS_TAB)} />
                </Panel>

                {upcoming.length > 1 && (
                    <Panel style={{ gridColumn: "1 / -1" }}>
                        <SectionHeading>Also coming up</SectionHeading>
                        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: 16 }}>
                            {upcoming.slice(1, 5).map((e) => <EventCard key={e.id || e.date + e.title} event={e} />)}
                        </div>
                    </Panel>
                )}
            </div>
        )
    }

    function renderCalendar() {
        const pickedEvents = picked ? sorted.filter((e) => e.date === picked) : []
        return (
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "minmax(0, 2fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
                <Panel style={{ padding: isMobile ? 12 : 20 }}>
                    <SectionHeading>Calendar</SectionHeading>
                    <FlagStripe style={{ marginBottom: 12 }} />
                    <OstrichCalendar
                        events={calendarEvents}
                        showsToday
                        showsPast
                        onEventDayClick={(evs) => { if (evs[0]?.dateTime) setPicked(dateKey(evs[0].dateTime)) }}
                        style={{ margin: 0, padding: 0, boxShadow: "none", border: "none", width: "100%", cursor: "default", fontFamily: font, color: text }}
                        headerStyle={{ fontFamily: font }}
                        gridStyle={{ gap: isMobile ? 3 : 6 }}
                        dayBoxStyle={{
                            minHeight: isMobile ? 46 : 80, margin: 0, padding: isMobile ? 4 : 6, borderRadius: 8,
                            backgroundColor: wash, border: `1px solid ${line}`, boxShadow: "none",
                            fontSize: isMobile ? 12 : 14, fontWeight: 700, color: flagBlue, overflow: "hidden",
                        }}
                    />
                </Panel>

                <div style={{ display: "grid", gap: 16 }}>
                    <Panel>
                        <SectionHeading>{picked ? longDate(picked) : "Pick an event day"}</SectionHeading>
                        {pickedEvents.length
                            ? pickedEvents.map((e) => <EventCard key={e.id || e.title} event={e} />)
                            : <EmptyNote>Click a day with an event to see its details.</EmptyNote>}
                    </Panel>
                    <Panel>
                        <SectionHeading>Upcoming</SectionHeading>
                        {upcoming.length
                            ? upcoming.slice(0, 6).map((e) => (
                                <div key={e.id || e.date + e.title} style={{ borderTop: `1px solid ${line}` }}>
                                    <EventCard event={e} />
                                </div>
                            ))
                            : <EmptyNote>No upcoming events yet.</EmptyNote>}
                    </Panel>
                </div>
            </div>
        )
    }

    function renderSocials() {
        return (
            <Panel>
                <SectionHeading>Follow along</SectionHeading>
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
                    {SOCIALS.map((s) => {
                        const live = Boolean(s.url)
                        return (
                            <OstCard
                                key={s.id}
                                rounded
                                noShadow
                                onClick={live ? () => openLink(s.url) : undefined}
                                style={{
                                    margin: 0, padding: 16, borderRadius: 12, backgroundColor: wash, border: `1px solid ${line}`,
                                    borderTop: `5px solid ${s.color || flagBlue}`, display: "flex", flexDirection: "column", gap: 10,
                                    cursor: live ? "pointer" : "default",
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <span aria-hidden style={{
                                        width: 38, height: 38, borderRadius: 10, backgroundColor: s.color || flagBlue, color: white,
                                        display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 17, flexShrink: 0,
                                    }}>
                                        {s.platform[0]}
                                    </span>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontSize: 16, fontWeight: 800, color: text }}>{s.platform}</div>
                                        <div style={{ fontSize: 13, color: muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {s.handle || (live ? s.url : "Coming soon")}
                                        </div>
                                    </div>
                                </div>
                                <OstrichButton
                                    {...buttonProps(live ? "blue" : "light", { width: "100%" })}
                                    label={live ? "Open" : "Not linked yet"}
                                    disabled={!live}
                                    onClick={() => live && openLink(s.url)}
                                />
                            </OstCard>
                        )
                    })}
                </div>
            </Panel>
        )
    }

    /////////////////
    // Main Return //
    /////////////////

    return (
        <OstrichTheme theme={AYR_THEME}>
            <div style={{ fontFamily: font, color: text, backgroundColor: "#eef1f7", minHeight: "100vh" }}>
                <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 2.5% 80px", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
                    {renderHero()}
                    {view === HOME && renderHome()}
                    {view === CALENDAR && renderCalendar()}
                    {view === SOCIALS_TAB && renderSocials()}
                    <div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}>
                        <OstrichButton
                            {...buttonProps("ghost", { fontSize: 13 })}
                            label="← Back to all projects"
                            onClick={() => router.push("/showcases/projects/menu")}
                        />
                    </div>
                </div>
            </div>
        </OstrichTheme>
    )
}
