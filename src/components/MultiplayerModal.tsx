import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Flag,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import type { LevelData, MpRoomState, MpRoomSummary } from '../game/types';

interface MultiplayerModalProps {
  en: boolean;
  connected: boolean;
  playerName: string;
  currentLevelIndex: number;
  levels: LevelData[];
  room: MpRoomState | null;
  rooms: MpRoomSummary[];
  selfId: string;
  error: string;
  onClose: () => void;
  onSaveName: (name: string) => void;
  onRefreshRooms: () => void;
  onCreateRoom: (roomName: string, levelIndex: number, playerName: string) => void;
  onJoinRoom: (code: string, playerName: string) => void;
  onLeaveRoom: () => void;
  onChangeLevel: (levelIndex: number) => void;
  onStartPlay: () => void;
  onCopyToast: (msg: string) => void;
}

export function MultiplayerModal({
  en,
  connected,
  playerName,
  currentLevelIndex,
  levels,
  room,
  rooms,
  selfId,
  error,
  onClose,
  onSaveName,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onChangeLevel,
  onStartPlay,
  onCopyToast,
}: MultiplayerModalProps) {
  const [nameInput, setNameInput] = useState(playerName || (en ? 'Driver' : 'Řidič'));
  const [roomName, setRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [createLevelIdx, setCreateLevelIdx] = useState(currentLevelIndex);
  const [copied, setCopied] = useState(false);

  const onRefreshRef = useRef(onRefreshRooms);
  onRefreshRef.current = onRefreshRooms;

  useEffect(() => {
    onRefreshRef.current();
  }, []);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      onCopyToast(en ? `Room code ${code} copied` : `Kód místnosti ${code} zkopírován`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopyToast(code);
    }
  };

  const persistName = () => {
    const clean = nameInput.trim().slice(0, 18) || (en ? 'Driver' : 'Řidič');
    setNameInput(clean);
    onSaveName(clean);
    return clean;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#0f131a] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Users className="h-4.5 w-4.5 text-[#38bdf8]" />
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f4f5f7]">
              MULTIPLAYER
            </h2>
            <span
              className={`ml-1 h-2 w-2 rounded-full ${
                connected ? 'bg-[#22c55e]' : 'bg-[#f59e0b]'
              }`}
              title={connected ? (en ? 'Connected' : 'Připojeno') : en ? 'Connecting…' : 'Připojování…'}
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#181d26] text-zinc-300 hover:bg-[#232a36] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          {error && (
            <div className="mb-3 rounded-md border border-[#ef4444]/40 bg-[#2a1517] px-3 py-2 text-xs text-[#fca5a5]">
              {error}
            </div>
          )}

          {/* Active Room Lobby View */}
          {room ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#141922] p-3.5">
                <div>
                  <div className="text-sm font-semibold text-[#f4f5f7]">{room.name}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
                    <span>{en ? 'Room code:' : 'Kód místnosti:'}</span>
                    <span className="rounded bg-[#0b0f16] px-2 py-0.5 font-mono text-sm font-bold tracking-widest text-[#e5c158]">
                      {room.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(room.code)}
                      className="flex h-6 cursor-pointer items-center gap-1 rounded border border-white/10 bg-[#1d2330] px-2 text-[11px] text-zinc-200 hover:bg-[#283142]"
                    >
                      {copied ? <Check className="h-3 w-3 text-[#22c55e]" /> : <Copy className="h-3 w-3" />}
                      {copied ? (en ? 'Copied' : 'OK') : en ? 'Copy' : 'Kopírovat'}
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[#ef4444]/35 bg-[#241416] px-3 text-xs font-medium text-[#fca5a5] hover:bg-[#311a1d]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {en ? 'Leave' : 'Opustit'}
                </button>
              </div>

              {/* Level Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#141922] p-3">
                <span className="text-xs font-medium text-zinc-300">
                  {en ? 'Track / Level' : 'Vybraný level'}
                </span>
                <select
                  value={room.levelIndex}
                  onChange={(e) => onChangeLevel(Number(e.target.value))}
                  className="h-8 rounded-md border border-white/10 bg-[#0b0f16] px-2.5 text-xs text-zinc-100 outline-none focus:border-[#38bdf8]"
                >
                  {levels.map((lvl, idx) => (
                    <option key={lvl.id} value={idx}>
                      {en ? lvl.nameEn : lvl.nazev}
                    </option>
                  ))}
                </select>
              </div>

              {/* Players List */}
              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? `Players (${room.players.length}/8)` : `Hráči v místnosti (${room.players.length}/8)`}
                </div>
                <div className="space-y-1.5">
                  {room.players.map((p) => {
                    const isSelf = p.id === selfId;
                    const isHost = p.id === room.hostId;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-md border border-white/[0.06] bg-[#141922] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 rounded-sm border border-white/20"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="font-medium text-zinc-100">
                            {p.name}
                            {isSelf && (
                              <span className="ml-1.5 text-[10px] text-[#38bdf8]">
                                ({en ? 'you' : 'ty'})
                              </span>
                            )}
                          </span>
                          {isHost && (
                            <span className="text-[10px] font-medium uppercase tracking-wider text-[#e5c158]">
                              Host
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-zinc-400">
                          {p.finished && p.finishTime !== null ? (
                            <span className="flex items-center gap-1 text-[#22c55e]">
                              <Flag className="h-3 w-3" />
                              {p.finishTime.toFixed(1)}s
                            </span>
                          ) : (
                            <span>{Math.round(Math.abs(p.speed) * 7.2)} km/h</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onStartPlay();
                  onClose();
                }}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#f4f5f7] text-sm font-semibold text-[#0b0f14] hover:bg-white"
              >
                <Play className="h-4 w-4 fill-current" />
                {en ? 'Drive Together' : 'Hrát společně'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Nickname */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#141922] p-3">
                <label className="text-xs font-medium text-zinc-300">
                  {en ? 'Your nickname' : 'Tvoje přezdívka'}
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onBlur={persistName}
                  placeholder={en ? 'Driver' : 'Řidič'}
                  className="h-8 w-48 rounded-md border border-white/10 bg-[#0b0f16] px-2.5 text-xs text-white outline-none focus:border-[#38bdf8]"
                />
              </div>

              {/* Create & Join side by side */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2.5 rounded-lg border border-white/[0.08] bg-[#141922] p-3.5">
                  <div className="text-xs font-semibold text-zinc-100">
                    {en ? 'Create Room' : 'Vytvořit místnost'}
                  </div>
                  <input
                    type="text"
                    maxLength={28}
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder={en ? 'Room name (optional)' : 'Název místnosti (volitelné)'}
                    className="h-8 w-full rounded-md border border-white/10 bg-[#0b0f16] px-2.5 text-xs text-white outline-none focus:border-[#38bdf8]"
                  />
                  <select
                    value={createLevelIdx}
                    onChange={(e) => setCreateLevelIdx(Number(e.target.value))}
                    className="h-8 w-full rounded-md border border-white/10 bg-[#0b0f16] px-2.5 text-xs text-zinc-100 outline-none focus:border-[#38bdf8]"
                  >
                    {levels.map((lvl, idx) => (
                      <option key={lvl.id} value={idx}>
                        {en ? lvl.nameEn : lvl.nazev}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const clean = persistName();
                      onCreateRoom(
                        roomName.trim() || `${clean} lobby`,
                        createLevelIdx,
                        clean
                      );
                    }}
                    className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#f4f5f7] text-xs font-semibold text-[#0b0f14] hover:bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {en ? 'Create' : 'Vytvořit'}
                  </button>
                </div>

                <div className="flex flex-col justify-between space-y-2.5 rounded-lg border border-white/[0.08] bg-[#141922] p-3.5">
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-zinc-100">
                      {en ? 'Join by Code' : 'Připojit se kódem'}
                    </div>
                    <input
                      type="text"
                      maxLength={4}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="ABCD"
                      className="h-9 w-full rounded-md border border-white/10 bg-[#0b0f16] px-3 text-center font-mono text-sm font-bold tracking-[0.25em] text-[#e5c158] outline-none focus:border-[#38bdf8]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={joinCode.trim().length < 3}
                    onClick={() => {
                      const clean = persistName();
                      onJoinRoom(joinCode.trim().toUpperCase(), clean);
                    }}
                    className={`flex h-9 w-full items-center justify-center gap-1.5 rounded-md border text-xs font-semibold ${
                      joinCode.trim().length >= 3
                        ? 'cursor-pointer border-[#38bdf8]/40 bg-[#132536] text-[#7dd3fc] hover:bg-[#19324a]'
                        : 'cursor-not-allowed border-white/5 bg-[#1a1f28] text-zinc-500'
                    }`}
                  >
                    {en ? 'Join Room' : 'Připojit se'}
                  </button>
                </div>
              </div>

              {/* Public Rooms List */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">
                    {en ? 'Active Rooms' : 'Aktivní místnosti'} ({rooms.length})
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshRooms}
                    className="flex h-6 cursor-pointer items-center gap-1 rounded border border-white/10 bg-[#161b24] px-2 text-[11px] text-zinc-300 hover:bg-[#202735]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {en ? 'Refresh' : 'Obnovit'}
                  </button>
                </div>
                {rooms.length === 0 ? (
                  <div className="rounded-md border border-dashed border-white/[0.08] py-6 text-center text-xs text-zinc-500">
                    {en
                      ? 'No rooms open yet — create one and invite friends!'
                      : 'Zatím žádné místnosti — vytvoř první a pošli kód kamarádům!'}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {rooms.map((r) => (
                      <div
                        key={r.code}
                        className="flex items-center justify-between rounded-md border border-white/[0.07] bg-[#141922] px-3 py-2"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium text-zinc-100">
                            <span>{r.name}</span>
                            <span className="font-mono text-[10px] text-[#e5c158]">{r.code}</span>
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {levels[r.levelIndex]
                              ? en
                                ? levels[r.levelIndex].nameEn
                                : levels[r.levelIndex].nazev
                              : `Level ${r.levelIndex + 1}`}{' '}
                            · {r.playerCount}/{r.maxPlayers}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const clean = persistName();
                            onJoinRoom(r.code, clean);
                          }}
                          className="h-7 cursor-pointer rounded-md border border-white/15 bg-[#1e2634] px-3 text-xs font-medium text-zinc-100 hover:bg-[#283245]"
                        >
                          {en ? 'Join' : 'Vstoupit'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
