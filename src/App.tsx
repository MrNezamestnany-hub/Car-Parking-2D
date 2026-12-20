import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  BarChart3,
  Camera,
  Car,
  ClipboardList,
  Flame,
  Home,
  Lock,
  PencilRuler,
  Play,
  RotateCcw,
  Settings,
  Siren,
  Snowflake,
  Star,
  Terminal,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChristmasLightsBar, ChristmasSnowfall } from './components/ChristmasDecor';
import { EditorToolbar } from './components/EditorToolbar';
import { DevModal } from './components/ExtraModals';
import { GarageModal } from './components/GarageModal';
import {
  AchievementsModal,
  SettingsModal,
  StatsModal,
} from './components/InfoModals';
import { MultiplayerModal } from './components/MultiplayerModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { QuestsModal } from './components/QuestsModal';
import { WelcomeScreen } from './components/WelcomeScreen';
import { ACHIEVEMENTS, THEME_LABELS } from './game/catalog';
import { type MpUiState, ParkingGameEngine } from './game/engine';
import { levely } from './game/levels';
import { isChristmasSeason } from './game/season';
import { createDefaultSave } from './game/storage';
import type { GameMode, GameSnapshot, Gear } from './game/types';

type ActiveModal =
  | 'none'
  | 'garage'
  | 'multiplayer'
  | 'achievements'
  | 'quests'
  | 'stats'
  | 'settings'
  | 'dev';

const MODE_OPTIONS: { id: GameMode; cs: string; en: string }[] = [
  { id: 'normal', cs: 'Normální', en: 'Normal' },
  { id: 'time_attack', cs: 'Časovka', en: 'Time Attack' },
  { id: 'one_hit', cs: '1 náraz = konec', en: 'One Hit' },
  { id: 'reverse_only', cs: 'Couváním', en: 'Reverse Only' },
];

