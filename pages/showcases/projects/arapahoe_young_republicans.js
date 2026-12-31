// React + Next
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import ReactModal from "react-modal";

// Jotai
import { useAtom } from "jotai";
import { directoryDataState, tabBarState } from "../../../jotai/atoms";

// Ostrich
import { OstrichTheme, OstrichButton, OstCard, OstrichCalendar, OstrichTabBar } from "@ostrich_development/ostrich-components";

// Hub
import BudgetTab from "../../../components/ArapahoeYR/BudgetTab";
import useViewport from "../../../constants/functions/useViewport";
import { ORG, EVENTS, SOCIALS, GALLERY, PRIORITIES, JOIN_EMAIL } from "../../../constants/projects/arapahoe_yr/hubData";
import {
    AYR_THEME, flagBlue, flagBlueDeep, flagRed, flagGold, white, text, muted, line, wash, font,
    buttonProps, Panel, FlagStripe, SectionHeading,
} from "../../../components/ArapahoeYR/ayrTheme";

// Header tab titles (components/global/headerBar.js)
const LOGO = "/assets/project_images/yrs/main_logo.jpeg"

const HOME = "Home"
const CALENDAR = "Calendar"
const GALLERY_TAB = "Gallery"
const BUDGET_TAB = "Colorado Budget"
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

    // Full Readable Date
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

    // Cards a given element child
    function EmptyNote({ children }) {
        return (
            <OstCard rounded noShadow style={{ backgroundColor: wash, border: `1px dashed ${line}`, borderRadius: 12, padding: "18px 16px", margin: 0, color: muted, fontSize: 14, textAlign: "center", cursor: "default" }}>
                {children}
            </OstCard>
        )
    }



