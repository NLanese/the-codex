// Glyphlings private rooms: two players battle online with a short invite code.
//
// The game runs the same battle on both computers ("lockstep"): every battle is seeded, so if both players feed it the
// same choices in the same order, both screens show exactly the same fight. The server never plays the game. It only:
//   1. hands out room codes and secret player tokens (no account needed),
//   2. keeps each player's team hidden until both have locked one in,
//   3. keeps each choice hidden until the other player has chosen too, then shows both at once.
//
// Every decision in a battle gets a number ("seq"). Each player posts exactly one entry per seq (a "pass" when they have
// nothing to choose), and an entry can't be changed once posted. A seq is revealed only when both entries are in.

import crypto from "node:crypto";

export const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // no 0/O or 1/I
export const CODE_LENGTH = 5;
export const ROOM_TTL_HOURS = 12;          // rooms untouched this long are cleared out
const MAX_TEAM_CHARS = 8000;
const MAX_INPUT_CHARS = 2000;
const MAX_SEQ = 100000;
const INPUTS_PER_POLL = 50;

class RoomError extends Error {
    constructor(status, message) { super(message); this.status = status; }
}

const fail = (status, message) => { throw new RoomError(status, message); };

function newCode() {
    let code = "";
    const bytes = crypto.randomBytes(CODE_LENGTH);
    for (let i = 0; i < CODE_LENGTH; i++) code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    return code;
}

const newToken = () => crypto.randomBytes(16).toString("hex");

function cleanCode(code) {
    const c = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (c.length !== CODE_LENGTH) fail(400, "Room codes are " + CODE_LENGTH + " letters and numbers.");
    return c;
}

function cleanVersion(v) {
    const s = String(v || "").slice(0, 64);
    if (!s) fail(400, "Missing game version.");
    return s;
}

/** Finds the room and which side (0 = the player who made it, 1 = the player who joined) the token belongs to. */
async function roomFor(db, code, token) {
    const room = await db.glyphlingsRoom.findUnique({ where: { code: cleanCode(code) } });
    if (!room) fail(404, "That room doesn't exist (or it has expired).");
    const t = String(token || "");
    if (t && t === room.hostToken) return { room, side: 0 };
    if (t && room.guestToken && t === room.guestToken) return { room, side: 1 };
    fail(403, "You're not in this room.");
}

function teamOf(room, side) { return side === 0 ? room.hostTeam : room.guestTeam; }

// ------------------------------------------------------------------ actions

async function create(db, body) {
    const version = cleanVersion(body.version);
    // Clear out old rooms while we're here (inputs first: the database relation is handled by Prisma, not MySQL).
    const cutoff = new Date(Date.now() - ROOM_TTL_HOURS * 3600 * 1000);
    const old = await db.glyphlingsRoom.findMany({ where: { updatedAt: { lt: cutoff } }, select: { id: true }, take: 200 });
    if (old.length) {
        const ids = old.map((r) => r.id);
        await db.glyphlingsInput.deleteMany({ where: { roomId: { in: ids } } });
        await db.glyphlingsRoom.deleteMany({ where: { id: { in: ids } } });
    }
    for (let attempt = 0; attempt < 8; attempt++) {
        const code = newCode();
        if (await db.glyphlingsRoom.findUnique({ where: { code } })) continue;
        const token = newToken();
        const seed = crypto.randomBytes(4).readUInt32BE(0) & 0x7fffffff;
        try {
            await db.glyphlingsRoom.create({ data: { code, hostToken: token, seed, version } });
        } catch (e) {
            if (e && e.code === "P2002") continue;   // someone took the code in the meantime
            throw e;
        }
        return { code, token, side: 0 };
    }
    fail(503, "Couldn't make a room code. Try again.");
}

async function join(db, body) {
    const code = cleanCode(body.code);
    const version = cleanVersion(body.version);
    const room = await db.glyphlingsRoom.findUnique({ where: { code } });
    if (!room) fail(404, "There's no room with the code " + code + ". Check it and try again.");
    if (room.version !== version) fail(409, "You and your friend are on different versions of Glyphlings. Both of you refresh the page, then make a new room.");
    if (room.leftSide !== null && room.leftSide !== undefined) fail(410, "That room has closed.");
    const token = newToken();
    // Only one guest: the update only goes through while the seat is empty.
    const taken = await db.glyphlingsRoom.updateMany({ where: { id: room.id, guestToken: null }, data: { guestToken: token } });
    if (!taken.count) fail(409, "That room is already full.");
    return { code, token, side: 1 };
}

