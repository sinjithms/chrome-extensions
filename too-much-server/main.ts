// TOO MUCH! live race server. Rooms of up to 4 players with a 4-letter code.
// It only relays positions between players in the same room and keeps nothing.
// Run locally: deno run --allow-net main.ts   Deploy: Deno Deploy, entry point server/main.ts

const LETTERS = "ABCDEFGHJKMNPRST"; // 16 easy-to-read letters
const MAX_PLAYERS = 4;
const MAX_MSG = 512;

type Player = { id: number; name: string; look: string; ws: WebSocket; last: number };
type Room = { code: string; seed: number; host: number; players: Map<number, Player>; started: boolean; created: number };

const rooms = new Map<string, Room>();
let nextId = 1;

function newCode(): string {
  for (let tries = 0; tries < 50; tries++) {
    let c = "";
    for (let i = 0; i < 4; i++) c += LETTERS[Math.floor(Math.random() * LETTERS.length)];
    if (!rooms.has(c)) return c;
  }
  throw new Error("no free codes");
}

function clean(s: unknown, max: number): string {
  return String(s ?? "").replace(/[^\p{L}\p{N} _.-]/gu, "").slice(0, max);
}

function send(ws: WebSocket, msg: unknown) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function roster(room: Room) {
  return [...room.players.values()].map((p) => ({ id: p.id, name: p.name, look: p.look }));
}

function broadcast(room: Room, msg: unknown, except = -1) {
  for (const p of room.players.values()) if (p.id !== except) send(p.ws, msg);
}

function leave(room: Room, id: number) {
  room.players.delete(id);
  if (room.players.size === 0) { rooms.delete(room.code); return; }
  if (room.host === id) room.host = room.players.keys().next().value!;
  broadcast(room, { t: "left", id, host: room.host, players: roster(room) });
}

// rooms that sit empty or very old are cleared
setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) if (now - r.created > 3 * 3600_000) {
    for (const p of r.players.values()) try { p.ws.close(); } catch { /* gone */ }
    rooms.delete(r.code);
  }
}, 60_000);

function handle(ws: WebSocket) {
  const id = nextId++;
  let room: Room | null = null;
  ws.onmessage = (ev) => {
    if (typeof ev.data !== "string" || ev.data.length > MAX_MSG) return;
    let m: Record<string, unknown>;
    try { m = JSON.parse(ev.data); } catch { return; }
    const now = Date.now();
    switch (m.t) {
      case "create": {
        if (room) return;
        room = { code: newCode(), seed: Math.floor(Math.random() * 2 ** 31), host: id, players: new Map(), started: false, created: now };
        rooms.set(room.code, room);
        room.players.set(id, { id, name: clean(m.name, 16) || "Player", look: clean(m.look, 40), ws, last: now });
        send(ws, { t: "room", code: room.code, seed: room.seed, you: id, host: room.host, players: roster(room) });
        break;
      }
      case "join": {
        if (room) return;
        const r = rooms.get(clean(m.code, 4).toUpperCase());
        if (!r) return send(ws, { t: "error", msg: "No room with that code" });
        if (r.players.size >= MAX_PLAYERS) return send(ws, { t: "error", msg: "That room is full" });
        if (r.started) return send(ws, { t: "error", msg: "That race has already started" });
        room = r;
        r.players.set(id, { id, name: clean(m.name, 16) || "Player", look: clean(m.look, 40), ws, last: now });
        send(ws, { t: "room", code: r.code, seed: r.seed, you: id, host: r.host, players: roster(r) });
        broadcast(r, { t: "joined", players: roster(r) }, id);
        break;
      }
      case "start": {
        if (!room || room.host !== id || room.started) return;
        room.started = true;
        broadcast(room, { t: "go", delay: 3.5 });
        break;
      }
      case "again": {
        if (!room || room.host !== id) return;
        room.started = false;
        room.seed = Math.floor(Math.random() * 2 ** 31);
        broadcast(room, { t: "room", code: room.code, seed: room.seed, host: room.host, players: roster(room) });
        break;
      }
      case "pos": {
        if (!room) return;
        const p = room.players.get(id);
        if (!p || now - p.last < 60) return; // at most ~16 updates a second
        p.last = now;
        broadcast(room, { t: "pos", id, x: Number(m.x) || 0, y: Number(m.y) || 0, h: Number(m.h) || 0, s: m.s ? 1 : 0, d: Number(m.d) || 0 }, id);
        break;
      }
      case "done": {
        if (!room) return;
        broadcast(room, { t: "done", id, d: Number(m.d) || 0, score: Number(m.score) || 0 }, id);
        break;
      }
    }
  };
  ws.onclose = () => { if (room) leave(room, id); };
  ws.onerror = () => { try { ws.close(); } catch { /* gone */ } };
}

Deno.serve((req) => {
  const url = new URL(req.url);
  if (url.pathname === "/ws" && req.headers.get("upgrade")?.toLowerCase() === "websocket") {
    const { socket, response } = Deno.upgradeWebSocket(req);
    handle(socket);
    return response;
  }
  if (url.pathname === "/health") return new Response("ok");
  return new Response("TOO MUCH! race server", { headers: { "content-type": "text/plain" } });
});