////////////////////
// Main Component //
////////////////////
export default function ArapahoeYoungRepublicans() {

    ///////////
    // State //
    ///////////

    // Header tab bar (see components/global/headerBar.js)
    const [, setDirectory] = useAtom(directoryDataState)
    const [currentTab, setCurrentTab] = useAtom(tabBarState)

    // On Init
    useEffect(() => {
        setDirectory("ArapahoeYR")
        setCurrentTab(HOME)
        setToday(dateKey(new Date())) 
        if (document.getElementById("__next")) ReactModal.setAppElement("#__next")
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
   
    // Finds any upcoming Events to display
    const upcoming = useMemo(() => (today ? sorted.filter((e) => e.date >= today) : []), [sorted, today])

    // The day picked on the calendar (only days with events can be clicked)
    const [picked, setPicked] = useState(null)

    const view = [HOME, CALENDAR, GALLERY_TAB, BUDGET_TAB, SOCIALS_TAB].includes(currentTab) ? currentTab : HOME

    // Gallery: which photo is open full size (index into photos), or null
    const photos = useMemo(() => GALLERY.filter((p) => p && p.src), [GALLERY])
    const [openPhoto, setOpenPhoto] = useState(null)


    // Carousel: current slide, paused while the mouse is over it or a photo is open
    const wrap = (i) => (photos.length ? ((i % photos.length) + photos.length) % photos.length : 0)
    const [rawSlide, setSlide] = useState(0)
    const slide = wrap(rawSlide)
    const [paused, setPaused] = useState(false)
    const stepSlide = (by) => setSlide((i) => wrap(wrap(i) + by))
    useEffect(() => {
        if (view !== GALLERY_TAB || photos.length < 2 || paused || openPhoto !== null) return
        const timer = setInterval(() => stepSlide(1), 5000)
        return () => clearInterval(timer)
    }, [view, photos.length, paused, openPhoto, slide])

    // Listens to Photo Change 
    const stepPhoto = (by) => setOpenPhoto((i) => (i === null ? i : wrap(wrap(i) + by)))
    useEffect(() => {
        if (openPhoto === null) return
        const onKey = (e) => {
            if (e.key === "ArrowLeft") stepPhoto(-1)
            if (e.key === "ArrowRight") stepPhoto(1)
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [openPhoto, photos.length])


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
                    <OstCard rounded noShadow style={{ margin: 0, padding: isMobile ? 6 : 8, borderRadius: 12, backgroundColor: white, boxShadow: "0 6px 18px rgba(0, 26, 69, 0.35)", cursor: "default", lineHeight: 0 }}>
                        <img src={LOGO} alt={`${ORG.name} logo`} style={{ display: "block", width: isMobile ? 150 : 212, height: "auto" }} />
                    </OstCard>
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

                <div style={{ gridColumn: "1 / -1" }}>{renderPriorities()}</div>
            </div>
        )
    }

    // One priority area: navy header bar with a red edge, then red-dot bullets
    function PriorityCard({ area }) {
        const twoCols = area.wide && !isMobile
        return (
            <OstCard rounded noShadow style={{
                gridColumn: area.wide ? "1 / -1" : undefined, margin: 0, padding: 0, overflow: "hidden", borderRadius: 12,
                backgroundColor: wash, cursor: "default", boxShadow: "0 3px 10px rgba(0, 40, 104, 0.07)",
            }}>
                <div style={{ backgroundColor: flagBlue, borderLeft: `6px solid ${flagRed}`, padding: isMobile ? "12px 14px" : "14px 18px" }}>
                    <h3 style={{ margin: 0, fontSize: isMobile ? 18 : 21, fontWeight: 800, color: white }}>{area.title}</h3>
                </div>
                <ul style={{
                    listStyle: "none", margin: 0, padding: isMobile ? "14px 14px 16px" : "16px 20px 18px",
                    display: "grid", gridTemplateColumns: twoCols ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", gap: "10px 28px",
                }}>
                    {area.items.map((item) => (
                        <li key={item} style={{ display: "flex", gap: 10, alignItems: "baseline", fontSize: 15, lineHeight: 1.4, color: text }}>
                            <span aria-hidden style={{ width: 7, height: 7, borderRadius: 7, backgroundColor: flagRed, flexShrink: 0, transform: "translateY(-2px)" }} />
                            <span>{item}</span>
                        </li>
                    ))}
                </ul>
            </OstCard>
        )
    }

    function renderPriorities() {
        return (
            <div style={{ display: "grid", gap: 16 }}>
                <div style={{ marginTop: 8 }}>
                    <div style={{ color: flagBlue, fontSize: 13, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase" }}>{ORG.name}</div>
                    <h2 style={{ margin: "4px 0 8px", fontSize: isMobile ? 26 : 32, fontWeight: 800, color: text }}>Chapter Priorities & Goals</h2>
                    <div aria-hidden style={{ width: 90, height: 4, borderRadius: 4, backgroundColor: flagRed }} />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: 16 }}>
                    {PRIORITIES.map((area) => <PriorityCard key={area.id} area={area} />)}
                </div>

                {/* Join Today */}
                <OstCard rounded noShadow style={{
                    margin: 0, padding: isMobile ? "18px 18px" : "22px 26px", borderRadius: 12, backgroundColor: flagBlue, cursor: "default",
                    borderLeft: `6px solid ${flagRed}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap",
                }}>
                    <div>
                        <div style={{ fontSize: isMobile ? 24 : 30, fontWeight: 800, color: white }}>Join Today!</div>
                        <div style={{ fontSize: 16, color: white, opacity: 0.9, marginTop: 2 }}>{JOIN_EMAIL}</div>
                    </div>
                    <OstrichButton {...buttonProps("gold", { padding: "10px 20px", fontSize: 15 })} label="Email us"
                        onClick={() => { window.location.href = `mailto:${JOIN_EMAIL}` }} />
                </OstCard>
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

    // One photo at a time: caption on the left, photo on the right (stacked on phones)
    function renderCarousel() {
        const p = photos[slide] || photos[0]
        const many = photos.length > 1
        return (
            <OstCard
                rounded
                noShadow
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                style={{ margin: 0, padding: 0, overflow: "hidden", borderRadius: 14, border: `1px solid ${line}`, backgroundColor: white, cursor: "default" }}
            >
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "minmax(0, 1fr) minmax(0, 2fr)", minHeight: isMobile ? 0 : 380 }}>
                    {/* Caption */}
                    <div style={{
                        order: isMobile ? 2 : 1, backgroundColor: flagBlue, color: white, padding: isMobile ? "16px 18px" : "28px 26px",
                        display: "flex", flexDirection: "column", justifyContent: "center", gap: 8, borderLeft: isMobile ? "none" : `6px solid ${flagRed}`,
                    }}>
                        <div style={{ color: flagGold, fontSize: 12, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase" }}>
                            Photo {slide + 1} of {photos.length}
                        </div>
                        <div style={{ fontSize: isMobile ? 18 : 22, fontWeight: 800, lineHeight: 1.3 }}>{p.caption || ORG.name}</div>
                        {p.date && <div style={{ fontSize: 14, opacity: 0.85 }}>{longDate(p.date)}</div>}
                        {many && (
                            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                                <OstrichButton {...buttonProps("light", { padding: "6px 12px" })} label="‹ Prev" onClick={() => stepSlide(-1)} />
                                <OstrichButton {...buttonProps("gold", { padding: "6px 12px" })} label="Next ›" onClick={() => stepSlide(1)} />
                            </div>
                        )}
                    </div>

                    {/* Photo */}
                    <div style={{ order: isMobile ? 1 : 2, backgroundColor: flagBlueDeep, display: "flex", alignItems: "center", justifyContent: "center", minHeight: isMobile ? 220 : 380 }}>
                        <img
                            key={p.src}
                            src={p.src}
                            alt={p.caption || "Arapahoe Young Republicans photo"}
                            onClick={() => setOpenPhoto(slide)}
                            style={{ width: "100%", height: isMobile ? 240 : 380, objectFit: "contain", display: "block", cursor: "zoom-in" }}
                        />
                    </div>
                </div>

                {/* Photo picker: one small numbered tab per photo, the current one in flag red */}
                {many && (
                    <OstrichTabBar
                        noShadow
                        value={String(slide + 1)}
                        startingTabByIndex={0}
                        tabs={photos.map((ph, i) => ({ title: String(i + 1), flex: "0 0 auto", onClick: () => setSlide(i) }))}
                        style={{ margin: 0, padding: "8px 0", backgroundColor: wash, border: "none" }}
                        tabListStyle={{ justifyContent: "center", gap: 6, flexWrap: "wrap" }}
                        tabStyle={{ width: 28, height: 22, minHeight: 0, padding: 0, borderRadius: 11, border: "none", backgroundColor: "#d6dbe7", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", cursor: "pointer" }}
                        hoverTabStyle={{ backgroundColor: "#c3cad9" }}
                        activeTabStyle={{ width: 40, backgroundColor: flagRed }}
                        labelStyle={{ fontFamily: font, fontSize: 11, fontWeight: 800, color: muted, margin: 0, lineHeight: 1 }}
                        activeLabelStyle={{ color: white }}
                    />
                )}
            </OstCard>
        )
    }

    function renderGallery() {
        if (!photos.length) {
            return (
                <Panel>
                    <SectionHeading>Photo gallery</SectionHeading>
                    <EmptyNote>No photos yet. Check back after our next event.</EmptyNote>
                </Panel>
            )
        }
        return (
            <>
                {renderCarousel()}
                <Panel>
                    <SectionHeading>All photos</SectionHeading>
                    <div style={{ display: "grid", gridTemplateColumns: `repeat(${isMobile ? 2 : 4}, minmax(0, 1fr))`, gap: isMobile ? 8 : 14 }}>
                        {photos.map((p, i) => (
                            <OstCard
                                key={p.id || p.src}
                                rounded
                                noShadow
                                onClick={() => setOpenPhoto(i)}
                                hoverStyle={{ transform: "translateY(-2px)", boxShadow: "0 8px 18px rgba(0, 40, 104, 0.18)" }}
                                style={{ margin: 0, padding: 0, overflow: "hidden", borderRadius: 12, border: `1px solid ${line}`, backgroundColor: white, cursor: "pointer", transition: "transform 0.15s, box-shadow 0.15s" }}
                            >
                                <div style={{ aspectRatio: "1 / 1", backgroundColor: wash, overflow: "hidden" }}>
                                    <img src={p.src} alt={p.caption || "Arapahoe Young Republicans photo"} loading="lazy"
                                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                                </div>
                            </OstCard>
                        ))}
                    </div>
                </Panel>
            </>
        )
    }

    // Full-size photo with previous / next (arrow keys work too)
    function renderLightbox() {
        const p = openPhoto === null || !photos.length ? null : photos[wrap(openPhoto)]
        return (
            <ReactModal
                isOpen={Boolean(p)}
                onRequestClose={() => setOpenPhoto(null)}
                style={{
                    overlay: { zIndex: 50, backgroundColor: "rgba(0, 16, 45, 0.88)" },
                    content: {
                        inset: isMobile ? "60px 8px auto" : "70px 6% auto", padding: 0, border: "none", background: "transparent",
                        overflow: "visible", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, fontFamily: font,
                    },
                }}
            >
                {p && (
                    <>
                        <div style={{ display: "flex", flexDirection: isMobile ? "column-reverse" : "row", alignItems: "stretch", maxWidth: "100%", borderRadius: 14, overflow: "hidden", boxShadow: "0 12px 40px rgba(0,0,0,0.5)" }}>
                            <div style={{
                                backgroundColor: flagBlue, color: white, padding: isMobile ? "14px 16px" : "24px 22px", width: isMobile ? "auto" : 260,
                                display: "flex", flexDirection: "column", justifyContent: "center", gap: 6, borderLeft: isMobile ? "none" : `6px solid ${flagRed}`, boxSizing: "border-box",
                            }}>
                                <div style={{ color: flagGold, fontSize: 12, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase" }}>
                                    Photo {wrap(openPhoto) + 1} of {photos.length}
                                </div>
                                <div style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.3 }}>{p.caption || ORG.name}</div>
                                {p.date && <div style={{ fontSize: 14, opacity: 0.85 }}>{longDate(p.date)}</div>}
                            </div>
                            <div style={{ backgroundColor: flagBlueDeep, display: "flex", alignItems: "center", justifyContent: "center", minWidth: 0 }}>
                                <img src={p.src} alt={p.caption || "Arapahoe Young Republicans photo"}
                                    style={{ maxWidth: isMobile ? "100%" : "calc(88vw - 260px)", maxHeight: "72vh", display: "block" }} />
                            </div>
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                            {photos.length > 1 && <OstrichButton {...buttonProps("light")} label="‹ Previous" onClick={() => stepPhoto(-1)} />}
                            <OstrichButton {...buttonProps("gold")} label="Close" onClick={() => setOpenPhoto(null)} />
                            {photos.length > 1 && <OstrichButton {...buttonProps("light")} label="Next ›" onClick={() => stepPhoto(1)} />}
                        </div>
                    </>
                )}
            </ReactModal>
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
                                hoverStyle={live ? { transform: "translateY(-2px)", boxShadow: "0 8px 18px rgba(0, 40, 104, 0.15)" } : undefined}
                                style={{
                                    margin: 0, padding: 16, borderRadius: 12, backgroundColor: wash,
                                    // Accent line: across the top on desktop, down the left side on phones (each side set on its own)
                                    borderTop: isMobile ? `1px solid ${line}` : `5px solid ${s.color || flagBlue}`,
                                    borderLeft: isMobile ? `5px solid ${s.color || flagBlue}` : `1px solid ${line}`,
                                    borderRight: `1px solid ${line}`, borderBottom: `1px solid ${line}`,
                                    display: "flex", flexDirection: "column", gap: 10,
                                    cursor: live ? "pointer" : "default", transition: "transform 0.15s, box-shadow 0.15s",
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
                                    {...buttonProps("blue", { width: "100%" })}
                                    disabledStyle={{ backgroundColor: "#c3cad9", border: "1px solid #c3cad9", cursor: "not-allowed", boxShadow: "none" }}
                                    label={live ? "Open" : "Not linked yet"}
                                    disabled={!live}
                                    onClick={() => openLink(s.url)}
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
                    {view === GALLERY_TAB && renderGallery()}
                    {view === BUDGET_TAB && <BudgetTab isMobile={isMobile} />}
                    {view === SOCIALS_TAB && renderSocials()}
                    {/* <div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}>
                        <OstrichButton
                            {...buttonProps("ghost", { fontSize: 13 })}
                            label="← Back to all projects"
                            onClick={() => router.push("/showcases/projects/menu")}
                        />
                    </div> */}
                </div>
                {renderLightbox()}
            </div>
        </OstrichTheme>
    )
}
