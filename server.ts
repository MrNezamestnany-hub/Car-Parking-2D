import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_PLAYERS_PER_ROOM = 8;

interface ServerPlayer {
  id: string;
  name: string;
  x: number;
  y: number;
  uhel: number;
  steerAngle: number;
  speed: number;
  body: string;
  color: string;
  custom?: Record<string, unknown>;
  braking: boolean;
  reversing: boolean;
  sirenOn: boolean;
  damage: number;
  finished: boolean;
  finishTime: number | null;
  bumps: number;
  levelIndex: number;
}

interface Room {
  code: string;
  name: string;
  hostId: string;
  levelIndex: number;
  players: Map<string, ServerPlayer>;
  sockets: Map<string, WebSocket>;
  createdAt: number;
}

const rooms = new Map<string, Room>();
const socketMeta = new Map<WebSocket, { id: string; roomCode: string | null; alive: boolean }>();

function makeId(len = 10): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function sanitizeText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/[<>]/g, '').slice(0, maxLen);
  return cleaned || fallback;
}

function getRoomSummaries() {
  return Array.from(rooms.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((r) => ({
      code: r.code,
      name: r.name,
      levelIndex: r.levelIndex,
      playerCount: r.players.size,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
    }));
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send failure
    }
  }
}

function broadcastRoom(room: Room, payload: Record<string, unknown>, excludeId?: string): void {
  const raw = JSON.stringify(payload);
  for (const [pid, sock] of room.sockets.entries()) {
    if (excludeId && pid === excludeId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      try {
        sock.send(raw);
      } catch {
        // Ignore
      }
    }
  }
}

function broadcastRoomList(wss: WebSocketServer): void {
  const raw = JSON.stringify({ type: 'rooms:list', rooms: getRoomSummaries() });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(raw);
      } catch {
        // Ignore
      }
    }
  }
}

function leaveCurrentRoom(ws: WebSocket, wss: WebSocketServer): void {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  room.players.delete(meta.id);
  room.sockets.delete(meta.id);

  if (room.players.size === 0) {
    rooms.delete(room.code);
  } else {
    if (room.hostId === meta.id) {
      const nextHost = room.players.keys().next().value as string | undefined;
      if (nextHost) room.hostId = nextHost;
    }
    broadcastRoom(room, {
      type: 'player:left',
      playerId: meta.id,
      hostId: room.hostId,
    });
  }
  broadcastRoomList(wss);
}