async function state(db, q) {
    const { room, side } = await roomFor(db, q.code, q.token);
    const both = !!(room.hostTeam && room.guestTeam);
    return {
        side,
        seed: room.seed,
        opponentJoined: !!room.guestToken,
        myTeamReady: !!teamOf(room, side),
        opponentTeamReady: !!teamOf(room, 1 - side),
        opponentLeft: room.leftSide === 1 - side,
        ready: both,
        // Teams stay hidden until both are locked in.
        team0: both ? room.hostTeam : "",
        team1: both ? room.guestTeam : "",
    };
}

async function setTeam(db, body) {
    const { room, side } = await roomFor(db, body.code, body.token);
    const team = String(body.team || "");
    if (!team || team.length > MAX_TEAM_CHARS) fail(400, "That team can't be sent.");
    if (teamOf(room, side)) fail(409, "Your team is already locked in.");
    await db.glyphlingsRoom.update({ where: { id: room.id }, data: side === 0 ? { hostTeam: team } : { guestTeam: team } });
    return {};
}

async function postInput(db, body) {
    const { room, side } = await roomFor(db, body.code, body.token);
    const seq = Number(body.seq);
    const data = String(body.data || "");
    if (!Number.isInteger(seq) || seq < 0 || seq > MAX_SEQ) fail(400, "Bad turn number.");
    if (!data || data.length > MAX_INPUT_CHARS) fail(400, "That choice can't be sent.");
    if (!room.hostTeam || !room.guestTeam) fail(409, "The battle hasn't started yet.");
    try {
        await db.glyphlingsInput.create({ data: { roomId: room.id, seq, side, data } });
    } catch (e) {
        // Already sent (a retry after a dropped connection): the first answer stands.
        if (!(e && e.code === "P2002")) throw e;
    }
    await db.glyphlingsRoom.update({ where: { id: room.id }, data: { lastSeq: Math.max(room.lastSeq || 0, seq) } });
    return {};
}

async function getInputs(db, q) {
    const { room, side } = await roomFor(db, q.code, q.token);
    const from = Math.max(0, Number(q.from) || 0);
    const rows = await db.glyphlingsInput.findMany({
        where: { roomId: room.id, seq: { gte: from, lt: from + INPUTS_PER_POLL } },
        orderBy: [{ seq: "asc" }, { side: "asc" }],
    });
    const bySeq = new Map();
    for (const r of rows) {
        if (!bySeq.has(r.seq)) bySeq.set(r.seq, ["", ""]);
        bySeq.get(r.seq)[r.side] = r.data;
    }
    // Reveal only complete decisions, in order, with no gaps.
    const inputs = [];
    for (let s = from; bySeq.has(s); s++) {
        const [d0, d1] = bySeq.get(s);
        if (!d0 || !d1) break;
        inputs.push({ seq: s, d0, d1 });
    }
    return { inputs, opponentLeft: room.leftSide === 1 - side };
}

async function leave(db, body) {
    const { room, side } = await roomFor(db, body.code, body.token);
    if (room.leftSide === null || room.leftSide === undefined)
        await db.glyphlingsRoom.update({ where: { id: room.id }, data: { leftSide: side } });
    return {};
}

const ACTIONS = {
    create: { method: "POST", run: create },
    join: { method: "POST", run: join },
    state: { method: "GET", run: state },
    team: { method: "POST", run: setTeam },
    input: { method: "POST", run: postInput },
    inputs: { method: "GET", run: getInputs },
    leave: { method: "POST", run: leave },
};

/** The whole API: /api/glyphlings/rooms/<action>. Every answer is JSON with ok: true/false. */
export async function handleRoomRequest(db, req, res) {
    res.setHeader("Cache-Control", "no-store");
    const action = ACTIONS[String(req.query.action || "")];
    if (!action) return res.status(404).json({ ok: false, error: "Unknown action." });
    if (req.method !== action.method) return res.status(405).json({ ok: false, error: "Use " + action.method + "." });
    try {
        let body = req.body;
        if (typeof body === "string") { try { body = JSON.parse(body || "{}"); } catch { body = {}; } }
        const result = await action.run(db, action.method === "GET" ? req.query : (body || {}));
        return res.status(200).json({ ok: true, error: "", ...result });
    } catch (e) {
        if (e instanceof RoomError) return res.status(e.status).json({ ok: false, error: e.message });
        console.error("Glyphlings rooms:", e);
        // Say what kind of problem it was (never anything secret: connection strings are cut out).
        const kind = (e && (e.code || e.errorCode || e.name)) || "unknown";
        const first = String((e && e.message) || "").split("\n").map((l) => l.trim()).filter(Boolean).pop() || "";
        const detail = first.replace(/mysql:\/\/\S+/gi, "[database address]").slice(0, 160);
        return res.status(500).json({ ok: false, error: "The server had a problem: " + kind + (detail ? " - " + detail : ""), detail });
    }
}