const INITIAL_SNAPSHOT: GameSnapshot = {
  screen: 'menu',
  mode: 'normal',
  levelId: levely[0].id,
  levelIndex: 0,
  levelName: levely[0].nazev,
  levelTheme: levely[0].theme,
  isCustomLevel: false,
  totalLevels: levely.length,
  speedKmh: 0,
  gear: 'D',
  time: 0,
  timeLimit: levely[0].timeLimit,
  bumps: 0,
  damage: 0,
  coinsCollected: 0,
  coinsTotal: levely[0].coins?.length ?? 0,
  completed: false,
  failed: false,
  failReason: '',
  earnedStars: 0,
  earnedCoins: 0,
  newBestTime: false,
  newlyUnlockedAchievements: [],
  insideBox: false,
  wrongDirection: false,
  requiredDir: 'any',
  sensors: { fl: 0, fr: 0, rl: 0, rr: 0 },
  gamepadConnected: false,
  musicEnabled: true,
  save: createDefaultSave(),
  allLevels: levely,
  editorTool: 'wall',
  editorTheme: 'lot',
  editorBoxDir: 'any',
  editorDirty: false,
  devModeActive: false,
  toastText: '',
  nitroFuel: 100,
  sirenActive: false,
  canUseSiren: false,
  checkpointsDone: 0,
  checkpointsTotal: 0,
  isDailyChallenge: false,
  dailyChallengeLevelIdx: 0,
  dailyChallengeDone: false,
  onOilSlick: false,
  freecamPurchased: false,
  freecamActive: false,
  freecamPrice: 40,
  mpConnected: false,
  mpRoomCode: '',
  mpPlayerCount: 0,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ParkingGameEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [mpState, setMpState] = useState<MpUiState>({
    connected: false,
    selfId: '',
    rooms: [],
    room: null,
    error: '',
  });
  const [modal, setModal] = useState<ActiveModal>('none');
  const [showWelcome, setShowWelcome] = useState(true);
  const [christmas] = useState(() => isChristmasSeason());
  const [localToast, setLocalToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const welcomeTimerRef = useRef<number | null>(null);

  const showLocalToast = (msg: string) => {
    setLocalToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setLocalToast('');
      toastTimerRef.current = null;
    }, 2600);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ParkingGameEngine(canvas, (nextSnap) => {
      setSnap(nextSnap);
    });
    engine.setMpListener((nextMp) => {
      setMpState(nextMp);
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (welcomeTimerRef.current !== null) {
        window.clearTimeout(welcomeTimerRef.current);
      }
      engine.setMpListener(null);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Automatic crisp UI SFX for buttons across menus and modals (respects data-sfx="skip")
  useEffect(() => {
    let lastHoveredBtn: HTMLButtonElement | null = null;
    const onPointerOver = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.('button') ?? null;
      if (btn === lastHoveredBtn) return;
      lastHoveredBtn = btn;
      if (!btn || btn.disabled) return;
      if (btn.dataset.sfx === 'skip') return;
      engineRef.current?.playUiSound('hover');
    };
    const onClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.('button');
      if (!btn) return;
      if (btn.dataset.sfx === 'skip') return;
      if (btn.disabled) {
        engineRef.current?.playUiSound('error');
        return;
      }
      engineRef.current?.playUiSound('click');
    };
    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  const openModalWithSfx = (next: ActiveModal) => {
    engineRef.current?.playUiSound('open');
    setModal(next);
  };

  const closeModalWithSfx = () => {
    engineRef.current?.playUiSound('close');
    setModal('none');
  };

  const handleAutoJingleAttempt = useCallback(() => {
    return engineRef.current?.playWelcomeJingle(christmas) ?? false;
  }, [christmas]);

  const handleToggleWelcomeMute = useCallback(() => {
    engineRef.current?.toggleMusic();
  }, []);

  const handleRefreshRooms = useCallback(() => {
    engineRef.current?.mpRefreshRooms();
  }, []);

  const handleEnterFromWelcome = () => {
    engineRef.current?.playUiSound('open');
    if (welcomeTimerRef.current !== null) {
      window.clearTimeout(welcomeTimerRef.current);
    }
    welcomeTimerRef.current = window.setTimeout(() => {
      setShowWelcome(false);
      welcomeTimerRef.current = null;
    }, 380);
  };

  const en = snap.save.settings.language === 'en';
  const isManual = snap.save.settings.transmission === 'manual';
  const isLastLevel = snap.levelIndex === snap.totalLevels - 1;
  const totalStars = Object.values(snap.save.records).reduce(
    (sum, r) => sum + (r.stars ?? 0),
    0
  );
  const maxStars = levely.length * 3;
  const timeLeft = Math.max(0, snap.timeLimit - snap.time);
  const activeToast = localToast || snap.toastText;
  const readyQuestsCount = (snap.save.dailyQuests ?? []).filter(
    (q) => !q.claimed && q.progress >= q.target
  ).length;

  const isLevelUnlocked = (idx: number): boolean => {
    if (idx <= 0 || idx >= levely.length) return true;
    if (snap.devModeActive || snap.save.devUnlockedAll) return true;
    const prev = levely[idx - 1];
    return Boolean(prev && snap.save.records[prev.id]?.completed);
  };

  const selectedUnlocked = isLevelUnlocked(snap.levelIndex);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0c0f14] text-[#f2f2f7]">
      {/* Active Gameplay Top HUD */}
      {snap.screen === 'hra' && (
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0d1015]/92 px-3 backdrop-blur-md sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="truncate font-display text-xl font-bold tracking-wide text-[#f2f2f7]">
              {snap.levelName}
            </span>
            {snap.isDailyChallenge ? (
              <span className="hidden text-xs font-medium text-[#ffd60a] sm:inline">
                {en ? 'Daily Challenge (+180 $)' : 'Denní výzva (+180 $)'}
              </span>
            ) : (
              snap.mode !== 'normal' && (
                <span className="hidden text-xs text-[#ffd60a] sm:inline">
                  {MODE_OPTIONS.find((m) => m.id === snap.mode)?.[en ? 'en' : 'cs']}
                </span>
              )
            )}
          </div>

          <div className="hidden items-center gap-3 font-mono text-xs tabular-nums text-zinc-300 md:flex lg:text-sm">
            <span className="whitespace-nowrap">
              <strong className="font-semibold text-[#f2f2f7]">
                {snap.speedKmh}
              </strong>{' '}
              km/h
            </span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span className="whitespace-nowrap">
              {snap.mode === 'time_attack' ? (en ? 'Left' : 'Zbývá') : en ? 'Time' : 'Čas'}:{' '}
              <strong
                className={
                  timeLeft < 10
                    ? 'font-semibold text-[#ff453a]'
                    : 'font-semibold text-[#f2f2f7]'
                }
              >
                {(snap.mode === 'time_attack' ? timeLeft : snap.time).toFixed(1)}s
              </strong>
            </span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span className="whitespace-nowrap">
              {en ? 'Bumps' : 'Nárazy'}:{' '}
              <strong
                className={
                  snap.bumps > 0
                    ? 'font-semibold text-[#ff9f0a]'
                    : 'font-semibold text-[#f2f2f7]'
                }
              >
                {snap.bumps}
              </strong>
            </span>
            {/* Compact visual damage bar (0..5) */}
            <div
              className="hidden items-center gap-0.5 lg:flex"
              title={en ? `Damage ${snap.damage}/5` : `Poškození ${snap.damage}/5`}
            >
              {[1, 2, 3, 4, 5].map((seg) => (
                <span
                  key={seg}
                  className={`h-2 w-2.5 rounded-[2px] ${
                    snap.damage >= seg
                      ? snap.damage >= 4
                        ? 'bg-[#ff453a]'
                        : 'bg-[#ff9f0a]'
                      : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
            {snap.coinsTotal > 0 && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="whitespace-nowrap text-[#ffd60a]">
                  {snap.coinsCollected}/{snap.coinsTotal} $
                </span>
              </>
            )}
            {snap.checkpointsTotal > 0 && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="whitespace-nowrap text-[#64d2ff]">
                  CP {snap.checkpointsDone}/{snap.checkpointsTotal}
                </span>
              </>
            )}
            {/* Nitro fuel bar */}
            <div
              className="hidden items-center gap-1 lg:flex"
              title={en ? 'Nitro Boost (Shift)' : 'Nitro Boost (Shift)'}
            >
              <Flame
                className={`h-3.5 w-3.5 ${
                  snap.nitroFuel > 15 ? 'text-[#38bdf8]' : 'text-zinc-500'
                }`}
              />
              <div className="h-2 w-14 overflow-hidden rounded-[2px] bg-white/15">
                <div
                  className="h-full bg-gradient-to-r from-[#38bdf8] to-[#ff9f0a] transition-[width] duration-75"
                  style={{ width: `${Math.max(0, Math.min(100, snap.nitroFuel))}%` }}
                />
              </div>
            </div>
            {snap.onOilSlick && (
              <span className="whitespace-nowrap font-sans text-xs font-semibold text-[#fbbf24]">
                {en ? 'OIL!' : 'SMYK!'}
              </span>
            )}
            {snap.insideBox && !snap.completed && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span
                  className={`whitespace-nowrap font-sans text-xs font-medium ${
                    snap.wrongDirection ? 'text-[#ff453a]' : 'text-[#64d2ff]'
                  }`}
                >
                  {snap.wrongDirection
                    ? snap.requiredDir === 'reverse'
                      ? en
                        ? 'Reverse into bay!'
                        : 'Zaparkuj pozpátku!'
                      : en
                        ? 'Face forward!'
                        : 'Zaparkuj čumákem!'
                    : en
                      ? 'Stop inside bay'
                      : 'Zastav v boxu'}
                </span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isManual && (
              <div className="mr-1 flex items-center gap-0.5 rounded-md border border-white/10 bg-[#0e1217] p-0.5">
                {(['P', 'R', 'N', 'D'] as Gear[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => engineRef.current?.setGear(g)}
                    className={`h-7 w-7 cursor-pointer rounded font-mono text-xs font-bold transition-colors ${
                      snap.gear === g
                        ? 'bg-[#ffd60a] text-[#0c0f14]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}
            {snap.canUseSiren && (
              <button
                type="button"
                data-sfx="skip"
                onClick={() => engineRef.current?.toggleSiren()}
                className={`flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium ${
                  snap.sirenActive
                    ? 'border-[#ff453a]/60 bg-[#2d1619] text-[#ff6961]'
                    : 'border-white/10 bg-[#1b2029] text-zinc-200 hover:bg-[#252c38]'
                }`}
                title={en ? 'Siren (F)' : 'Siréna (F)'}
              >
                <Siren className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">{en ? 'Siren' : 'Siréna'}</span>
              </button>
            )}
            <button
              type="button"
              data-sfx="skip"
              onClick={() => {
                if (snap.freecamPurchased) {
                  engineRef.current?.toggleFreecam();
                } else {
                  engineRef.current?.buyFreecamForCurrentLevel();
                }
              }}
              className={`flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium ${
                snap.freecamActive
                  ? 'border-[#38bdf8]/60 bg-[#122638] text-[#7dd3fc]'
                  : snap.freecamPurchased
                    ? 'border-[#38bdf8]/35 bg-[#15202d] text-[#bae6fd] hover:bg-[#1c2b3d]'
                    : 'border-white/10 bg-[#1b2029] text-zinc-200 hover:bg-[#252c38]'
              }`}
              title={
                snap.freecamPurchased
                  ? en
                    ? 'Toggle Freecam (C)'
                    : 'Přepnout Freecam (C)'
                  : en
                    ? `Buy Freecam (${snap.freecamPrice} $)`
                    : `Koupit Freecam (${snap.freecamPrice} $)`
              }
            >
              <Camera className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">
                {snap.freecamPurchased ? 'Freecam (C)' : `Freecam ${snap.freecamPrice}$`}
              </span>
            </button>
            {snap.mpRoomCode && (
              <button
                type="button"
                data-sfx="skip"
                onClick={() => openModalWithSfx('multiplayer')}
                className="flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[#38bdf8]/35 bg-[#122230] px-2.5 font-mono text-xs font-semibold text-[#7dd3fc] hover:bg-[#193044]"
                title={en ? 'Multiplayer Room' : 'Multiplayer místnost'}
              >
                <Users className="h-3.5 w-3.5" />
                <span>
                  {snap.mpRoomCode} · {snap.mpPlayerCount}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.restartLevel()}
              className="flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/10 bg-[#1b2029] px-2.5 text-xs font-medium text-zinc-200 hover:bg-[#252c38]"
              title="Restart (R)"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Restart</span>
            </button>
            <button
              type="button"
              data-sfx="skip"
              onClick={() => engineRef.current?.toggleMusic()}
              className="flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/10 bg-[#1b2029] px-2.5 text-xs font-medium text-zinc-200 hover:bg-[#252c38]"
              title="Hudba (M)"
            >
              {snap.musicEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#30d158]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-zinc-400" />
              )}
            </button>
            {snap.devModeActive && (
              <button
                type="button"
                data-sfx="skip"
                onClick={() => openModalWithSfx('dev')}
                className="flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[#ffd60a]/45 bg-[#2a2515] px-2.5 font-mono text-xs font-bold text-[#ffd60a] hover:bg-[#362f1a]"
                title="Developer Cheat Panel"
              >
                <Terminal className="h-3.5 w-3.5" />
                <span>DEV</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.openMenu()}
              className="flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/10 bg-[#1b2029] px-2.5 text-xs font-medium text-zinc-200 hover:bg-[#252c38]"
              title="Menu (Esc)"
            >
              <Home className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>
        </header>
      )}

      {/* Editor Toolbar */}
      {snap.screen === 'editor' && (
        <EditorToolbar
          tool={snap.editorTool}
          theme={snap.editorTheme}
          boxDir={snap.editorBoxDir}
          en={en}
          onTool={(t) => engineRef.current?.setEditorTool(t)}
          onTheme={(t) => engineRef.current?.setEditorTheme(t)}
          onBoxDir={(d) => engineRef.current?.setEditorBoxDir(d)}
          onSave={(name) => engineRef.current?.saveEditorLevel(name)}
          onTest={() => engineRef.current?.testCustomDraft()}
          onClear={() => engineRef.current?.clearEditorDraft()}
          onExit={() => engineRef.current?.openMenu()}
          onExportCode={() => engineRef.current?.exportEditorCode() ?? ''}
          onImportCode={(code) => engineRef.current?.importEditorCode(code) ?? false}
          onNotice={(msg) => showLocalToast(msg)}
        />
      )}

      {/* Mobile compact telemetry bar */}
      {snap.screen === 'hra' && (
        <div className="flex h-7 shrink-0 items-center justify-center gap-2.5 border-b border-white/[0.06] bg-[#0b0e13] px-2 font-mono text-xs tabular-nums text-zinc-300 md:hidden">
          <span>{snap.speedKmh} km/h</span>
          <span className="text-zinc-600">·</span>
          <span>{(snap.mode === 'time_attack' ? timeLeft : snap.time).toFixed(1)}s</span>
          <span className="text-zinc-600">·</span>
          <span>
            {en ? 'Bumps' : 'Nár'}: {snap.bumps}
          </span>
          {snap.coinsTotal > 0 && (
            <>
              <span className="text-zinc-600">·</span>
              <span className="text-[#ffd60a]">
                {snap.coinsCollected}/{snap.coinsTotal} $
              </span>
            </>
          )}
          {snap.checkpointsTotal > 0 && (
            <>
              <span className="text-zinc-600">·</span>
              <span className="text-[#64d2ff]">
                CP {snap.checkpointsDone}/{snap.checkpointsTotal}
              </span>
            </>
          )}
          <span className="text-zinc-600">·</span>
          <span className="text-[#38bdf8]">N {Math.round(snap.nitroFuel)}%</span>
          {snap.onOilSlick && (
            <>
              <span className="text-zinc-600">·</span>
              <span className="font-semibold text-[#fbbf24]">
                {en ? 'OIL' : 'SMYK'}
              </span>
            </>
          )}
        </div>
      )}

      {/* Main Live Canvas Stage */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          className={`block h-full w-full ${
            snap.screen === 'editor' ? 'cursor-crosshair' : ''
          }`}
        />

        {/* MENU OVERLAY */}
        {snap.screen === 'menu' && (
          <div className="absolute inset-0 flex items-center justify-center overflow-y-auto p-3 sm:p-4">
            {christmas && !showWelcome && <ChristmasSnowfall count={28} />}
            <div
              className={`relative z-30 w-full max-w-5xl overflow-hidden rounded-xl border bg-[#0e1116]/94 p-4 shadow-2xl backdrop-blur-md sm:p-6 ${
                christmas ? 'border-[#e8d5b5]/20' : 'border-white/[0.08]'
              }`}
            >
              {christmas && (
                <div className="pointer-events-none absolute inset-x-0 top-0 border-b border-white/[0.05] bg-black/20">
                  <ChristmasLightsBar count={20} />
                </div>
              )}
              {/* Top Profile Strip */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 border-b pb-4 ${
                  christmas ? 'border-white/[0.08] pt-3' : 'border-white/[0.08]'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-display text-4xl font-bold tracking-[0.04em] text-[#f4f5f7] sm:text-5xl">
                      CAR PARKING{' '}
                      <span className={christmas ? 'text-[#c94141]' : 'text-[#22c55e]'}>
                        2D
                      </span>
                    </h1>
                    {christmas && (
                      <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#e8d5b5]/90">
                        <Snowflake className="h-3 w-3 opacity-80" />
                        {en ? 'Winter Edition' : 'Vánoční edice'}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-zinc-400">
                    <span className="font-medium text-[#e5c158]">{snap.save.coins} $</span>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span className="flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-[#e5c158] text-[#e5c158]" />
                      {totalStars}/{maxStars}
                    </span>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span>
                      {snap.save.achievements.length}/{ACHIEVEMENTS.length}{' '}
                      {en ? 'achievements' : 'úspěchů'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-sfx="skip"
                    onClick={() => openModalWithSfx('garage')}
                    className="flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.09] bg-[#161a22] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-[#1e232e] hover:text-white"
                  >
                    <Car className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{en ? 'Garage' : 'Garáž'}</span>
                  </button>
                  <button
                    type="button"
                    data-sfx="skip"
                    onClick={() => openModalWithSfx('multiplayer')}
                    className={`flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-xs font-medium transition-colors ${
                      snap.mpRoomCode
                        ? 'border-[#38bdf8]/45 bg-[#122333] text-[#7dd3fc] hover:bg-[#183047]'
                        : 'border-white/[0.09] bg-[#161a22] text-zinc-200 hover:border-white/20 hover:bg-[#1e232e] hover:text-white'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5 text-[#38bdf8]" />
                    <span>
                      {snap.mpRoomCode
                        ? `${snap.mpRoomCode} (${snap.mpPlayerCount})`
                        : 'Multiplayer'}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-sfx="skip"
                    onClick={() => openModalWithSfx('quests')}
                    className="relative flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.09] bg-[#161a22] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-[#1e232e] hover:text-white"
                  >
                    <ClipboardList className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{en ? 'Quests' : 'Úkoly'}</span>
                    {readyQuestsCount > 0 && (
                      <span className="ml-0.5 font-mono text-[11px] font-semibold text-[#22c55e]">
                        {readyQuestsCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    data-sfx="skip"
                    onClick={() => openModalWithSfx('achievements')}
                    className="flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.09] bg-[#161a22] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-[#1e232e] hover:text-white"
                  >
                    <Award className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{en ? 'Awards' : 'Úspěchy'}</span>
                  </button>
                  <button
                    type="button"
                    data-sfx="skip"
                    onClick={() => {
                      engineRef.current?.playUiSound('open');
                      engineRef.current?.openEditor();
                    }}
                    className="flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.09] bg-[#161a22] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-[#1e232e] hover:text-white"
                  >
                    <PencilRuler className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Editor</span>
                  </button>
                  <button
                    type="button"
                    data-sfx="skip"
                    onClick={() => openModalWithSfx('stats')}
                    className="flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.09] bg-[#161a22] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-[#1e232e] hover:text-white"
                    title={en ? 'Stats & Backup' : 'Statistiky a záloha'}
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="hidden md:inline">
                      {en ? 'Stats' : 'Statistiky'}
                    </span>
                  </button>
                  {snap.devModeActive && (
                    <button
                      type="button"
                      data-sfx="skip"
                      onClick={() => openModalWithSfx('dev')}
                      className="flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#e5c158]/35 bg-[#201c12] px-3 font-mono text-xs font-semibold text-[#e5c158] hover:bg-[#2a2417]"
                      title="Developer Cheat Panel"
                    >
                      <Terminal className="h-3.5 w-3.5" />
                      <span>DEV</span>
                    </button>
                  )}
                  <PWAInstallButton en={en} />
                  <button
                    type="button"
                    data-sfx="skip"
                    onClick={() => openModalWithSfx('settings')}
                    className="flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.09] bg-[#161a22] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-[#1e232e] hover:text-white"
                    title={en ? 'Settings' : 'Nastavení'}
                  >
                    <Settings className="h-3.5 w-3.5 text-zinc-400" />
                  </button>
                </div>
              </div>

              {/* Game Mode Selector + Primary CTA */}
              <div className="mt-4 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-white/[0.06] bg-[#0a0d12] p-1">
                  {MODE_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => engineRef.current?.setMode(m.id)}
                      className={`cursor-pointer whitespace-nowrap rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors ${
                        snap.mode === m.id
                          ? 'bg-[#1e242f] text-[#f4f5f7]'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {en ? m.en : m.cs}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-sfx="skip"
                    onClick={() => engineRef.current?.startDailyChallenge()}
                    className={`flex h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border px-4 text-xs font-medium transition-colors ${
                      snap.dailyChallengeDone
                        ? 'border-white/[0.08] bg-[#14181f] text-zinc-400 hover:bg-[#1a1f28]'
                        : 'border-white/[0.1] bg-[#161a22] text-zinc-100 hover:border-[#e5c158]/40 hover:bg-[#1d222c]'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        snap.dailyChallengeDone ? 'text-zinc-500' : 'fill-[#e5c158] text-[#e5c158]'
                      }`}
                    />
                    <span>
                      {snap.dailyChallengeDone
                        ? en
                          ? 'Daily Done'
                          : 'Výzva splněna'
                        : en
                          ? 'Daily +180 $'
                          : 'Denní výzva +180 $'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-sfx="skip"
                    disabled={!selectedUnlocked || snap.freecamPurchased}
                    onClick={() => engineRef.current?.buyFreecamForCurrentLevel()}
                    className={`flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-3.5 text-xs font-medium transition-colors ${
                      snap.freecamPurchased
                        ? 'cursor-default border-[#38bdf8]/40 bg-[#122332] text-[#7dd3fc]'
                        : selectedUnlocked
                          ? 'cursor-pointer border-white/[0.1] bg-[#161a22] text-zinc-100 hover:border-[#38bdf8]/45 hover:bg-[#1b2430]'
                          : 'cursor-not-allowed border-white/[0.05] bg-[#14171d] text-zinc-500'
                    }`}
                    title={
                      en
                        ? 'Unlock Freecam scouting (press C) for this level'
                        : 'Odemkne rozhlížení kamerou (klávesa C) pro tento level'
                    }
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>
                      {snap.freecamPurchased
                        ? en
                          ? 'Freecam ready'
                          : 'Freecam koupen'
                        : `Freecam · ${snap.freecamPrice} $`}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-sfx="skip"
                    disabled={!selectedUnlocked}
                    onClick={() => engineRef.current?.startLevel(snap.levelIndex)}
                    className={`flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md px-5 text-sm font-semibold tracking-wide transition-colors ${
                      selectedUnlocked
                        ? christmas
                          ? 'cursor-pointer bg-[#b93232] text-white hover:bg-[#cc3939]'
                          : 'cursor-pointer bg-[#f4f5f7] text-[#0a0d12] hover:bg-white'
                        : 'cursor-not-allowed bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    {selectedUnlocked ? (
                      <Play className="h-4 w-4 fill-current" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                    <span>
                      {en ? 'Play' : 'Hrát'} — {snap.levelName}
                    </span>
                  </button>
                </div>
              </div>

              {/* Level Selector Grid (20 core + custom tracks, sequential locking) */}
              <div className="mt-4 grid max-h-[54vh] grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {snap.allLevels.map((lvl, idx) => {
                  const isActive = snap.levelIndex === idx;
                  const isBonus = lvl.id === 'lvl-10';
                  const unlocked = isLevelUnlocked(idx);
                  const hasTraffic = (lvl.traffic?.length ?? 0) > 0;
                  const rec = snap.save.records[lvl.id];
                  const themeLabel = THEME_LABELS[lvl.theme][en ? 'en' : 'cs'];
                  return (
                    <div
                      key={lvl.id}
                      className={`group relative flex flex-col justify-between overflow-hidden rounded-md border p-3 text-left transition-colors ${
                        !unlocked
                          ? 'cursor-not-allowed border-white/[0.04] bg-[#11141a] opacity-55'
                          : isActive
                            ? 'cursor-pointer border-white/25 bg-[#1c222c]'
                            : isBonus
                              ? 'cursor-pointer border-[#e5b94c]/30 bg-[#1a1813] hover:border-[#e5b94c]/55 hover:bg-[#221f18]'
                              : 'cursor-pointer border-white/[0.07] bg-[#14181f] hover:border-white/20 hover:bg-[#1a1f28]'
                      }`}
                      onClick={() => engineRef.current?.selectLevel(idx)}
                      onDoubleClick={() => {
                        if (unlocked) engineRef.current?.startLevel(idx);
                      }}
                    >
                      {isActive && unlocked && (
                        <span
                          aria-hidden="true"
                          className={`absolute inset-y-0 left-0 w-[3px] ${
                            christmas ? 'bg-[#c94141]' : 'bg-[#22c55e]'
                          }`}
                        />
                      )}
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`truncate text-[13px] font-semibold ${
                            !unlocked
                              ? 'text-zinc-500'
                              : isBonus
                                ? 'text-[#e8c66b]'
                                : 'text-[#f2f4f7]'
                          }`}
                        >
                          {en ? lvl.nameEn : lvl.nazev}
                        </span>
                        {!unlocked ? (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                        ) : lvl.isCustom ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              engineRef.current?.deleteCustomLevel(lvl.id);
                            }}
                            className="cursor-pointer text-zinc-500 hover:text-[#ef4444]"
                            title={en ? 'Delete custom track' : 'Smazat trať'}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>

                      <div className="mt-1 truncate text-[11px] text-zinc-400">
                        {!unlocked
                          ? en
                            ? 'Finish previous level'
                            : 'Dokonči předchozí level'
                          : isBonus
                            ? `${lvl.coins?.length ?? 28} ${en ? 'coins' : 'mincí'} · Bonus`
                            : `${themeLabel}${
                                hasTraffic
                                  ? ` · ${en ? 'Traffic' : 'Provoz'}`
                                  : lvl.box.requiredDir === 'reverse'
                                    ? ` · ${en ? 'Reverse' : 'Couvání'}`
                                    : lvl.world && lvl.world.w > 1280
                                      ? ` · ${en ? 'Large' : 'Velká'}`
                                      : ''
                              }`}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map((st) => (
                            <Star
                              key={st}
                              className={`h-3 w-3 ${
                                (rec?.stars ?? 0) >= st
                                  ? 'fill-[#e5c158] text-[#e5c158]'
                                  : 'text-zinc-700'
                              }`}
                            />
                          ))}
                        </div>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            isBonus && unlocked ? 'text-[#e8c66b]' : 'text-zinc-400'
                          }`}
                        >
                          {rec?.bestTime !== null && rec?.bestTime !== undefined
                            ? `${rec.bestTime.toFixed(1)}s`
                            : `${lvl.coinReward}$`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quiet unboxed footer line */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-[11px] text-zinc-400">
                <div>
                  WASD / {en ? 'Arrows: drive' : 'Šipky: jízda'} · Shift: nitro ·{' '}
                  {en ? 'Space: handbrake' : 'Mezerník: ruční brzda'} · H:{' '}
                  {en ? 'horn' : 'klakson'} · F: {en ? 'siren' : 'siréna'}
                  {isManual && ` · Q/E: ${en ? 'gears' : 'řazení'}`}
                </div>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.honk()}
                    className="cursor-pointer transition-colors hover:text-zinc-100"
                  >
                    {en ? 'Honk (H)' : 'Zatroubit (H)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleMusic()}
                    className="cursor-pointer transition-colors hover:text-zinc-100"
                  >
                    {en ? 'Audio' : 'Zvuk'}: {snap.musicEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VICTORY BANNER */}
        {snap.screen === 'hra' && snap.completed && (
          <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center px-4">
            <div className="pointer-events-auto flex w-full max-w-xl flex-col gap-3 rounded-xl border border-[#30d158]/50 bg-[#12171e]/95 px-6 py-4 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-display text-3xl font-bold tracking-wide text-[#30d158]">
                    {en ? 'Parked!' : 'Zaparkováno!'}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((st) => (
                      <Star
                        key={st}
                        className={`h-5 w-5 ${
                          snap.earnedStars >= st
                            ? 'fill-[#ffd60a] text-[#ffd60a]'
                            : 'text-zinc-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="mt-1 font-mono text-xs tabular-nums text-zinc-300">
                  {snap.time.toFixed(1)}s · {en ? 'Bumps' : 'Nárazy'}:{' '}
                  {snap.bumps} ·{' '}
                  <span className="text-[#ffd60a]">+{snap.earnedCoins} $</span>
                  {snap.newBestTime && (
                    <span className="ml-2 font-sans font-medium text-[#64d2ff]">
                      {en ? 'New Best & Ghost!' : 'Nový rekord + Ghost!'}
                    </span>
                  )}
                </div>
                {snap.newlyUnlockedAchievements.length > 0 && (
                  <div className="mt-1 text-xs text-[#30d158]">
                    {en ? 'Achievement unlocked: ' : 'Nový úspěch: '}
                    {snap.newlyUnlockedAchievements
                      .map((id) => {
                        const a = ACHIEVEMENTS.find((x) => x.id === id);
                        return a ? (en ? a.titleEn : a.titleCs) : id;
                      })
                      .join(', ')}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartLevel()}
                  className="h-9 cursor-pointer whitespace-nowrap rounded-md border border-white/15 bg-[#1d232d] px-3.5 text-xs font-medium text-zinc-200 hover:bg-[#272f3d]"
                >
                  {en ? 'Retry (R)' : 'Znovu (R)'}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.nextLevel()}
                  className="h-9 cursor-pointer whitespace-nowrap rounded-md bg-[#30d158] px-4 text-xs font-semibold text-[#0b120d] hover:brightness-110"
                >
                  {isLastLevel
                    ? en
                      ? 'Play #1 (N)'
                      : 'Hrát od 1. (N)'
                    : en
                      ? 'Next (N)'
                      : 'Další level (N)'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FAIL BANNER */}
        {snap.screen === 'hra' && snap.failed && (
          <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center px-4">
            <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-4 rounded-xl border border-[#ff453a]/50 bg-[#1a1315]/95 px-6 py-4 backdrop-blur-sm">
              <div>
                <div className="font-display text-2xl font-bold tracking-wide text-[#ff453a]">
                  {snap.failReason === 'time'
                    ? en
                      ? 'Time Expired!'
                      : 'Čas vypršel!'
                    : en
                      ? 'Crashed!'
                      : 'Náraz!'}
                </div>
                <div className="text-xs text-zinc-300">
                  {en ? 'Try again with clean precision.' : 'Zkus to znovu čistěji.'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.restartLevel()}
                className="h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-md bg-[#ff453a] px-4 text-xs font-semibold text-white hover:brightness-110"
              >
                {en ? 'Retry (R)' : 'Znovu (R)'}
              </button>
            </div>
          </div>
        )}

        {/* Touch controls on mobile */}
        {snap.screen === 'hra' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex items-end justify-between px-3 sm:hidden">
            <div className="pointer-events-auto flex gap-2">
              <button
                type="button"
                aria-label="Doleva"
                onPointerDown={() => engineRef.current?.setTouchInput({ left: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ left: false })}
                onPointerLeave={() => engineRef.current?.setTouchInput({ left: false })}
                className="flex h-12 w-12 items-center justify-center rounded-lg border border-white/15 bg-[#151a22]/85 text-zinc-100"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Doprava"
                onPointerDown={() => engineRef.current?.setTouchInput({ right: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ right: false })}
                onPointerLeave={() => engineRef.current?.setTouchInput({ right: false })}
                className="flex h-12 w-12 items-center justify-center rounded-lg border border-white/15 bg-[#151a22]/85 text-zinc-100"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
            <div className="pointer-events-auto flex gap-2">
              <button
                type="button"
                aria-label="Brzda"
                onPointerDown={() => engineRef.current?.setTouchInput({ down: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ down: false })}
                onPointerLeave={() => engineRef.current?.setTouchInput({ down: false })}
                className="flex h-12 w-12 items-center justify-center rounded-lg border border-white/15 bg-[#151a22]/85 text-zinc-100"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Plyn"
                onPointerDown={() => engineRef.current?.setTouchInput({ up: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ up: false })}
                onPointerLeave={() => engineRef.current?.setTouchInput({ up: false })}
                className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#30d158]/40 bg-[#30d158]/20 text-[#30d158]"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}

        {/* MODALS */}
        {modal === 'garage' && (
          <GarageModal
            save={snap.save}
            onClose={closeModalWithSfx}
            onSelectOrBuyCar={(id) => engineRef.current?.buyOrSelectCar(id)}
            onBuyUpgrade={(k) => engineRef.current?.buyUpgrade(k)}
            onCustomize={(p) => engineRef.current?.updateCustomization(p)}
            onHonk={() => engineRef.current?.honk()}
          />
        )}
        {modal === 'quests' && (
          <QuestsModal
            save={snap.save}
            onClose={closeModalWithSfx}
            onClaimQuest={(id) => engineRef.current?.claimDailyQuest(id)}
          />
        )}
        {modal === 'achievements' && (
          <AchievementsModal save={snap.save} onClose={closeModalWithSfx} />
        )}
        {modal === 'stats' && (
          <StatsModal
            save={snap.save}
            onClose={closeModalWithSfx}
            onExport={() => engineRef.current?.exportSave() ?? '{}'}
            onImport={(raw) => engineRef.current?.importSave(raw) ?? false}
            onReset={() => engineRef.current?.resetAllProgress()}
          />
        )}
        {modal === 'settings' && (
          <SettingsModal
            save={snap.save}
            gamepadConnected={snap.gamepadConnected}
            onClose={closeModalWithSfx}
            onUpdate={(p) => engineRef.current?.updateSettings(p)}
            onFactoryReset={() => engineRef.current?.resetAllProgress()}
          />
        )}
        {modal === 'multiplayer' && (
          <MultiplayerModal
            en={en}
            connected={mpState.connected}
            playerName={snap.save.playerName ?? ''}
            currentLevelIndex={snap.levelIndex}
            levels={snap.allLevels}
            room={mpState.room}
            rooms={mpState.rooms}
            selfId={mpState.selfId}
            error={mpState.error}
            onClose={closeModalWithSfx}
            onSaveName={(name) => engineRef.current?.mpSetPlayerName(name)}
            onRefreshRooms={handleRefreshRooms}
            onCreateRoom={(roomName, idx, pName) =>
              engineRef.current?.mpCreateRoom(roomName, idx, pName)
            }
            onJoinRoom={(code, pName) => engineRef.current?.mpJoinRoom(code, pName)}
            onLeaveRoom={() => engineRef.current?.mpLeaveRoom()}
            onChangeLevel={(idx) => engineRef.current?.mpChangeLevel(idx)}
            onStartPlay={() => engineRef.current?.mpStartPlay()}
            onCopyToast={(msg) => showLocalToast(msg)}
          />
        )}
        {modal === 'dev' && (
          <DevModal
            en={en}
            inGame={snap.screen === 'hra'}
            levelsUnlocked={Boolean(snap.save.devUnlockedAll)}
            onClose={closeModalWithSfx}
            onUnlockAllLevels={() => engineRef.current?.devUnlockAllLevels()}
            onUnlockAllCars={() => engineRef.current?.devUnlockAllCars()}
            onAddCoins={() => engineRef.current?.devAddCoins(1000)}
            onMaxUpgrades={() => engineRef.current?.devMaxUpgrades()}
            onCompleteLevel={() => engineRef.current?.devCompleteCurrentLevel()}
            onResetCheats={() => engineRef.current?.devResetCheats()}
          />
        )}

        {/* Toast Notification */}
        {activeToast && (
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-40 flex justify-center px-4">
            <div className="rounded-md border border-white/[0.12] bg-[#101318]/95 px-4 py-2 text-xs font-medium text-zinc-100 shadow-xl backdrop-blur-md">
              {activeToast}
            </div>
          </div>
        )}

        {/* Animated Welcome Screen with Automatic Once-Only Jingle */}
        {showWelcome && (
          <WelcomeScreen
            en={en}
            christmas={christmas}
            soundMuted={!snap.musicEnabled}
            onAutoJingleAttempt={handleAutoJingleAttempt}
            onToggleMute={handleToggleWelcomeMute}
            onEnter={handleEnterFromWelcome}
          />
        )}
      </main>

      {/* Quiet Desktop Controls Bar */}
      {snap.screen === 'hra' && (
        <footer className="relative hidden h-8 shrink-0 items-center justify-center gap-3 border-t border-white/[0.06] bg-[#0b0e13]/95 px-4 text-[11px] text-zinc-400 backdrop-blur-md sm:flex">
          <span>WASD / {en ? 'Arrows: drive' : 'Šipky: jízda'}</span>
          <span className="text-zinc-600">·</span>
          <span>Shift: nitro</span>
          <span className="text-zinc-600">·</span>
          <span>{en ? 'Space: handbrake' : 'Mezerník: ruční brzda'}</span>
          <span className="text-zinc-600">·</span>
          <span>H: {en ? 'horn' : 'klakson'}</span>
          {snap.canUseSiren && (
            <>
              <span className="text-zinc-600">·</span>
              <span>F: {en ? 'siren' : 'siréna'}</span>
            </>
          )}
          {isManual && (
            <>
              <span className="text-zinc-600">·</span>
              <span>Q/E: {en ? 'shift' : 'řazení'}</span>
            </>
          )}
          <span className="text-zinc-600">·</span>
          <span>R: restart</span>
          <span className="text-zinc-600">·</span>
          <span>C: freecam</span>
          <span className="text-zinc-600">·</span>
          <span>M: {en ? 'music' : 'hudba'}</span>
          <span className="text-zinc-600">·</span>
          <span>Esc: menu</span>
          <span className="pointer-events-none absolute right-3 hidden select-none font-mono text-[10px] tracking-wide text-zinc-500/70 lg:inline">
            made by MrNezamestnany
          </span>
        </footer>
      )}
      {snap.screen !== 'hra' && (
        <div className="pointer-events-none fixed right-3 bottom-2 z-50 select-none font-mono text-[10px] tracking-wide text-zinc-500/75">
          made by MrNezamestnany
        </div>
      )}
      <OfflineIndicator en={en} />
    </div>
  );
}