function serializeRoom(room: Room) {
  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    levelIndex: room.levelIndex,
    players: Array.from(room.players.values()),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/mp/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url ?? '';
    if (reqUrl === '/ws' || reqUrl.startsWith('/ws?')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const id = makeId(10);
    socketMeta.set(ws, { id, roomCode: null, alive: true });
    sendJson(ws, { type: 'welcome', playerId: id, rooms: getRoomSummaries() });

    ws.on('pong', () => {
      const m = socketMeta.get(ws);
      if (m) m.alive = true;
    });

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data)) as Record<string, unknown>;
      } catch {
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'room:list': {
          sendJson(ws, { type: 'rooms:list', rooms: getRoomSummaries() });
          break;
        }
        case 'room:create': {
          leaveCurrentRoom(ws, wss);
          const code = makeRoomCode();
          const roomName = sanitizeText(msg.name, `Místnost ${code}`, 28);
          const levelIndex = Math.max(0, Math.min(40, Number(msg.levelIndex) || 0));
          const pName = sanitizeText(msg.playerName, `Řidič ${id.slice(0, 3).toUpperCase()}`, 18);
          const body = sanitizeText(msg.body, 'compact', 16);
          const color = sanitizeText(msg.color, '#3b82f6', 16);

          const player: ServerPlayer = {
            id: meta.id,
            name: pName,
            x: 160,
            y: 360,
            uhel: 0,
            steerAngle: 0,
            speed: 0,
            body,
            color,
            braking: false,
            reversing: false,
            sirenOn: false,
            damage: 0,
            finished: false,
            finishTime: null,
            bumps: 0,
            levelIndex,
          };

          const room: Room = {
            code,
            name: roomName,
            hostId: meta.id,
            levelIndex,
            players: new Map([[meta.id, player]]),
            sockets: new Map([[meta.id, ws]]),
            createdAt: Date.now(),
          };
          rooms.set(code, room);
          meta.roomCode = code;
          sendJson(ws, { type: 'room:joined', room: serializeRoom(room), selfId: meta.id });
          broadcastRoomList(wss);
          break;
        }
        case 'room:join': {
          const code = sanitizeText(msg.code, '', 6).toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, { type: 'room:error', error: 'Místnost neexistuje.' });
            return;
          }
          if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
            sendJson(ws, { type: 'room:error', error: 'Místnost je plná.' });
            return;
          }
          leaveCurrentRoom(ws, wss);
          const pName = sanitizeText(msg.playerName, `Řidič ${id.slice(0, 3).toUpperCase()}`, 18);
          const body = sanitizeText(msg.body, 'compact', 16);
          const color = sanitizeText(msg.color, '#22c55e', 16);

          const player: ServerPlayer = {
            id: meta.id,
            name: pName,
            x: 160,
            y: 360,
            uhel: 0,
            steerAngle: 0,
            speed: 0,
            body,
            color,
            braking: false,
            reversing: false,
            sirenOn: false,
            damage: 0,
            finished: false,
            finishTime: null,
            bumps: 0,
            levelIndex: room.levelIndex,
          };
          room.players.set(meta.id, player);
          room.sockets.set(meta.id, ws);
          meta.roomCode = code;

          sendJson(ws, { type: 'room:joined', room: serializeRoom(room), selfId: meta.id });
          broadcastRoom(room, { type: 'player:joined', player }, meta.id);
          broadcastRoomList(wss);
          break;
        }
        case 'room:leave': {
          leaveCurrentRoom(ws, wss);
          sendJson(ws, { type: 'room:left' });
          break;
        }
        case 'room:changeLevel': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room) return;
          const levelIndex = Math.max(0, Math.min(40, Number(msg.levelIndex) || 0));
          room.levelIndex = levelIndex;
          for (const p of room.players.values()) {
            p.finished = false;
            p.finishTime = null;
            p.bumps = 0;
            p.levelIndex = levelIndex;
          }
          broadcastRoom(room, { type: 'level:changed', levelIndex });
          broadcastRoomList(wss);
          break;
        }
        case 'player:update': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room) return;
          const p = room.players.get(meta.id);
          if (!p) return;

          if (typeof msg.x === 'number' && Number.isFinite(msg.x)) p.x = msg.x;
          if (typeof msg.y === 'number' && Number.isFinite(msg.y)) p.y = msg.y;
          if (typeof msg.uhel === 'number' && Number.isFinite(msg.uhel)) p.uhel = msg.uhel;
          if (typeof msg.steerAngle === 'number' && Number.isFinite(msg.steerAngle)) {
            p.steerAngle = msg.steerAngle;
          }
          if (typeof msg.speed === 'number' && Number.isFinite(msg.speed)) p.speed = msg.speed;
          if (typeof msg.body === 'string') p.body = sanitizeText(msg.body, p.body, 16);
          if (typeof msg.color === 'string') p.color = sanitizeText(msg.color, p.color, 16);
          if (msg.custom && typeof msg.custom === 'object') {
            p.custom = msg.custom as Record<string, unknown>;
          }
          p.braking = Boolean(msg.braking);
          p.reversing = Boolean(msg.reversing);
          p.sirenOn = Boolean(msg.sirenOn);
          if (typeof msg.damage === 'number' && Number.isFinite(msg.damage)) {
            p.damage = Math.max(0, Math.min(5, Math.floor(msg.damage)));
          }
          if (typeof msg.bumps === 'number' && Number.isFinite(msg.bumps)) {
            p.bumps = Math.max(0, Math.floor(msg.bumps));
          }
          if (typeof msg.levelIndex === 'number' && Number.isFinite(msg.levelIndex)) {
            p.levelIndex = Math.max(0, Math.min(40, Math.floor(msg.levelIndex)));
          }

          broadcastRoom(room, { type: 'player:updated', player: p }, meta.id);
          break;
        }
        case 'player:honk': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room) return;
          const p = room.players.get(meta.id);
          if (!p) return;
          broadcastRoom(
            room,
            { type: 'player:honked', playerId: meta.id, name: p.name, x: p.x, y: p.y },
            meta.id
          );
          break;
        }
        case 'player:finish': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room) return;
          const p = room.players.get(meta.id);
          if (!p) return;
          const time = Number(msg.time);
          const bumps = Math.max(0, Math.floor(Number(msg.bumps) || 0));
          p.finished = true;
          p.finishTime = Number.isFinite(time) ? time : null;
          p.bumps = bumps;
          broadcastRoom(room, {
            type: 'player:finished',
            playerId: meta.id,
            name: p.name,
            time: p.finishTime,
            bumps,
          });
          break;
        }
        default:
          break;
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws, wss);
      socketMeta.delete(ws);
    });

    ws.on('error', () => {
      leaveCurrentRoom(ws, wss);
      socketMeta.delete(ws);
    });
  });

  // Periodic heartbeat to clear disconnected clients
  const heartbeat = setInterval(() => {
    for (const [ws, meta] of socketMeta.entries()) {
      if (!meta.alive) {
        leaveCurrentRoom(ws, wss);
        socketMeta.delete(ws);
        try {
          ws.terminate();
        } catch {
          // Ignore
        }
        continue;
      }
      meta.alive = false;
      try {
        ws.ping();
      } catch {
        // Ignore
      }
    }
  }, 25000);

  wss.on('close', () => clearInterval(heartbeat));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Car Parking 2D server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
