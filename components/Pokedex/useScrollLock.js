import { useEffect } from "react";

// How many open modals are holding the lock (the details and filters modals can stack)
let holders = 0
let saved = null

// Freezes the page behind a modal while `locked` is true, then puts it back where it was.
// Pins the body in place rather than only hiding overflow, because iOS Safari still
// scrolls a body that only has overflow: hidden.
export default function useScrollLock(locked) {
    useEffect(() => {
        if (!locked || typeof window === "undefined") return
        const body = document.body
        if (holders++ === 0) {
            const y = window.scrollY
            saved = { y, style: body.getAttribute("style") }
            const gutter = window.innerWidth - document.documentElement.clientWidth   // keep the layout from shifting where scrollbars take space
            Object.assign(body.style, {
                position: "fixed", top: `-${y}px`, left: "0", right: "0", width: "100%",
                overflow: "hidden", paddingRight: gutter ? `${gutter}px` : body.style.paddingRight,
            })
        }
        return () => {
            if (--holders === 0 && saved) {
                const { y, style } = saved
                if (style === null) body.removeAttribute("style")
                else body.setAttribute("style", style)
                window.scrollTo(0, y)
                saved = null
            }
        }
    }, [locked])
}
