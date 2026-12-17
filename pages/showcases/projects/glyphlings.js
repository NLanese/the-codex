// React + Next
import React, { useEffect, useRef, useState } from "react";

// Jotai
import { useAtom } from "jotai";
import { directoryDataState, tabBarState } from "../../../jotai/atoms";

// Showcase Kit
import { Page, Hero, ActionButton, Section, Chip, Notice, DOC } from "../../../components/Showcase/showcaseKit";

// Unity WebGL build of the battle test, written here by Glyphlings' "Build Battle Test for The Codex" menu item
const GAME_SRC = "/games/glyphlings/game/index.html"

const HOW_TO_PLAY = [
    { step: "Pick a mode", detail: "Play vs CPU (five difficulties, from Easy baby to Master) or Play vs Player on one computer." },
    { step: "Build a team", detail: "Choose 4 Glyph Tablets, fill each with 2 Essences, add items that fit its slots and pick up to 5 moves. Or take a random team." },
    { step: "Pick your starters", detail: "Battles are 2v2: choose the two Glyphlings that start on the field." },
    { step: "Choose actions", detail: "Each turn, every Glyphling on the field uses a move or switches out. Moves cost Energy; if none are usable, it can regain extra Energy." },
    { step: "Watch the turn", detail: "Switches go first, then moves by priority and Speed, one at a time. Defeat all four of the other team's Glyphlings to win." },
]

const TYPES = ["Fire", "Water", "Sylvan", "Earth", "Electric", "Fey", "Abyssal", "Cosmic", "Machine", "Toxic"]


export default function GlyphlingsProjectPage() {

    ///////////
    // State //
    ///////////

        const [directory, setDirectory] = useAtom(directoryDataState)
        const [activeTab, setActiveTab] = useAtom(tabBarState)
        const frameRef = useRef(null)
        const [buildFound, setBuildFound] = useState(null)   // null = still checking
        const [frameKey, setFrameKey] = useState(0)          // bump to restart the game

    ////////////////
    // UseEffects //
    ////////////////

        useEffect(() => {
            setDirectory("Portfolio")
            setActiveTab("Ongoing Projects")
        }, [])

        // Shows a notice instead of a broken frame until the Unity build has been added
        useEffect(() => {
            fetch(GAME_SRC, { method: "HEAD" })
                .then((res) => setBuildFound(res.ok))
                .catch(() => setBuildFound(false))
        }, [])

    ///////////////
    // Functions //
    ///////////////

        function restartGame(){
            setFrameKey((k) => k + 1)
        }

        function focusGame(){
            if (frameRef.current){
                frameRef.current.focus()
            }
        }

        function goFullscreen(){
            const frame = frameRef.current
            if (frame && frame.requestFullscreen){
                frame.requestFullscreen()
            }
        }

    ////////////////
    // Renderings //
    ////////////////

        function renderGame(){
            if (buildFound === false){
                return (
                    <Notice>
                        The playable build isn't uploaded yet. In Unity, run <b>Glyphlings → Build Battle Test for The Codex</b>, then deploy.
                    </Notice>
                )
            }
            return (
                <div>
                    <div style={{ position: "relative", width: "100%", maxWidth: 1100, aspectRatio: "16 / 9", margin: "0 auto", borderRadius: 18, overflow: "hidden", backgroundColor: "#12141a", boxShadow: "0 10px 30px rgba(17, 1, 59, 0.28)" }}>
                        {buildFound ? (
                            <iframe
                                key={frameKey}
                                ref={frameRef}
                                src={GAME_SRC}
                                title="Glyphlings"
                                onLoad={focusGame}
                                allow="fullscreen; autoplay"
                                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none" }}
                            />
                        ) : null}
                    </div>
                    <p style={{ textAlign: "center", color: DOC.muted, fontSize: 15, marginTop: 12 }}>
                        Everything is played with the mouse.
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center", marginTop: 6 }}>
                        <ActionButton label="Restart" variant="dark" onClick={restartGame} />
                        <ActionButton label="Fullscreen" variant="light" onClick={goFullscreen} />
                    </div>
                </div>
            )
        }

        function renderHowToPlay(){
            return (
                <div style={{ display: "grid", gap: 14 }}>
                    {HOW_TO_PLAY.map((h, i) => (
                        <div key={h.step} style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                            <Chip mono>{i + 1}</Chip>
                            <span style={{ fontSize: 16, color: DOC.text }}><b>{h.step}.</b> {h.detail}</span>
                        </div>
                    ))}
                </div>
            )
        }

        function renderTypes(){
            return (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {TYPES.map((t) => <Chip key={t}>{t}</Chip>)}
                </div>
            )
        }

    /////////////////
    // Main Return //
    /////////////////

        return (
            <Page>
                <Hero
                    eyebrow="In the Workshop · Unity"
                    title="Glyphlings"
                    intro="A creature-battling game I'm building in Unity. Glyphlings are bound to stone Glyph Tablets; fill them with Essences to give them types, add items and moves, and battle two at a time. This early build is the battle test, playable right in your browser."
                />

                <Section id="play" eyebrow="Play" title="Battle Test">
                    {renderGame()}
                </Section>

                <Section id="how" eyebrow="How to Play" title="Building a team and battling">
                    {renderHowToPlay()}
                </Section>

                <Section id="types" eyebrow="Essences" title="Ten types">
                    {renderTypes()}
                </Section>

                <Notice>
                    Early build: expect rough edges. Works best in a desktop browser. Online play against friends is coming soon.
                </Notice>
            </Page>
        )
}
