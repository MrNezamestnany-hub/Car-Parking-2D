import { GameAudio } from './audio';
import { drawDetailedCar } from './carRenderer';
import {
  ACHIEVEMENTS,
  CARS,
  getCarSpec,
  getUpgradeCost,
  UPGRADE_DEFS,
} from './catalog';
import { DEV_CHEAT_CODES } from './config';
import {
  checkOBBCollision,
  getCarDimensions,
  type OrientedBox,
  pointToOBBDistance,
} from './geometry';
import { levely, SVET } from './levels';
import {
  clearAllAppStorage,
  computeStars,
  createDefaultSave,
  decodeLevelCode,
  DEFAULT_KEYBINDS,
  encodeLevelCode,
  exportSaveJson,
  getDailyChallengeIndex,
  getTodayKey,
  importSaveJson,
  loadSave,
  persistSave,
  updateLevelRecord,
} from './storage';
import { MultiplayerClient } from './multiplayer';
import type {
  CarCustomization,
  CarState,
  CheckpointItem,
  CoinItem,
  EditorTool,
  EnvTheme,
  GameMode,
  GameScreen,
  GameSettings,
  GameSnapshot,
  Gear,
  GhostFrame,
  HornWave,
  Keybinds,
  LevelData,
  MovingObstacle,
  MpRoomState,
  MpRoomSummary,
  ParkDirection,
  Particle,
  Pedestrian,
  RemotePlayerState,
  SaveData,
  SensorReading,
  SkidMark,
  StreetLamp,
  TouchInput,
  TrafficCar,
  TrafficCone,
  TrafficLight,
  UpgradeLevels,
} from './types';

export interface MpUiState {
  connected: boolean;
  selfId: string;
  rooms: MpRoomSummary[];
  room: MpRoomState | null;
  error: string;
}

const FREECAM_PRICE = 40;
const PED_HAIR_PALETTE = ['#1f1a17', '#4a3222', '#8c6239', '#b58d3d', '#3b3b40', '#6b2f1f'];
const PED_PANTS_PALETTE = ['#1e293b', '#334155', '#3b4f6b', '#44403c', '#262b36'];
const PED_SKIN_PALETTE = ['#f5cfa0', '#e8ba8a', '#d39f6e', '#fde2c4'];

const FIXED_DT = 1 / 60;
const MAX_SKIDS = 320;
const MAX_GHOST_FRAMES = 900; // ~45s sampled every 3 frames

interface WeatherDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
  drift: number;
}

export class ParkingGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private patternCache = new Map<string, CanvasPattern>();
  private audio: GameAudio;
  private onSnapshot: (snap: GameSnapshot) => void;

  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private lastSnapshotTime = 0;
  private animTime = 0;

  private viewW = 1;
  private viewH = 1;
  private skala = 1;
  private offsetX = 0;
  private offsetY = 0;

  // Follow & purchasable Freecam camera (in world coords)
  private camX = SVET.w / 2;
  private camY = SVET.h / 2;
  private camZoom = 1;
  private freecamPurchasedForLevelId = '';
  private freecamActive = false;
  private freecamDragActive = false;
  private freecamLastPointer: { x: number; y: number } | null = null;

  // Real WebSocket multiplayer client & remote players
  private mp: MultiplayerClient;
  private mpConnected = false;
  private mpRooms: MpRoomSummary[] = [];
  private mpRoom: MpRoomState | null = null;
  private mpError = '';
  private remotePlayers = new Map<string, RemotePlayerState>();
  private mpSyncAccum = 0;
  private onMpChange: ((state: MpUiState) => void) | null = null;

  private screen: GameScreen = 'menu';
  private mode: GameMode = 'normal';
  private save: SaveData;
  private levelIndex = 0;
  private activeLevel: LevelData;

  // Mutable dynamic level entities
  private runtimeCones: TrafficCone[] = [];
  private runtimeMoving: { cfg: MovingObstacle; x: number; y: number }[] = [];
  private runtimeTraffic: TrafficCar[] = [];
  private runtimeCoins: CoinItem[] = [];
  private runtimeCheckpoints: CheckpointItem[] = [];
  private runtimePedestrians: Pedestrian[] = [];
  private runtimeTrafficLights: TrafficLight[] = [];

  private nitroFuel = 100;
  private sirenActive = false;
  private onOilSlick = false;
  private lastSpeedBumpHit = 0;
  private lastPedHit = 0;
  private lastLightPenalty = 0;
  private lastNpcHorn = 0;
  private isDailyChallenge = false;
  private dailyDriftAccum = 0;

  private cas = 0;
  private narazy = 0;
  private hotovo = false;
  private failed = false;
  private failReason: '' | 'time' | 'hit' = '';
  private earnedStars = 0;
  private earnedCoins = 0;
  private newBestTime = false;
  private newlyUnlockedAchievements: string[] = [];
  private posledniNaraz = 0;
  private lastConeHit = 0;
  private shakeTime = 0;
  private shakeStrength = 0;
  private exhaustTick = 0;
  private ghostSampleTick = 0;
  private currentGhost: GhostFrame[] = [];
  private activeGhostPlayback: GhostFrame[] = [];
  private lastShiftTime = 0;
  private statsDirty = false;
  private statsSaveTimer = 0;

  private weatherDrops: WeatherDrop[] = [];
  private gamepadConnected = false;

  // Developer cheat mode, toast banner, and adaptive minimap fade
  private devModeActive = false;
  private cheatBuffer = '';
  private toastText = '';
  private toastTimer = 0;
  private miniMapAlpha = 1;

  private auto: CarState = {
    x: 130,
    y: 585,
    w: 56,
    h: 28,
    rozvor: 36,
    uhel: 0,
    uhelKol: 0,
    vx: 0,
    vy: 0,
    v: 0,
    brzdi: false,
    couva: false,
    driftuje: false,
    gear: 'D',
    damage: 0,
  };

  private prevRearLeft: { x: number; y: number } | null = null;
  private prevRearRight: { x: number; y: number } | null = null;
  private skidMarks: SkidMark[] = [];
  private particles: Particle[] = [];
  private hornWaves: HornWave[] = [];
  private sensors: SensorReading = { fl: 0, fr: 0, rl: 0, rr: 0 };

  private klavesy: Record<string, boolean> = {};
  private touch: TouchInput = {
    up: false,
    down: false,
    left: false,
    right: false,
    handbrake: false,
  };

  // Level Editor state
  private editorTool: EditorTool = 'wall';
  private editorTheme: EnvTheme = 'lot';
  private editorBoxDir: ParkDirection = 'any';
  private editorDirty = false;
  private editorDraft: LevelData;

  constructor(
    canvas: HTMLCanvasElement,
    onSnapshot: (snap: GameSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.onSnapshot = onSnapshot;

    this.save = loadSave();
    this.audio = new GameAudio();
    this.syncAudioSettings();

    this.mp = new MultiplayerClient({
      onConnectionChange: (connected) => {
        this.mpConnected = connected;
        this.emitMpState();
        this.emitSnapshot(true);
      },
      onRooms: (rooms) => {
        this.mpRooms = rooms;
        this.emitMpState();
      },
      onRoomJoined: (room, selfId) => {
        this.mpRoom = room;
        this.mpError = '';
        this.remotePlayers.clear();
        for (const p of room.players) {
          if (p.id !== selfId) this.remotePlayers.set(p.id, p);
        }
        if (room.levelIndex >= 0 && room.levelIndex < this.getAllLevels().length) {
          this.levelIndex = room.levelIndex;
          this.nactiLevel(room.levelIndex);
        }
        this.emitMpState();
        this.emitSnapshot(true);
      },
      onRoomLeft: () => {
        this.mpRoom = null;
        this.remotePlayers.clear();
        this.emitMpState();
        this.emitSnapshot(true);
      },
      onRoomError: (err) => {
        this.mpError = err;
        this.audio.hrajUiError();
        this.emitMpState();
      },
      onPlayerJoined: (player) => {
        if (player.id === this.mp.getSelfId()) return;
        this.remotePlayers.set(player.id, player);
        if (this.mpRoom && !this.mpRoom.players.some((p) => p.id === player.id)) {
          this.mpRoom = { ...this.mpRoom, players: [...this.mpRoom.players, player] };
        }
        this.showToast(
          this.save.settings.language === 'en'
            ? `${player.name} joined the room`
            : `${player.name} se připojil do místnosti`,
          2.2
        );
        this.emitMpState();
      },
      onPlayerLeft: (playerId, hostId) => {
        const left = this.remotePlayers.get(playerId);
        this.remotePlayers.delete(playerId);
        if (this.mpRoom) {
          this.mpRoom = {
            ...this.mpRoom,
            hostId,
            players: this.mpRoom.players.filter((p) => p.id !== playerId),
          };
        }
        if (left) {
          this.showToast(
            this.save.settings.language === 'en'
              ? `${left.name} left`
              : `${left.name} odešel`,
            2.0
          );
        }
        this.emitMpState();
      },
      onPlayerUpdated: (player) => {
        if (player.id === this.mp.getSelfId()) return;
        this.remotePlayers.set(player.id, player);
        if (this.mpRoom) {
          const exists = this.mpRoom.players.some((p) => p.id === player.id);
          this.mpRoom = {
            ...this.mpRoom,
            players: exists
              ? this.mpRoom.players.map((p) => (p.id === player.id ? player : p))
              : [...this.mpRoom.players, player],
          };
        }
      },
      onPlayerHonked: (_id, name, x, y) => {
        this.hornWaves.push({ x, y, radius: 14, alpha: 0.8 });
        this.audio.hrajNpcHorn();
        if (this.screen === 'hra') {
          this.showToast(`${name} 📯`, 1.2);
        }
      },
      onPlayerFinished: (playerId, name, time, bumps) => {
        if (this.mpRoom) {
          this.mpRoom = {
            ...this.mpRoom,
            players: this.mpRoom.players.map((p) =>
              p.id === playerId ? { ...p, finished: true, finishTime: time, bumps } : p
            ),
          };
        }
        if (playerId !== this.mp.getSelfId()) {
          this.showToast(
            this.save.settings.language === 'en'
              ? `${name} parked in ${time?.toFixed(1) ?? '?'}s!`
              : `${name} zaparkoval za ${time?.toFixed(1) ?? '?'}s!`,
            2.8
          );
        }
        this.emitMpState();
      },
      onLevelChanged: (levelIndex) => {
        if (this.mpRoom) {
          this.mpRoom = {
            ...this.mpRoom,
            levelIndex,
            players: this.mpRoom.players.map((p) => ({
              ...p,
              finished: false,
              finishTime: null,
              bumps: 0,
              levelIndex,
            })),
          };
        }
        if (levelIndex >= 0 && levelIndex < this.getAllLevels().length) {
          this.levelIndex = levelIndex;
          this.nactiLevel(levelIndex);
          this.audio.nastavOST(this.screen, this.levelIndex);
        }
        this.emitMpState();
        this.emitSnapshot(true);
      },
    });
    this.mp.connect();

    this.activeLevel = levely[0];
    this.editorDraft = this.createBlankCustomLevel();
    this.initWeather();
    this.nactiLevel(0);
    this.screen = 'menu';
    this.resize();
    this.emitSnapshot(true);
  }

  private getAllLevels(): LevelData[] {
    return [...levely, ...this.save.customLevels];
  }

  private getWorldSize(lvl: LevelData): { w: number; h: number } {
    return lvl.world ?? SVET;
  }

  private syncAudioSettings(): void {
    this.audio.hudbaZapnuta = this.save.settings.musicEnabled;
    this.audio.musicVolume = this.save.settings.musicVolume;
    this.audio.sfxVolume = this.save.settings.sfxVolume;
  }

  private createBlankCustomLevel(): LevelData {
    return {
      id: `custom-${Date.now()}`,
      nazev: `Vlastní trať ${this.save.customLevels.length + 1}`,
      nameEn: `Custom Track ${this.save.customLevels.length + 1}`,
      theme: this.editorTheme,
      world: { w: 1280, h: 720 },
      start: { x: 140, y: 360, uhel: 0 },
      box: {
        x: 1020,
        y: 332,
        sirka: 104,
        vyska: 56,
        requiredDir: this.editorBoxDir,
        orientation: 'horizontal',
      },
      prekazky: [
        { x: 520, y: 220, sirka: 220, vyska: 40, kind: 'wall' },
        { x: 520, y: 460, sirka: 220, vyska: 40, kind: 'wall' },
      ],
      parkedCars: [],
      cones: [{ x: 460, y: 360 }],
      movingObstacles: [],
      traffic: [],
      coins: [{ id: 'cc-1', x: 630, y: 360 }],
      arrows: [],
      parTime3: 15,
      parTime2: 26,
      timeLimit: 70,
      coinReward: 40,
      isCustom: true,
    };
  }

  private initWeather(): void {
    this.weatherDrops = [];
    for (let i = 0; i < 110; i++) {
      this.weatherDrops.push({
        x: Math.random() * 1400,
        y: Math.random() * 900,
        speed: 4 + Math.random() * 8,
        len: 10 + Math.random() * 10,
        drift: 1 + Math.random() * 1.5,
      });
    }
  }

  private getThemePattern(theme: EnvTheme): CanvasPattern | null {
    const cached = this.patternCache.get(theme);
    if (cached) return cached;

    const tile = document.createElement('canvas');
    tile.width = 160;
    tile.height = 160;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    const baseColors: Record<EnvTheme, string> = {
      lot: '#232830',
      garage: '#1b1f26',
      night_rain: '#141923',
      snow: '#cfd8e3',
      construction: '#3b332a',
      sunset: '#2a242c',
    };
    tctx.fillStyle = baseColors[theme];
    tctx.fillRect(0, 0, tile.width, tile.height);

    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 650; i++) {
      const x = rand() * tile.width;
      const y = rand() * tile.height;
      const light = rand() > 0.48;
      if (theme === 'snow') {
        tctx.fillStyle = light
          ? 'rgba(255, 255, 255, 0.35)'
          : 'rgba(100, 120, 145, 0.14)';
      } else if (theme === 'construction') {
        tctx.fillStyle = light
          ? 'rgba(220, 180, 120, 0.06)'
          : 'rgba(0, 0, 0, 0.11)';
      } else {
        tctx.fillStyle = light
          ? 'rgba(255, 255, 255, 0.032)'
          : 'rgba(0, 0, 0, 0.09)';
      }
      const size = rand() > 0.85 ? 2.2 : 1.2;
      tctx.fillRect(x, y, size, size);
    }

    const pattern = this.ctx.createPattern(tile, 'repeat');
    if (pattern) {
      this.patternCache.set(theme, pattern);
    }
    return pattern;
  }

  public start(): void {
    this.attachEvents();
    this.audio.nastavOST(this.screen, this.levelIndex);
    this.lastTimestamp = performance.now();

    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);
      this.animTime += dt;

      this.accumulator += dt;
      while (this.accumulator >= FIXED_DT) {
        this.aktualizuj();
        this.accumulator -= FIXED_DT;
      }

      this.kresli();
      if (now - this.lastSnapshotTime >= 65) {
        this.emitSnapshot(false);
        this.lastSnapshotTime = now;
      }

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.statsDirty) {
      persistSave(this.save);
    }
    this.detachEvents();
    this.mp.destroy();
    this.audio.destroy();
  }

  public resize = (): void => {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = window.devicePixelRatio || 1;

    this.viewW = Math.max(1, width);
    this.viewH = Math.max(1, height);
    this.canvas.width = Math.max(1, Math.floor(this.viewW * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.viewH * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padX = this.viewW < 640 ? 4 : 12;
    const padY = this.viewH < 520 ? 4 : 10;
    const availW = Math.max(1, this.viewW - padX * 2);
    const availH = Math.max(1, this.viewH - padY * 2);

    // Base scale targets standard 1280x720 viewport framing (larger worlds scroll smoothly!)
    this.skala = Math.min(availW / SVET.w, availH / SVET.h);
    this.offsetX = (this.viewW - SVET.w * this.skala) / 2;
    this.offsetY = (this.viewH - SVET.h * this.skala) / 2;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.zajistiAudio();
    const k = e.key.toLowerCase();

    if (
      k === 'arrowup' ||
      k === 'arrowdown' ||
      k === 'arrowleft' ||
      k === 'arrowright' ||
      k === ' '
    ) {
      if (this.screen === 'hra') e.preventDefault();
    }

    const wasDown = this.klavesy[k];
    this.klavesy[k] = true;

    // Ignore game shortcuts while typing into form inputs
    const target = e.target as HTMLElement | null;
    const isTypingInInput =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable);

    // Developer cheat code detection (type "devmode", "cheat", or "parkpro")
    if (!isTypingInInput && !wasDown && /^[a-z]$/.test(k)) {
      this.cheatBuffer = (this.cheatBuffer + k).slice(-14);
      if (DEV_CHEAT_CODES.some((code) => this.cheatBuffer.endsWith(code))) {
        this.cheatBuffer = '';
        this.devModeActive = true;
        this.audio.hrajAchievement();
        this.showToast(
          this.save.settings.language === 'en'
            ? 'Developer mode unlocked! Open DEV panel.'
            : 'Developer mode aktivován! Otevři DEV panel.'
        );
      }
    }

    if (isTypingInInput) return;

    if (this.screen === 'menu') {
      if ((k >= '1' && k <= '9') || k === '0') {
        const idx = k === '0' ? 9 : Number(k) - 1;
        if (idx < this.getAllLevels().length && this.isLevelUnlocked(idx)) {
          this.selectLevel(idx);
        }
      } else if (k === 'm' && !wasDown) {
        this.toggleMusic();
      } else if (k === 'h' && !wasDown) {
        this.honk();
      }
      return;
    }

    if (this.screen === 'editor') {
      if (k === 'escape') this.openMenu();
      return;
    }

    const binds = this.getKeybinds();
    if (k === 'escape') {
      this.openMenu();
    } else if (k === binds.horn) {
      this.honk();
    } else if (k === binds.siren && !wasDown) {
      this.toggleSiren();
    } else if (k === 'm' && !wasDown) {
      this.toggleMusic();
    } else if (k === 'c' && !wasDown) {
      this.toggleFreecam();
    } else if (k === 'r' && !wasDown) {
      this.restartLevel();
    } else if (k === 'n' && (this.hotovo || this.failed) && !wasDown) {
      if (this.hotovo) this.nextLevel();
      else this.restartLevel();
    } else if (k === 'e' && !wasDown && this.save.settings.transmission === 'manual') {
      this.shiftGear(1);
    } else if (k === 'q' && !wasDown && this.save.settings.transmission === 'manual') {
      this.shiftGear(-1);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.klavesy[e.key.toLowerCase()] = false;
  };

  private handleBlur = (): void => {
    this.klavesy = {};
    this.touch = {
      up: false,
      down: false,
      left: false,
      right: false,
      handbrake: false,
    };
  };

  private handleCanvasContextMenu = (e: MouseEvent): void => {
    if (this.screen === 'editor') e.preventDefault();
  };

  private handleCanvasPointerDown = (e: PointerEvent): void => {
    if (this.screen === 'editor') {
      this.audio.zajistiAudio();
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wx = (sx - this.offsetX) / this.skala;
      const wy = (sy - this.offsetY) / this.skala;
      this.applyEditorClick(wx, wy, e.button === 2);
      return;
    }
    if (this.screen === 'hra' && this.freecamActive) {
      this.freecamDragActive = true;
      this.freecamLastPointer = { x: e.clientX, y: e.clientY };
    }
  };

  private handleCanvasPointerMove = (e: PointerEvent): void => {
    if (!this.freecamActive || !this.freecamDragActive || !this.freecamLastPointer) return;
    const dx = (e.clientX - this.freecamLastPointer.x) / (this.skala * this.camZoom);
    const dy = (e.clientY - this.freecamLastPointer.y) / (this.skala * this.camZoom);
    this.freecamLastPointer = { x: e.clientX, y: e.clientY };
    const ws = this.getWorldSize(this.activeLevel);
    this.camX = Math.max(80, Math.min(ws.w - 80, this.camX - dx));
    this.camY = Math.max(80, Math.min(ws.h - 80, this.camY - dy));
  };

  private handleCanvasPointerUp = (): void => {
    this.freecamDragActive = false;
    this.freecamLastPointer = null;
  };

  private handleCanvasWheel = (e: WheelEvent): void => {
    if (this.screen !== 'hra' || !this.freecamActive) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    this.camZoom = Math.max(0.52, Math.min(1.65, this.camZoom + delta));
  };

  private handleGamepadConnected = (): void => {
    this.gamepadConnected = true;
    this.emitSnapshot(true);
  };

  private handleGamepadDisconnected = (): void => {
    this.gamepadConnected = false;
    this.emitSnapshot(true);
  };

  private attachEvents(): void {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('gamepadconnected', this.handleGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    window.addEventListener('pointermove', this.handleCanvasPointerMove);
    window.addEventListener('pointerup', this.handleCanvasPointerUp);
    this.canvas.addEventListener('pointerdown', this.handleCanvasPointerDown);
    this.canvas.addEventListener('contextmenu', this.handleCanvasContextMenu);
    this.canvas.addEventListener('wheel', this.handleCanvasWheel, { passive: false });
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  private detachEvents(): void {
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    window.removeEventListener('pointermove', this.handleCanvasPointerMove);
    window.removeEventListener('pointerup', this.handleCanvasPointerUp);
    this.canvas.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    this.canvas.removeEventListener('contextmenu', this.handleCanvasContextMenu);
    this.canvas.removeEventListener('wheel', this.handleCanvasWheel);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  // --- PUBLIC ACTIONS ---

  private getKeybinds(): Keybinds {
    return {
      ...DEFAULT_KEYBINDS,
      ...(this.save.settings.keybinds ?? {}),
    };
  }

  private canUseSiren(): boolean {
    const spec = getCarSpec(this.save.selectedCarId);
    return spec.body === 'police' || spec.body === 'ambulance';
  }

  public toggleSiren(): void {
    if (!this.canUseSiren()) return;
    this.sirenActive = !this.sirenActive;
    this.audio.hrajUiToggle(this.sirenActive);
    this.showToast(
      this.sirenActive
        ? this.save.settings.language === 'en'
          ? 'Siren ON'
          : 'Siréna ZAPNUTA'
        : this.save.settings.language === 'en'
          ? 'Siren OFF'
          : 'Siréna VYPNUTA',
      1.6
    );
  }

  // --- FREECAM (PURCHASABLE PER LEVEL) ---

  public buyFreecamForCurrentLevel(): boolean {
    if (this.freecamPurchasedForLevelId === this.activeLevel.id) {
      this.showToast(
        this.save.settings.language === 'en'
          ? 'Freecam already unlocked for this level!'
          : 'Freecam už máš pro tento level koupený!',
        1.8
      );
      return true;
    }
    if (this.save.coins < FREECAM_PRICE) {
      this.audio.hrajUiError();
      this.showToast(
        this.save.settings.language === 'en'
          ? `Need ${FREECAM_PRICE} $ for Freecam`
          : `Potřebuješ ${FREECAM_PRICE} $ na Freecam`,
        2.0
      );
      return false;
    }
    this.save.coins -= FREECAM_PRICE;
    this.freecamPurchasedForLevelId = this.activeLevel.id;
    persistSave(this.save);
    this.audio.hrajUiStart();
    this.showToast(
      this.save.settings.language === 'en'
        ? 'Freecam unlocked! Press C during play to scout.'
        : 'Freecam zakoupen! Během hry stiskni C pro rozhlížení.',
      2.6
    );
    this.emitSnapshot(true);
    return true;
  }

  public toggleFreecam(): void {
    if (this.screen !== 'hra') return;
    if (this.freecamPurchasedForLevelId !== this.activeLevel.id) {
      this.audio.hrajUiError();
      this.showToast(
        this.save.settings.language === 'en'
          ? `Buy Freecam (${FREECAM_PRICE} $) before or during the level`
          : `Kup si Freecam (${FREECAM_PRICE} $) před levelem nebo v liště`,
        2.2
      );
      return;
    }
    this.freecamActive = !this.freecamActive;
    if (!this.freecamActive) {
      this.camZoom = 1;
      this.freecamDragActive = false;
      this.freecamLastPointer = null;
    } else {
      this.auto.v = 0;
      this.auto.vx = 0;
      this.auto.vy = 0;
      this.auto.brzdi = true;
    }
    this.audio.hrajUiToggle(this.freecamActive);
    this.emitSnapshot(true);
  }

  // --- MULTIPLAYER BRIDGE ---

  public setMpListener(cb: ((state: MpUiState) => void) | null): void {
    this.onMpChange = cb;
    this.emitMpState();
  }

  private emitMpState(): void {
    this.onMpChange?.({
      connected: this.mpConnected,
      selfId: this.mp.getSelfId(),
      rooms: this.mpRooms,
      room: this.mpRoom,
      error: this.mpError,
    });
  }

  public mpRefreshRooms(): void {
    this.mpError = '';
    this.mp.requestRooms();
    this.emitMpState();
  }

  public mpSetPlayerName(name: string): void {
    this.save.playerName = name.trim().slice(0, 18);
    persistSave(this.save);
  }

  public mpCreateRoom(roomName: string, levelIndex: number, playerName: string): void {
    this.mpError = '';
    this.mpSetPlayerName(playerName);
    const spec = getCarSpec(this.save.selectedCarId);
    this.mp.createRoom({
      name: roomName,
      playerName,
      levelIndex,
      body: spec.body,
      color: this.save.customization.color,
    });
  }

  public mpJoinRoom(code: string, playerName: string): void {
    this.mpError = '';
    this.mpSetPlayerName(playerName);
    const spec = getCarSpec(this.save.selectedCarId);
    this.mp.joinRoom({
      code,
      playerName,
      body: spec.body,
      color: this.save.customization.color,
    });
  }

  public mpLeaveRoom(): void {
    this.mp.leaveRoom();
    this.mpRoom = null;
    this.remotePlayers.clear();
    this.emitMpState();
    this.emitSnapshot(true);
  }

  public mpChangeLevel(levelIndex: number): void {
    this.mp.changeLevel(levelIndex);
  }

  public mpStartPlay(): void {
    if (!this.mpRoom) return;
    this.startLevel(this.mpRoom.levelIndex);
  }

  public startDailyChallenge(): void {
    const idx = getDailyChallengeIndex(levely.length);
    this.isDailyChallenge = true;
    const modes: GameMode[] = ['time_attack', 'reverse_only', 'one_hit'];
    const dayNum = Number(getTodayKey().replace(/-/g, '')) || 1;
    this.mode = modes[dayNum % modes.length];
    this.audio.zajistiAudio();
    this.audio.hrajUiStart();
    this.screen = 'hra';
    this.nactiLevel(idx);
    this.audio.nastavOST(this.screen, this.levelIndex);
    this.showToast(
      this.save.settings.language === 'en'
        ? 'Daily Challenge started (+180 $ bonus)!'
        : 'Denní výzva spuštěna (+180 $ bonus)!'
    );
  }

  public claimDailyQuest(id: string): void {
    const quests = this.save.dailyQuests ?? [];
    const q = quests.find((item) => item.id === id);
    if (!q || q.claimed || q.progress < q.target) return;
    q.claimed = true;
    this.save.coins += q.reward;
    this.save.stats.totalCoinsEarned += q.reward;
    persistSave(this.save);
    this.audio.hrajAchievement();
    this.showToast(`+${q.reward} $`);
  }

  private bumpDailyQuest(kind: 'clean_parks' | 'coins' | 'drift_sec' | 'complete_levels', amount = 1): void {
    const quests = this.save.dailyQuests ?? [];
    for (const q of quests) {
      if (q.kind === kind && !q.claimed && q.progress < q.target) {
        q.progress = Math.min(q.target, q.progress + amount);
      }
    }
  }

  public exportEditorCode(): string {
    return encodeLevelCode({
      ...this.editorDraft,
      nazev: this.editorDraft.nazev || 'Vlastní trať',
      nameEn: this.editorDraft.nameEn || this.editorDraft.nazev || 'Custom Track',
    });
  }

  public importEditorCode(code: string): boolean {
    const decoded = decodeLevelCode(code);
    if (!decoded) return false;
    this.save = {
      ...this.save,
      customLevels: [...this.save.customLevels, decoded],
    };
    this.editorDraft = JSON.parse(JSON.stringify(decoded)) as LevelData;
    this.editorTheme = decoded.theme;
    this.editorBoxDir = decoded.box.requiredDir ?? 'any';
    persistSave(this.save);
    this.resetDynamicRunState();
    this.showToast(
      this.save.settings.language === 'en'
        ? `Track "${decoded.nazev}" imported!`
        : `Trať "${decoded.nazev}" načtena!`
    );
    return true;
  }

  public showToast(msg: string, durationSec = 2.6): void {
    this.toastText = msg;
    this.toastTimer = durationSec;
    this.emitSnapshot(true);
  }

  public isLevelUnlocked(idx: number): boolean {
    if (idx <= 0) return true;
    // Custom levels from editor are always unlocked
    if (idx >= levely.length) return true;
    if (this.devModeActive || this.save.devUnlockedAll) return true;
    const prevLvl = levely[idx - 1];
    return Boolean(prevLvl && this.save.records[prevLvl.id]?.completed);
  }

  public selectLevel(idx: number): void {
    const all = this.getAllLevels();
    const safeIdx = Math.max(0, Math.min(all.length - 1, idx));
    if (!this.isLevelUnlocked(safeIdx)) {
      this.audio.hrajUiError();
      this.showToast(
        this.save.settings.language === 'en'
          ? 'Finish the previous level first.'
          : 'Nejdřív dokonči předchozí level!'
      );
      return;
    }
    this.audio.zajistiAudio();
    this.audio.hrajUiClick();
    this.nactiLevel(safeIdx);
    this.audio.nastavOST(this.screen, this.levelIndex);
    this.emitSnapshot(true);
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.audio.hrajUiClick();
    this.emitSnapshot(true);
  }

  public startLevel(idx = this.levelIndex): void {
    const all = this.getAllLevels();
    const safeIdx = Math.max(0, Math.min(all.length - 1, idx));
    if (!this.isLevelUnlocked(safeIdx)) {
      this.audio.hrajUiError();
      this.showToast(
        this.save.settings.language === 'en'
          ? 'Finish the previous level first.'
          : 'Nejdřív dokonči předchozí level!'
      );
      return;
    }
    this.audio.zajistiAudio();
    this.audio.hrajUiStart();
    this.screen = 'hra';
    this.nactiLevel(safeIdx);
    this.audio.nastavOST(this.screen, this.levelIndex);
    this.emitSnapshot(true);
  }

  public testCustomDraft(): void {
    this.audio.zajistiAudio();
    this.screen = 'hra';
    this.activeLevel = JSON.parse(JSON.stringify(this.editorDraft)) as LevelData;
    this.resetDynamicRunState();
    this.audio.nastavOST(this.screen, 0);
    this.emitSnapshot(true);
  }

  public restartLevel(): void {
    this.audio.zajistiAudio();
    if (this.activeLevel.isCustom && this.activeLevel.id === this.editorDraft.id) {
      this.activeLevel = JSON.parse(JSON.stringify(this.editorDraft)) as LevelData;
      this.resetDynamicRunState();
    } else {
      this.nactiLevel(this.levelIndex);
    }
    this.emitSnapshot(true);
  }

  public nextLevel(): void {
    const all = this.getAllLevels();
    const nextIdx = (this.levelIndex + 1) % all.length;
    if (this.isLevelUnlocked(nextIdx)) {
      this.startLevel(nextIdx);
    } else {
      this.startLevel(0);
    }
  }

  // --- DEVELOPER CHEAT ACTIONS ---

  public devUnlockAllLevels(): void {
    this.save.devUnlockedAll = true;
    persistSave(this.save);
    this.audio.hrajAchievement();
    this.showToast(
      this.save.settings.language === 'en'
        ? 'All levels unlocked.'
        : 'Všechny levely odemčeny.'
    );
  }

  public devUnlockAllCars(): void {
    this.save.unlockedCars = CARS.map((c) => c.id);
    persistSave(this.save);
    this.audio.hrajAchievement();
    this.showToast(
      this.save.settings.language === 'en'
        ? 'All cars unlocked.'
        : 'Všechna auta odemčena.'
    );
  }

  public devAddCoins(amount = 1000): void {
    this.save.coins += amount;
    persistSave(this.save);
    this.audio.hrajMinci();
    this.showToast(`+${amount} $`);
  }

  public devMaxUpgrades(): void {
    for (const u of UPGRADE_DEFS) {
      this.save.upgrades[u.key] = 3;
    }
    persistSave(this.save);
    this.audio.hrajAchievement();
    this.showToast(
      this.save.settings.language === 'en'
        ? 'All upgrades maxed!'
        : 'Všechna vylepšení na MAX!'
    );
  }

  public devCompleteCurrentLevel(): void {
    if (this.screen === 'hra' && !this.hotovo && !this.failed) {
      this.completeLevel();
      this.showToast(
        this.save.settings.language === 'en'
          ? 'Level instant-completed.'
          : 'Level okamžitě dokončen.'
      );
    }
  }

  public devResetCheats(): void {
    this.devModeActive = false;
    this.save.devUnlockedAll = false;
    persistSave(this.save);
    this.showToast(
      this.save.settings.language === 'en'
        ? 'Developer mode turned off.'
        : 'Developer mode vypnut.'
    );
  }

  public openMenu(): void {
    this.audio.zajistiAudio();
    this.audio.updateDriveAudio(false, 0, false, false);
    this.screen = 'menu';
    this.klavesy = {};
    this.nactiLevel(this.levelIndex);
    this.audio.nastavOST(this.screen, this.levelIndex);
    this.emitSnapshot(true);
  }

  public openEditor(): void {
    this.audio.zajistiAudio();
    this.audio.updateDriveAudio(false, 0, false, false);
    this.screen = 'editor';
    this.activeLevel = this.editorDraft;
    this.editorTheme = this.editorDraft.theme;
    this.editorBoxDir = this.editorDraft.box.requiredDir ?? 'any';
    this.resetDynamicRunState();
    this.camX = SVET.w / 2;
    this.camY = SVET.h / 2;
    this.audio.nastavOST(this.screen, 0);
    this.emitSnapshot(true);
  }

  public setEditorTool(tool: EditorTool): void {
    this.editorTool = tool;
    this.emitSnapshot(true);
  }

  public setEditorTheme(theme: EnvTheme): void {
    this.editorTheme = theme;
    this.editorDraft.theme = theme;
    this.editorDirty = true;
    this.emitSnapshot(true);
  }

  public setEditorBoxDir(dir: ParkDirection): void {
    this.editorBoxDir = dir;
    this.editorDraft.box.requiredDir = dir;
    this.editorDirty = true;
    this.emitSnapshot(true);
  }

  public clearEditorDraft(): void {
    this.editorDraft = this.createBlankCustomLevel();
    this.activeLevel = this.editorDraft;
    this.resetDynamicRunState();
    this.editorDirty = true;
    this.emitSnapshot(true);
  }

  public saveEditorLevel(name: string): void {
    const trimmed = name.trim() || `Vlastní trať ${this.save.customLevels.length + 1}`;
    const savedCopy: LevelData = JSON.parse(
      JSON.stringify({
        ...this.editorDraft,
        id: `custom-${Date.now()}`,
        nazev: trimmed,
        nameEn: trimmed,
        isCustom: true,
      })
    ) as LevelData;

    this.save = {
      ...this.save,
      customLevels: [...this.save.customLevels, savedCopy],
    };
    persistSave(this.save);
    this.editorDirty = false;
    this.levelIndex = this.getAllLevels().length - 1;
    this.emitSnapshot(true);
  }

  public deleteCustomLevel(id: string): void {
    const filtered = this.save.customLevels.filter((l) => l.id !== id);
    this.save = { ...this.save, customLevels: filtered };
    persistSave(this.save);
    if (this.levelIndex >= this.getAllLevels().length) {
      this.levelIndex = 0;
    }
    this.emitSnapshot(true);
  }

  private applyEditorClick(rawX: number, rawY: number, forceErase = false): void {
    if (rawX < 30 || rawX > SVET.w - 30 || rawY < 30 || rawY > SVET.h - 30) return;
    const snap = (v: number) => Math.round(v / 20) * 20;
    const x = snap(rawX);
    const y = snap(rawY);
    const d = this.editorDraft;
    const activeTool: EditorTool = forceErase ? 'erase' : this.editorTool;

    switch (activeTool) {
      case 'wall':
        d.prekazky.push({ x: x - 50, y: y - 18, sirka: 100, vyska: 36, kind: 'wall' });
        break;
      case 'parked':
        d.parkedCars = d.parkedCars ?? [];
        d.parkedCars.push({
          id: `pk-${Date.now()}`,
          x,
          y,
          uhel: 0,
          body: 'compact',
          color: '#475569',
        });
        break;
      case 'cone':
        d.cones = d.cones ?? [];
        d.cones.push({ x, y });
        break;
      case 'coin':
        d.coins = d.coins ?? [];
        d.coins.push({ id: `cn-${Date.now()}`, x, y });
        break;
      case 'gate':
        d.movingObstacles = d.movingObstacles ?? [];
        d.movingObstacles.push({
          id: `gt-${Date.now()}`,
          x: x - 12,
          y: y - 65,
          sirka: 24,
          vyska: 130,
          dx: 0,
          dy: 85,
          speed: 1.4,
          phase: 0,
          kind: 'gate',
        });
        break;
      case 'bump':
        d.speedBumps = d.speedBumps ?? [];
        d.speedBumps.push({ x: x - 14, y: y - 75, sirka: 28, vyska: 150 });
        break;
      case 'oil':
        d.oilSlicks = d.oilSlicks ?? [];
        d.oilSlicks.push({ x, y, rx: 58, ry: 34, angle: 0 });
        break;
      case 'checkpoint': {
        d.checkpoints = d.checkpoints ?? [];
        const label = String.fromCharCode(65 + (d.checkpoints.length % 26));
        d.checkpoints.push({
          id: `cp-${Date.now()}`,
          label,
          x,
          y,
          radius: 44,
        });
        break;
      }
      case 'traffic':
        d.traffic = d.traffic ?? [];
        d.traffic.push({
          x,
          y,
          w: 64,
          h: 30,
          uhel: 0,
          startX: 40,
          startY: y,
          endX: SVET.w - 40,
          endY: y,
          speed: 2.3,
          color: '#f97316',
          body: 'coupe',
        });
        break;
      case 'start':
        d.start = { x, y, uhel: 0 };
        break;
      case 'box':
        d.box = {
          x: x - 52,
          y: y - 28,
          sirka: 104,
          vyska: 56,
          requiredDir: this.editorBoxDir,
          orientation: 'horizontal',
        };
        break;
      case 'erase': {
        d.prekazky = d.prekazky.filter(
          (p) => !(rawX >= p.x && rawX <= p.x + p.sirka && rawY >= p.y && rawY <= p.y + p.vyska)
        );
        d.parkedCars = (d.parkedCars ?? []).filter(
          (c) => Math.hypot(c.x - rawX, c.y - rawY) > 36
        );
        d.cones = (d.cones ?? []).filter(
          (c) => Math.hypot(c.x - rawX, c.y - rawY) > 26
        );
        d.coins = (d.coins ?? []).filter(
          (c) => Math.hypot(c.x - rawX, c.y - rawY) > 26
        );
        d.movingObstacles = (d.movingObstacles ?? []).filter(
          (m) => !(rawX >= m.x && rawX <= m.x + m.sirka && rawY >= m.y && rawY <= m.y + m.vyska)
        );
        d.speedBumps = (d.speedBumps ?? []).filter(
          (sb) => !(rawX >= sb.x && rawX <= sb.x + sb.sirka && rawY >= sb.y && rawY <= sb.y + sb.vyska)
        );
        d.oilSlicks = (d.oilSlicks ?? []).filter(
          (o) => Math.hypot(o.x - rawX, o.y - rawY) > 48
        );
        d.checkpoints = (d.checkpoints ?? []).filter(
          (cp) => Math.hypot(cp.x - rawX, cp.y - rawY) > 44
        );
        d.traffic = (d.traffic ?? []).filter(
          (t) => Math.hypot(t.x - rawX, t.y - rawY) > 42
        );
        break;
      }
    }
    this.editorDirty = true;
    this.resetDynamicRunState();
    this.emitSnapshot(true);
  }

  public shiftGear(delta: 1 | -1): void {
    const order: Gear[] = ['P', 'R', 'N', 'D'];
    const idx = order.indexOf(this.auto.gear);
    const next = Math.max(0, Math.min(order.length - 1, idx + delta));
    this.auto.gear = order[next];
    this.lastShiftTime = performance.now();
    this.emitSnapshot(true);
  }

  public setGear(g: Gear): void {
    this.auto.gear = g;
    this.emitSnapshot(true);
  }

  public toggleMusic(): void {
    this.audio.zajistiAudio();
    const enabled = this.audio.toggleMusic();
    this.audio.hrajUiToggle(enabled);
    this.save = {
      ...this.save,
      settings: { ...this.save.settings, musicEnabled: enabled },
    };
    persistSave(this.save);
    this.audio.nastavOST(this.screen, this.levelIndex);
    this.emitSnapshot(true);
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.save = {
      ...this.save,
      settings: { ...this.save.settings, ...partial },
    };
    this.syncAudioSettings();
    if (partial.transmission === 'auto') {
      this.auto.gear = 'D';
    }
    persistSave(this.save);
    this.emitSnapshot(true);
  }

  public updateCustomization(partial: Partial<CarCustomization>): void {
    this.save = {
      ...this.save,
      customization: { ...this.save.customization, ...partial },
    };
    persistSave(this.save);
    this.emitSnapshot(true);
  }

  public buyOrSelectCar(carId: string): void {
    const spec = CARS.find((c) => c.id === carId);
    if (!spec) return;
    if (this.save.unlockedCars.includes(carId)) {
      this.save = { ...this.save, selectedCarId: carId };
      this.applySelectedCarSpec();
      persistSave(this.save);
      this.audio.hrajUiClick();
      this.emitSnapshot(true);
      return;
    }
    if (this.save.coins >= spec.price) {
      this.save = {
        ...this.save,
        coins: this.save.coins - spec.price,
        selectedCarId: carId,
        unlockedCars: [...this.save.unlockedCars, carId],
        customization: { ...this.save.customization, color: spec.defaultColor },
      };
      this.checkAndGrantAchievement('collector');
      this.applySelectedCarSpec();
      persistSave(this.save);
      this.audio.hrajUiBuy();
      this.emitSnapshot(true);
    } else {
      this.audio.hrajUiError();
    }
  }

  public buyUpgrade(key: keyof UpgradeLevels): void {
    const def = UPGRADE_DEFS.find((u) => u.key === key);
    if (!def) return;
    const cur = this.save.upgrades[key];
    if (cur >= 3) return;
    const cost = getUpgradeCost(def.baseCost, cur);
    if (this.save.coins < cost) {
      this.audio.hrajUiError();
      return;
    }

    this.save = {
      ...this.save,
      coins: this.save.coins - cost,
      upgrades: { ...this.save.upgrades, [key]: cur + 1 },
    };
    persistSave(this.save);
    this.audio.hrajUiBuy();
    this.emitSnapshot(true);
  }

  public honk(): void {
    if (this.audio.zatrub(this.save.customization.horn)) {
      this.hornWaves.push({
        x: this.auto.x + Math.cos(this.auto.uhel) * 26,
        y: this.auto.y + Math.sin(this.auto.uhel) * 26,
        radius: 12,
        alpha: 0.85,
      });
      this.save.stats.totalHonks++;
      this.statsDirty = true;
      if (this.save.stats.totalHonks >= 20) {
        this.checkAndGrantAchievement('honk_king');
      }
      if (this.mpRoom) {
        this.mp.sendHonk();
      }
      this.emitSnapshot(true);
    }
  }

  public setTouchInput(partial: Partial<TouchInput>): void {
    this.audio.zajistiAudio();
    this.touch = { ...this.touch, ...partial };
  }

  public exportSave(): string {
    return exportSaveJson(this.save);
  }

  public importSave(raw: string): boolean {
    const loaded = importSaveJson(raw);
    if (!loaded) return false;
    this.save = loaded;
    this.syncAudioSettings();
    this.nactiLevel(0);
    this.emitSnapshot(true);
    return true;
  }

  public playUiSound(
    kind:
      | 'click'
      | 'hover'
      | 'open'
      | 'close'
      | 'toggleOn'
      | 'toggleOff'
      | 'start'
      | 'error'
      | 'buy'
      | 'reset'
  ): void {
    if (kind === 'click') this.audio.hrajUiClick();
    else if (kind === 'hover') this.audio.hrajUiHover();
    else if (kind === 'open') this.audio.hrajUiOpen();
    else if (kind === 'close') this.audio.hrajUiClose();
    else if (kind === 'toggleOn') this.audio.hrajUiToggle(true);
    else if (kind === 'toggleOff') this.audio.hrajUiToggle(false);
    else if (kind === 'start') this.audio.hrajUiStart();
    else if (kind === 'error') this.audio.hrajUiError();
    else if (kind === 'buy') this.audio.hrajUiBuy();
    else if (kind === 'reset') this.audio.hrajUiReset();
  }

  public playWelcomeJingle(christmas: boolean): boolean {
    return this.audio.hrajZnelkuOnce(christmas);
  }

  public resetAllProgress(): void {
    this.audio.hrajUiReset();
    clearAllAppStorage();
    this.save = createDefaultSave();
    this.devModeActive = false;
    this.isDailyChallenge = false;
    this.sirenActive = false;
    this.mode = 'normal';
    this.screen = 'menu';
    this.applySelectedCarSpec();
    this.syncAudioSettings();
    this.nactiLevel(0);
    this.audio.nastavOST(this.screen, 0);
    this.showToast(
      this.save.settings.language === 'en'
        ? 'All data & memory wiped!'
        : 'Všechna data a paměť vymazány!',
      2.6
    );
    this.emitSnapshot(true);
  }

  // --- LEVEL LOADING & STATE ---

  private applySelectedCarSpec(): void {
    const spec = getCarSpec(this.save.selectedCarId);
    this.auto.w = spec.w;
    this.auto.h = spec.h;
    this.auto.rozvor = spec.rozvor;
  }

  private nactiLevel(idx: number): void {
    const all = this.getAllLevels();
    this.levelIndex = Math.max(0, Math.min(all.length - 1, idx));
    this.activeLevel = all[this.levelIndex];
    this.resetDynamicRunState();
  }

  private resetDynamicRunState(): void {
    const l = this.activeLevel;
    this.applySelectedCarSpec();

    this.auto.x = l.start.x;
    this.auto.y = l.start.y;
    this.auto.uhel = l.start.uhel;
    this.auto.uhelKol = 0;
    this.auto.vx = 0;
    this.auto.vy = 0;
    this.auto.v = 0;
    this.auto.brzdi = false;
    this.auto.couva = false;
    this.auto.driftuje = false;
    this.auto.damage = 0;
    this.auto.gear = this.save.settings.transmission === 'manual' ? 'D' : 'D';

    this.runtimeCones = (l.cones ?? []).map((c) => ({
      x: c.x,
      y: c.y,
      vx: 0,
      vy: 0,
      fallen: false,
      angle: 0,
    }));
    this.runtimeMoving = (l.movingObstacles ?? []).map((m) => ({
      cfg: m,
      x: m.x,
      y: m.y,
    }));
    this.runtimeTraffic = (l.traffic ?? []).map((t) => ({ ...t }));
    this.runtimeCoins = (l.coins ?? []).map((c) => ({ ...c, collected: false }));
    this.runtimeCheckpoints = (l.checkpoints ?? []).map((cp) => ({
      ...cp,
      reached: false,
    }));
    this.runtimePedestrians = (l.pedestrians ?? []).map((p, idx) => ({
      ...p,
      dir: p.dir ?? 1,
      hairColor: p.hairColor ?? PED_HAIR_PALETTE[idx % PED_HAIR_PALETTE.length],
      pantsColor: p.pantsColor ?? PED_PANTS_PALETTE[idx % PED_PANTS_PALETTE.length],
      skinColor: p.skinColor ?? PED_SKIN_PALETTE[idx % PED_SKIN_PALETTE.length],
      angle: Math.atan2(p.endY - p.startY, p.endX - p.startX),
      walkCycle: p.phase ?? idx * 1.1,
      pauseTimer: 0,
      fallen: false,
      vx: 0,
      vy: 0,
      spin: 0,
      fallProgress: 0,
      fallAngle: 0,
    }));
    this.runtimeTrafficLights = (l.trafficLights ?? []).map((tl) => ({ ...tl }));
    this.nitroFuel = 100;
    this.onOilSlick = false;
    this.dailyDriftAccum = 0;
    this.freecamActive = false;
    this.camZoom = 1;
    this.freecamDragActive = false;
    this.freecamLastPointer = null;
    if (!this.canUseSiren()) this.sirenActive = false;

    this.cas = 0;
    this.narazy = 0;
    this.hotovo = false;
    this.failed = false;
    this.failReason = '';
    this.earnedStars = 0;
    this.earnedCoins = 0;
    this.newBestTime = false;
    this.newlyUnlockedAchievements = [];
    this.posledniNaraz = 0;
    this.shakeTime = 0;
    this.shakeStrength = 0;
    this.ghostSampleTick = 0;
    this.currentGhost = [];
    this.activeGhostPlayback = this.save.ghosts[l.id] ?? [];

    this.skidMarks = [];
    this.particles = [];
    this.hornWaves = [];
    this.prevRearLeft = null;
    this.prevRearRight = null;
    this.sensors = { fl: 0, fr: 0, rl: 0, rr: 0 };

    // Center camera immediately on car/world
    const ws = this.getWorldSize(l);
    this.camX = ws.w <= SVET.w ? SVET.w / 2 : this.clampCam(this.auto.x, SVET.w, ws.w);
    this.camY = ws.h <= SVET.h ? SVET.h / 2 : this.clampCam(this.auto.y, SVET.h, ws.h);
  }

  private clampCam(target: number, viewWorld: number, totalWorld: number): number {
    const half = viewWorld / 2;
    return Math.max(half, Math.min(totalWorld - half, target));
  }

  private getRequiredDirection(): ParkDirection {
    if (this.mode === 'reverse_only') return 'reverse';
    return this.activeLevel.box.requiredDir ?? 'any';
  }

  private checkBoxAlignment(): { inside: boolean; directionOk: boolean } {
    const b = this.activeLevel.box;
    const cos = Math.abs(Math.cos(this.auto.uhel));
    const sin = Math.abs(Math.sin(this.auto.uhel));
    const rx = (this.auto.w * cos + this.auto.h * sin) / 2 - 4;
    const ry = (this.auto.w * sin + this.auto.h * cos) / 2 - 4;

    const inside =
      this.auto.x - rx >= b.x &&
      this.auto.x + rx <= b.x + b.sirka &&
      this.auto.y - ry >= b.y &&
      this.auto.y + ry <= b.y + b.vyska;

    if (!inside) return { inside: false, directionOk: true };

    const req = this.getRequiredDirection();
    if (req === 'any') return { inside: true, directionOk: true };

    // Check facing vector dot product against horizontal or vertical approach
    const boxVert = b.orientation === 'vertical' || b.vyska > b.sirka;
    const dirDot = boxVert ? Math.sin(this.auto.uhel) : Math.cos(this.auto.uhel);
    // Start-relative forward vector into bay
    const startToBox = boxVert
      ? b.y + b.vyska / 2 - this.activeLevel.start.y
      : b.x + b.sirka / 2 - this.activeLevel.start.x;
    const expectedSign = startToBox >= 0 ? 1 : -1;
    const facingForward = dirDot * expectedSign > 0.35;
    const facingReverse = dirDot * expectedSign < -0.35;

    const directionOk = req === 'forward' ? facingForward : facingReverse;
    return { inside: true, directionOk };
  }

  private readGamepad(): {
    gas: number;
    brake: number;
    steer: number;
    handbrake: boolean;
    honk: boolean;
    restart: boolean;
  } {
    const empty = { gas: 0, brake: 0, steer: 0, handbrake: false, honk: false, restart: false };
    try {
      const pads = navigator.getGamepads?.();
      if (!pads) return empty;
      const gp = pads.find((p) => p && p.connected);
      if (!gp) return empty;
      const dead = 0.14;
      const rawSteer = Math.abs(gp.axes[0] ?? 0) > dead ? gp.axes[0] : 0;
      const gas = gp.buttons[7]?.value ?? 0;
      const brake = gp.buttons[6]?.value ?? 0;
      return {
        gas,
        brake,
        steer: rawSteer,
        handbrake: Boolean(gp.buttons[0]?.pressed),
        honk: Boolean(gp.buttons[2]?.pressed),
        restart: Boolean(gp.buttons[3]?.pressed),
      };
    } catch {
      return empty;
    }
  }

  private getStaticAndDynamicOBBs(): OrientedBox[] {
    const list: OrientedBox[] = [];
    for (const p of this.activeLevel.prekazky) {
      if (p.circle) continue; // handled accurately with smooth circular collision
      list.push({
        x: p.x + p.sirka / 2,
        y: p.y + p.vyska / 2,
        w: p.sirka,
        h: p.vyska,
        angle: 0,
      });
    }
    for (const m of this.runtimeMoving) {
      list.push({
        x: m.x + m.cfg.sirka / 2,
        y: m.y + m.cfg.vyska / 2,
        w: m.cfg.sirka,
        h: m.cfg.vyska,
        angle: 0,
      });
    }
    for (const c of this.activeLevel.parkedCars ?? []) {
      const dim = getCarDimensions(c.body);
      list.push({ x: c.x, y: c.y, w: dim.w, h: dim.h, angle: c.uhel });
    }
    for (const t of this.runtimeTraffic) {
      list.push({ x: t.x, y: t.y, w: t.w, h: t.h, angle: t.uhel });
    }
    return list;
  }

  private getEffectiveStreetLamps(): StreetLamp[] {
    if (this.activeLevel.streetLamps && this.activeLevel.streetLamps.length > 0) {
      return this.activeLevel.streetLamps;
    }
    const ws = this.getWorldSize(this.activeLevel);
    const theme = this.activeLevel.theme;
    const warm = theme === 'sunset' || theme === 'construction';
    const topCol = theme === 'night_rain' ? '#d4e8ff' : warm ? '#ffd194' : '#fff3d4';
    const lamps: StreetLamp[] = [];
    const step = ws.w > 1500 ? 420 : 380;
    for (let x = 210; x < ws.w - 110; x += step) {
      lamps.push({ x, y: 36, angle: Math.PI / 2, color: topCol, radius: 195 });
      lamps.push({ x, y: ws.h - 36, angle: -Math.PI / 2, color: topCol, radius: 195 });
    }
    return lamps;
  }

  private updateMovingEntities(): void {
    // Oscillating barrier gates
    for (const m of this.runtimeMoving) {
      const t = this.animTime * m.cfg.speed + (m.cfg.phase ?? 0);
      const wave = 0.5 + 0.5 * Math.sin(t);
      m.x = m.cfg.x + m.cfg.dx * wave;
      m.y = m.cfg.y + m.cfg.dy * wave;
    }

    // Moving street & roundabout traffic
    for (const t of this.runtimeTraffic) {
      if (
        t.orbitRadius &&
        t.orbitCenterX !== undefined &&
        t.orbitCenterY !== undefined
      ) {
        const ang = (t.orbitAngle ?? 0) + (t.orbitSpeed ?? 0.014);
        t.orbitAngle = ang;
        t.x = t.orbitCenterX + Math.cos(ang) * t.orbitRadius;
        t.y = t.orbitCenterY + Math.sin(ang) * t.orbitRadius;
        const dirSign = (t.orbitSpeed ?? 0.014) >= 0 ? 1 : -1;
        t.uhel = ang + (Math.PI / 2) * dirSign;
        continue;
      }

      const dx = t.endX - t.startX;
      const dy = t.endY - t.startY;
      const dist = Math.hypot(dx, dy) || 1;
      t.x += (dx / dist) * t.speed;
      t.y += (dy / dist) * t.speed;

      const pastEnd =
        Math.abs(dx) >= Math.abs(dy)
          ? (dx >= 0 && t.x > t.endX) || (dx < 0 && t.x < t.endX)
          : (dy >= 0 && t.y > t.endY) || (dy < 0 && t.y < t.endY);
      if (pastEnd) {
        t.x = t.startX;
        t.y = t.startY;
      }
    }

    // Moving pedestrians crossing zebra stripes (with idle pause & knockdown tumble physics)
    const worldSizeForPeds = this.getWorldSize(this.activeLevel);
    for (const ped of this.runtimePedestrians) {
      if (ped.fallen) {
        if ((ped.fallProgress ?? 0) < 1) {
          ped.fallProgress = Math.min(1, (ped.fallProgress ?? 0) + 0.055);
        }
        ped.x += ped.vx ?? 0;
        ped.y += ped.vy ?? 0;
        ped.vx = (ped.vx ?? 0) * 0.88;
        ped.vy = (ped.vy ?? 0) * 0.88;
        ped.fallAngle = (ped.fallAngle ?? 0) + (ped.spin ?? 0);
        ped.spin = (ped.spin ?? 0) * 0.88;
        if (Math.hypot(ped.vx ?? 0, ped.vy ?? 0) < 0.06) {
          ped.vx = 0;
          ped.vy = 0;
        }
        ped.x = Math.max(28, Math.min(worldSizeForPeds.w - 28, ped.x));
        ped.y = Math.max(28, Math.min(worldSizeForPeds.h - 28, ped.y));
        continue;
      }

      if ((ped.pauseTimer ?? 0) > 0) {
        ped.pauseTimer = (ped.pauseTimer ?? 0) - FIXED_DT;
        continue;
      }

      const targetX = ped.dir === -1 ? ped.startX : ped.endX;
      const targetY = ped.dir === -1 ? ped.startY : ped.endY;
      const dx = targetX - ped.x;
      const dy = targetY - ped.y;
      const d = Math.hypot(dx, dy);
      if (d <= ped.speed + 1) {
        ped.dir = ped.dir === -1 ? 1 : -1;
        ped.pauseTimer = 0.65 + (Math.abs(Math.sin(ped.x + ped.y)) * 0.55);
      } else {
        ped.x += (dx / d) * ped.speed;
        ped.y += (dy / d) * ped.speed;
        ped.angle = Math.atan2(dy, dx);
        ped.walkCycle = (ped.walkCycle ?? 0) + ped.speed * 0.22;
      }
    }

    // Physics cones sliding with friction
    const ws = this.getWorldSize(this.activeLevel);
    for (const c of this.runtimeCones) {
      if (c.vx || c.vy) {
        c.x += c.vx ?? 0;
        c.y += c.vy ?? 0;
        c.vx = (c.vx ?? 0) * 0.9;
        c.vy = (c.vy ?? 0) * 0.9;
        if (Math.hypot(c.vx, c.vy) < 0.05) {
          c.vx = 0;
          c.vy = 0;
        }
        c.x = Math.max(28, Math.min(ws.w - 28, c.x));
        c.y = Math.max(28, Math.min(ws.h - 28, c.y));
      }
    }
  }

  private getTrafficLightState(tl: TrafficLight): 'green' | 'yellow' | 'red' {
    const cycle = tl.greenSec + tl.yellowSec + tl.redSec;
    if (cycle <= 0) return 'green';
    const t = (this.animTime + (tl.phase ?? 0)) % cycle;
    if (t < tl.greenSec) return 'green';
    if (t < tl.greenSec + tl.yellowSec) return 'yellow';
    return 'red';
  }

  private aktualizuj(): void {
    this.updateWeather();
    this.updateEffects();
    this.updateMovingEntities();

    if (this.screen !== 'hra') {
      this.audio.updateDriveAudio(false, 0, false, false);
      return;
    }

    // Freecam scouting mode: pan freely across map while keeping car parked
    if (this.freecamActive) {
      const wsCam = this.getWorldSize(this.activeLevel);
      const panSpeed = 9.5 / this.camZoom;
      if (this.klavesy['w'] || this.klavesy['arrowup']) this.camY -= panSpeed;
      if (this.klavesy['s'] || this.klavesy['arrowdown']) this.camY += panSpeed;
      if (this.klavesy['a'] || this.klavesy['arrowleft']) this.camX -= panSpeed;
      if (this.klavesy['d'] || this.klavesy['arrowright']) this.camX += panSpeed;
      this.camX = Math.max(80, Math.min(wsCam.w - 80, this.camX));
      this.camY = Math.max(80, Math.min(wsCam.h - 80, this.camY));
      this.audio.updateDriveAudio(false, 0, false, false);
      this.syncMultiplayerTick();
      return;
    }

    const gp = this.readGamepad();
    if (gp.restart && performance.now() - this.lastShiftTime > 400) {
      this.lastShiftTime = performance.now();
      this.restartLevel();
      return;
    }
    if (this.klavesy['h'] || gp.honk) this.honk();

    const spec = getCarSpec(this.save.selectedCarId);
    const up = this.save.upgrades;
    const isSnow = this.activeLevel.theme === 'snow';
    const isRain = this.activeLevel.theme === 'night_rain';

    // Effective vehicle physics including upgrades & weather surface
    const accel = spec.accel * (1 + up.engine * 0.1);
    const maxSpeed = spec.maxSpeed * (1 + up.engine * 0.08);
    const maxRev = spec.maxReverse * (1 + up.engine * 0.06);
    const brakePower = spec.brakePower * (1 + up.brakes * 0.12);
    const maxRejd =
      spec.maxSteer * (1 + up.steering * 0.06) * this.save.settings.steeringSensitivity;
    // Lower slip factor = tighter, more planted lateral grip (no soapy sliding on dry asphalt)
    const carGripOffset =
      spec.id === 'coupe'
        ? -0.06
        : spec.id === 'compact'
          ? -0.02
          : spec.id === 'van'
            ? 0.04
            : 0.02;
    // Oil slick traction loss detection
    this.onOilSlick = false;
    for (const o of this.activeLevel.oilSlicks ?? []) {
      const dx = (this.auto.x - o.x) / o.rx;
      const dy = (this.auto.y - o.y) / o.ry;
      if (dx * dx + dy * dy <= 1.0) {
        this.onOilSlick = true;
        break;
      }
    }

    const baseSlip = this.onOilSlick
      ? 0.93
      : isSnow
        ? 0.8
        : isRain
          ? 0.6
          : 0.44 + carGripOffset;
    const effectiveSlip = Math.max(
      this.onOilSlick ? 0.89 : 0.24,
      baseSlip - up.grip * (this.onOilSlick ? 0.015 : 0.055)
    );

    const binds = this.getKeybinds();
    const plyn =
      this.klavesy[binds.up] || this.klavesy['arrowup'] || this.touch.up || gp.gas > 0.2;
    const brzda =
      this.klavesy[binds.down] || this.klavesy['arrowdown'] || this.touch.down || gp.brake > 0.2;
    const rucniBrzda =
      this.klavesy[binds.handbrake] || this.touch.handbrake || gp.handbrake;
    const vlevo =
      this.klavesy[binds.left] || this.klavesy['arrowleft'] || this.touch.left || gp.steer < -0.15;
    const vpravo =
      this.klavesy[binds.right] || this.klavesy['arrowright'] || this.touch.right || gp.steer > 0.15;
    const boosting =
      Boolean(this.klavesy[binds.boost]) &&
      plyn &&
      this.nitroFuel > 1 &&
      !this.hotovo &&
      !this.failed;

    if (boosting) {
      this.nitroFuel = Math.max(0, this.nitroFuel - 0.72);
    } else if (!this.hotovo && !this.failed) {
      this.nitroFuel = Math.min(100, this.nitroFuel + 0.14);
    }

    const speedAbsNow = Math.hypot(this.auto.vx, this.auto.vy);
    const speedRatioSteer = Math.min(1, speedAbsNow / Math.max(4, maxSpeed));
    // Realistic speed-sensitive steering lock: full lock for parking, calmer at speed
    const dynamicMaxSteer = maxRejd * (1 - speedRatioSteer * 0.42);

    let cilovyRejd = 0;
    if (gp.steer !== 0) {
      cilovyRejd = gp.steer * dynamicMaxSteer;
    } else {
      if (vlevo) cilovyRejd -= dynamicMaxSteer;
      if (vpravo) cilovyRejd += dynamicMaxSteer;
    }
    const reversingSteer =
      cilovyRejd !== 0 &&
      Math.sign(cilovyRejd) !== Math.sign(this.auto.uhelKol) &&
      Math.abs(this.auto.uhelKol) > 0.01;
    // Weighted rack-and-pinion turn-in + realistic self-centering proportional to rolling speed
    const selfCenterRate =
      speedAbsNow < 0.15 ? 0.08 : 0.12 + Math.min(0.28, speedAbsNow * 0.055);
    const steerLerp =
      cilovyRejd === 0
        ? selfCenterRate
        : reversingSteer
          ? 0.28
          : 0.2;
    this.auto.uhelKol += (cilovyRejd - this.auto.uhelKol) * steerLerp;
    if (cilovyRejd === 0 && Math.abs(this.auto.uhelKol) < 0.006 && speedAbsNow > 0.2) {
      this.auto.uhelKol = 0;
    }

    const fx = Math.cos(this.auto.uhel);
    const fy = Math.sin(this.auto.uhel);
    const rx = -fy;
    const ry = fx;

    let vpred = this.auto.vx * fx + this.auto.vy * fy;
    let bokem = this.auto.vx * rx + this.auto.vy * ry;

    this.auto.brzdi = false;
    this.auto.couva = false;

    const isManual = this.save.settings.transmission === 'manual';

    if (!this.hotovo && !this.failed) {
      this.cas += FIXED_DT;
      this.save.stats.totalPlayTimeSec += FIXED_DT;
      this.statsSaveTimer += FIXED_DT;

      // Time attack / level timeout check
      const activeLimit =
        this.mode === 'time_attack'
          ? Math.max(15, this.activeLevel.parTime2)
          : this.activeLevel.timeLimit;
      if (this.cas >= activeLimit) {
        this.triggerFail('time');
      }

      if (isManual) {
        if (this.auto.gear === 'P') {
          vpred *= 0.72;
          this.auto.brzdi = true;
        } else if (this.auto.gear === 'N') {
          if (brzda) {
            vpred *= 0.88;
            this.auto.brzdi = true;
          }
        } else if (this.auto.gear === 'D') {
          if (plyn) vpred += vpred < 0 ? brakePower : accel;
          if (brzda) {
            vpred = Math.max(0, vpred - brakePower);
            this.auto.brzdi = true;
          }
        } else if (this.auto.gear === 'R') {
          if (plyn) {
            vpred -= accel * 0.82;
            this.auto.couva = true;
          }
          if (brzda) {
            vpred = Math.min(0, vpred + brakePower);
            this.auto.brzdi = true;
          }
        }
      } else {
        if (plyn) {
          vpred += vpred < 0 ? brakePower : accel;
          if (vpred < 0) this.auto.brzdi = true;
        } else if (brzda) {
          if (vpred > 0.35) {
            vpred -= brakePower;
            this.auto.brzdi = true;
          } else {
            vpred -= accel * 0.78;
            this.auto.couva = true;
          }
        }
        this.auto.gear =
          this.auto.couva || vpred < -0.2 ? 'R' : Math.abs(vpred) < 0.08 ? 'P' : 'D';
      }
    } else {
      vpred *= 0.88;
    }

    // Smooth realistic rolling resistance & engine braking (slightly gentler coasting)
    const drag = rucniBrzda
      ? 0.892
      : plyn || brzda
        ? isSnow
          ? 0.98
          : isRain
            ? 0.974
            : 0.971
        : isSnow
          ? 0.976
          : isRain
            ? 0.962
            : 0.955;
    vpred *= drag;
    vpred = Math.max(maxRev, Math.min(maxSpeed, vpred));
    if (!plyn && !brzda && Math.abs(vpred) < 0.035) vpred = 0;

    // Realistic Ackermann bicycle kinematics (signed vpred gives natural reversing)
    const speedFactor = Math.min(1, Math.abs(vpred) / 1.4);
    const highSpeedStability = Math.max(0.72, 1.0 - Math.max(0, Math.abs(vpred) - 3.0) * 0.04);
    const uhlovaRychlost =
      (vpred / (this.auto.rozvor * 1.04)) *
      Math.tan(this.auto.uhelKol) *
      0.95 *
      highSpeedStability;
    this.auto.uhel += uhlovaRychlost * (0.25 + 0.75 * speedFactor);

    // Subtle weight transfer & progressive lateral tire grip
    const prilnavost = rucniBrzda
      ? Math.min(0.945, Math.max(0.84, effectiveSlip + 0.34))
      : effectiveSlip;
    bokem *= prilnavost;
    const lateralKick = rucniBrzda
      ? 0.145
      : isSnow
        ? 0.14
        : isRain
          ? 0.05
          : 0.028;
    bokem += -uhlovaRychlost * vpred * lateralKick;
    if (Math.abs(bokem) < 0.012) bokem = 0;

    this.auto.driftuje =
      (rucniBrzda && Math.abs(vpred) > 1.1) || Math.abs(bokem) > 0.85;
    if (this.auto.driftuje && !this.hotovo && !this.failed) {
      this.save.stats.totalDriftSec += FIXED_DT;
      this.dailyDriftAccum += FIXED_DT;
      if (this.dailyDriftAccum >= 1) {
        this.dailyDriftAccum -= 1;
        this.bumpDailyQuest('drift_sec', 1);
      }
      if (this.save.stats.totalDriftSec >= 6) {
        this.checkAndGrantAchievement('drift_master');
      }
      this.statsDirty = true;
    }

    // Apply extra forward punch & flame particles when Nitro Turbo Boost is active
    if (boosting) {
      vpred += accel * 0.55;
      this.auto.vx += Math.cos(this.auto.uhel) * accel * 0.5;
      this.auto.vy += Math.sin(this.auto.uhel) * accel * 0.5;
      this.auto.v = Math.hypot(this.auto.vx, this.auto.vy) * (vpred >= 0 ? 1 : -1);
      if (Math.random() < 0.85) {
        this.spawnSmoke(
          this.auto.x - Math.cos(this.auto.uhel) * (this.auto.w / 2 + 4),
          this.auto.y - Math.sin(this.auto.uhel) * (this.auto.w / 2 + 4),
          Math.random() < 0.5 ? '#38bdf8' : '#f97316',
          5.2
        );
      }
    }

    // Active emergency siren audio & reverse warning beep on ambulance/van
    this.audio.tickSiren(this.sirenActive && this.canUseSiren() && !this.hotovo && !this.failed);
    const carSpecBody = getCarSpec(this.save.selectedCarId).body;
    this.audio.tickReverseBeep(
      (carSpecBody === 'van' || carSpecBody === 'ambulance') &&
        (this.auto.couva || this.auto.gear === 'R') &&
        !this.hotovo &&
        !this.failed
    );

    const nfx = Math.cos(this.auto.uhel);
    const nfy = Math.sin(this.auto.uhel);
    const nrx = -nfy;
    const nry = nfx;

    this.auto.vx = nfx * vpred + nrx * bokem;
    this.auto.vy = nfy * vpred + nry * bokem;
    this.auto.v = Math.hypot(this.auto.vx, this.auto.vy) * (vpred >= 0 ? 1 : -1);

    const narazovaRychlost = this.auto.v;
    this.auto.x += this.auto.vx;
    this.auto.y += this.auto.vy;

    if (!this.hotovo && !this.failed) {
      this.save.stats.totalDistanceM += Math.hypot(this.auto.vx, this.auto.vy) * 0.045;
      this.statsDirty = true;
    }

    // Skid marks + custom colored drift tire smoke + exhaust puffs
    const rearCenterX = this.auto.x - nfx * (this.auto.w * 0.3);
    const rearCenterY = this.auto.y - nfy * (this.auto.w * 0.3);
    const rl = {
      x: rearCenterX - nrx * (this.auto.h * 0.45),
      y: rearCenterY - nry * (this.auto.h * 0.45),
    };
    const rr = {
      x: rearCenterX + nrx * (this.auto.h * 0.45),
      y: rearCenterY + nry * (this.auto.h * 0.45),
    };

    if (this.auto.driftuje && this.prevRearLeft && this.prevRearRight) {
      const skidColor = this.onOilSlick
        ? 'rgba(15, 10, 25, 0.55)'
        : isSnow
          ? 'rgba(148, 163, 184, 0.42)'
          : 'rgba(10, 12, 16, 0.42)';
      this.skidMarks.push(
        { x1: this.prevRearLeft.x, y1: this.prevRearLeft.y, x2: rl.x, y2: rl.y, alpha: 0.42, color: skidColor },
        { x1: this.prevRearRight.x, y1: this.prevRearRight.y, x2: rr.x, y2: rr.y, alpha: 0.42, color: skidColor }
      );
      if (this.skidMarks.length > MAX_SKIDS) {
        this.skidMarks.splice(0, this.skidMarks.length - MAX_SKIDS);
      }
      if (Math.random() < 0.48) {
        const smokeCol = this.save.customization.smokeColor || (isSnow ? '#f8fafc' : '#cbd5e1');
        this.spawnSmoke(rl.x, rl.y, smokeCol, 4.4);
        this.spawnSmoke(rr.x, rr.y, smokeCol, 4.4);
      }
    }
    this.prevRearLeft = rl;
    this.prevRearRight = rr;

    this.exhaustTick++;
    if (plyn && this.exhaustTick % 9 === 0 && !this.hotovo) {
      this.spawnSmoke(
        this.auto.x - nfx * (this.auto.w / 2 + 2) + nrx * 7,
        this.auto.y - nfy * (this.auto.w / 2 + 2) + nry * 7,
        'rgba(200, 210, 220, 0.5)',
        3.5
      );
    }
    if (this.auto.damage >= 3 && this.exhaustTick % 8 === 0) {
      this.spawnSmoke(
        this.auto.x + nfx * (this.auto.w * 0.34),
        this.auto.y + nfy * (this.auto.w * 0.34),
        'rgba(100, 116, 139, 0.55)',
        5.5
      );
    }

    // Dynamic physics cone collisions (fun scatter, no harsh bump penalty!)
    for (const c of this.runtimeCones) {
      const dist = Math.hypot(this.auto.x - c.x, this.auto.y - c.y);
      if (dist < Math.max(this.auto.w, this.auto.h) * 0.46) {
        const nx = (c.x - this.auto.x) / (dist || 1);
        const ny = (c.y - this.auto.y) / (dist || 1);
        const push = Math.max(2.5, Math.abs(this.auto.v) * 1.4);
        c.vx = nx * push;
        c.vy = ny * push;
        c.fallen = true;
        c.angle = Math.atan2(ny, nx);
        if (performance.now() - this.lastConeHit > 160) {
          this.lastConeHit = performance.now();
          this.audio.hrajKuzel();
        }
      }
    }

    // Collectible coins
    for (const coin of this.runtimeCoins) {
      if (coin.collected) continue;
      if (Math.hypot(this.auto.x - coin.x, this.auto.y - coin.y) < 30) {
        coin.collected = true;
        this.audio.hrajMinci();
        this.spawnBurst(coin.x, coin.y, '#ffd60a', 10);
        this.bumpDailyQuest('coins', 1);
      }
    }

    // Sequential multi-stop checkpoints (A -> B -> C)
    const nextCp = this.runtimeCheckpoints.find((cp) => !cp.reached);
    if (nextCp && Math.hypot(this.auto.x - nextCp.x, this.auto.y - nextCp.y) < nextCp.radius + 14) {
      nextCp.reached = true;
      this.audio.hrajCheckpoint();
      this.spawnBurst(nextCp.x, nextCp.y, '#30d158', 16);
      this.showToast(
        this.save.settings.language === 'en'
          ? `Checkpoint ${nextCp.label} reached!`
          : `Bod ${nextCp.label} projet!`,
        1.5
      );
    }

    // Speed bumps — jolt if driven over too fast!
    const nowMs = performance.now();
    for (const sb of this.activeLevel.speedBumps ?? []) {
      const inside =
        this.auto.x >= sb.x - 10 &&
        this.auto.x <= sb.x + sb.sirka + 10 &&
        this.auto.y >= sb.y - 10 &&
        this.auto.y <= sb.y + sb.vyska + 10;
      if (inside && Math.abs(this.auto.v) > 3.2 && nowMs - this.lastSpeedBumpHit > 700) {
        this.lastSpeedBumpHit = nowMs;
        this.shakeTime = 0.14;
        this.shakeStrength = 4.5;
        this.audio.hrajBump();
        this.auto.vx *= 0.7;
        this.auto.vy *= 0.7;
        this.narazy++;
        this.auto.damage = Math.min(5, this.auto.damage + 1);
        this.showToast(
          this.save.settings.language === 'en'
            ? 'Too fast on speed bump!'
            : 'Moc rychle přes retardér!',
          1.4
        );
      }
    }

    // Traffic light red-light stop bar check
    for (const tl of this.runtimeTrafficLights) {
      if (
        this.getTrafficLightState(tl) === 'red' &&
        tl.stopX !== undefined &&
        tl.stopY !== undefined &&
        tl.stopW !== undefined &&
        tl.stopH !== undefined &&
        Math.abs(this.auto.v) > 0.8 &&
        nowMs - this.lastLightPenalty > 2200
      ) {
        if (
          this.auto.x >= tl.stopX &&
          this.auto.x <= tl.stopX + tl.stopW + 24 &&
          this.auto.y >= tl.stopY &&
          this.auto.y <= tl.stopY + tl.stopH
        ) {
          this.lastLightPenalty = nowMs;
          this.narazy++;
          this.audio.hrajNpcHorn();
          this.showToast(
            this.save.settings.language === 'en'
              ? 'Red light! +1 penalty'
              : 'Jízda na červenou! (+1 penalizace)',
            1.8
          );
        }
      }
    }

    // Pedestrian knockdown collision check (player launches pedestrian with tumble animation)
    for (const ped of this.runtimePedestrians) {
      if (ped.fallen) continue;
      if (Math.hypot(this.auto.x - ped.x, this.auto.y - ped.y) < 30 && nowMs - this.lastPedHit > 280) {
        this.lastPedHit = nowMs;
        ped.fallen = true;
        ped.fallProgress = 0;
        const impactAngle = Math.atan2(ped.y - this.auto.y, ped.x - this.auto.x);
        const carSpd = Math.hypot(this.auto.vx, this.auto.vy);
        const launch = Math.max(4.5, Math.min(11.5, carSpd * 1.45 + 3.2));
        ped.vx = Math.cos(impactAngle) * launch + this.auto.vx * 0.4;
        ped.vy = Math.sin(impactAngle) * launch + this.auto.vy * 0.4;
        ped.fallAngle = ped.angle ?? 0;
        ped.spin = (Math.random() > 0.5 ? 1 : -1) * (0.24 + Math.random() * 0.16);

        this.narazy += 2;
        this.auto.vx *= 0.62;
        this.auto.vy *= 0.62;
        this.shakeTime = 0.22;
        this.shakeStrength = 5.5;
        this.audio.hrajPedestrianHit();
        this.spawnBurst(ped.x, ped.y, '#ef4444', 12);
        this.spawnBurst(ped.x, ped.y, '#cbd5e1', 8);
        this.showToast(
          this.save.settings.language === 'en'
            ? 'Pedestrian knocked down! (+2 penalty)'
            : 'Srazil jsi chodce! (+2 penalizace)',
          2.0
        );
        if (this.mode === 'one_hit' && !this.hotovo && !this.failed) {
          this.triggerFail('hit');
        }
      }
    }

    // NPC car honk reaction when player blocks their lane nearby
    if (nowMs - this.lastNpcHorn > 2400 && !this.hotovo && !this.failed) {
      for (const tc of this.runtimeTraffic) {
        const dist = Math.hypot(this.auto.x - tc.x, this.auto.y - tc.y);
        if (dist < 115 && dist > 55) {
          const toPlayerX = this.auto.x - tc.x;
          const toPlayerY = this.auto.y - tc.y;
          const dot =
            toPlayerX * Math.cos(tc.uhel) + toPlayerY * Math.sin(tc.uhel);
          if (dot > 35) {
            this.lastNpcHorn = nowMs;
            this.audio.hrajNpcHorn();
            this.hornWaves.push({ x: tc.x, y: tc.y, radius: 18, alpha: 0.7 });
            break;
          }
        }
      }
    }

    // Accurate SAT Oriented Bounding Box Collision
    const ws = this.getWorldSize(this.activeLevel);
    const carBox: OrientedBox = {
      x: this.auto.x,
      y: this.auto.y,
      w: this.auto.w - 2,
      h: this.auto.h - 2,
      angle: this.auto.uhel,
    };

    const colliders = this.getStaticAndDynamicOBBs();
    let collided = false;
    let impactPoint = { x: this.auto.x, y: this.auto.y };

    // Arena outer walls clamp with smooth bounce
    const margin = 22;
    const hw = this.auto.w / 2;
    const hh = this.auto.h / 2;
    const extX = Math.abs(Math.cos(this.auto.uhel)) * hw + Math.abs(Math.sin(this.auto.uhel)) * hh;
    const extY = Math.abs(Math.sin(this.auto.uhel)) * hw + Math.abs(Math.cos(this.auto.uhel)) * hh;

    if (this.auto.x - extX < margin) {
      this.auto.x = margin + extX;
      collided = true;
      impactPoint = { x: margin, y: this.auto.y };
    } else if (this.auto.x + extX > ws.w - margin) {
      this.auto.x = ws.w - margin - extX;
      collided = true;
      impactPoint = { x: ws.w - margin, y: this.auto.y };
    }
    if (this.auto.y - extY < margin) {
      this.auto.y = margin + extY;
      collided = true;
      impactPoint = { x: this.auto.x, y: margin };
    } else if (this.auto.y + extY > ws.h - margin) {
      this.auto.y = ws.h - margin - extY;
      collided = true;
      impactPoint = { x: this.auto.x, y: ws.h - margin };
    }

    carBox.x = this.auto.x;
    carBox.y = this.auto.y;

    for (const obs of colliders) {
      const mtv = checkOBBCollision(carBox, obs);
      if (mtv) {
        this.auto.x += mtv.x;
        this.auto.y += mtv.y;
        carBox.x = this.auto.x;
        carBox.y = this.auto.y;
        collided = true;
        impactPoint = {
          x: this.auto.x - mtv.x * 2,
          y: this.auto.y - mtv.y * 2,
        };
      }
    }

    // Smooth circular collision for roundabout curb islands
    for (const p of this.activeLevel.prekazky) {
      if (!p.circle) continue;
      const cx = p.x + p.sirka / 2;
      const cy = p.y + p.vyska / 2;
      const r = Math.min(p.sirka, p.vyska) / 2;
      const carRadius = Math.max(this.auto.w, this.auto.h) * 0.36;
      const dx = this.auto.x - cx;
      const dy = this.auto.y - cy;
      const dist = Math.hypot(dx, dy);
      const minDist = r + carRadius;
      if (dist < minDist) {
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        const push = minDist - dist;
        this.auto.x += nx * push;
        this.auto.y += ny * push;
        collided = true;
        impactPoint = { x: cx + nx * r, y: cy + ny * r };
      }
    }

    if (collided) {
      const odraz = -narazovaRychlost * 0.4;
      this.auto.vx = nfx * odraz;
      this.auto.vy = nfy * odraz;
      this.auto.v = odraz;
      this.prevRearLeft = null;
      this.prevRearRight = null;

      const ted = performance.now();
      if (ted - this.posledniNaraz > 320 && Math.abs(narazovaRychlost) > 0.45) {
        this.narazy++;
        this.auto.damage = Math.min(5, this.auto.damage + 1);
        this.save.stats.totalBumps++;
        this.statsDirty = true;
        this.posledniNaraz = ted;
        this.shakeTime = 0.16;
        this.shakeStrength = Math.min(7, 2 + Math.abs(narazovaRychlost) * 0.8);
        this.spawnBurst(impactPoint.x, impactPoint.y, '#ff9f0a', 10);
        this.audio.hrajNaraz();

        if (this.mode === 'one_hit' && !this.hotovo && !this.failed) {
          this.triggerFail('hit');
        }
        this.emitSnapshot(true);
      }
    }

    // Parking sensors calculation & audio beep
    this.updateSensors(colliders);
    if (this.save.settings.showSensors && !this.hotovo && !this.failed) {
      const maxP = Math.max(
        this.sensors.fl,
        this.sensors.fr,
        this.sensors.rl,
        this.sensors.rr
      );
      if (maxP > 0.35 && Math.abs(this.auto.v) > 0.08) {
        this.audio.updateSensorBeep(maxP);
      }
    }

    // Ghost frame recording
    if (!this.hotovo && !this.failed) {
      this.ghostSampleTick++;
      if (this.ghostSampleTick % 3 === 0 && this.currentGhost.length < MAX_GHOST_FRAMES) {
        this.currentGhost.push({
          x: Math.round(this.auto.x * 10) / 10,
          y: Math.round(this.auto.y * 10) / 10,
          uhel: Math.round(this.auto.uhel * 100) / 100,
        });
      }
    }

    // Continuous engine + tire screech audio
    this.audio.updateDriveAudio(
      !this.hotovo && !this.failed,
      Math.abs(this.auto.v),
      this.auto.driftuje,
      isSnow
    );

    // Smooth camera follow on larger maps (+ subtle look-behind when reversing)
    const lookMult =
      this.save.settings.showReverseCamera !== false && (this.auto.couva || this.auto.gear === 'R')
        ? -65
        : 70;
    if (ws.w > SVET.w) {
      const targetX = this.clampCam(
        this.auto.x + nfx * lookMult,
        SVET.w,
        ws.w
      );
      this.camX += (targetX - this.camX) * 0.08;
    } else {
      this.camX = SVET.w / 2;
    }
    if (ws.h > SVET.h) {
      const targetY = this.clampCam(
        this.auto.y + nfy * (lookMult * 0.65),
        SVET.h,
        ws.h
      );
      this.camY += (targetY - this.camY) * 0.08;
    } else {
      this.camY = SVET.h / 2;
    }

    // Periodic background save of stats
    if (this.statsDirty && this.statsSaveTimer >= 5) {
      persistSave(this.save);
      this.statsDirty = false;
      this.statsSaveTimer = 0;
    }

    // Parking completion check (requires all multi-stop checkpoints first)
    const allCheckpointsDone = this.runtimeCheckpoints.every((cp) => cp.reached);
    if (!this.hotovo && !this.failed) {
      const { inside, directionOk } = this.checkBoxAlignment();
      if (inside && directionOk && allCheckpointsDone && Math.abs(this.auto.v) < 0.3) {
        this.completeLevel();
      }
    }

    this.syncMultiplayerTick();
  }

  private syncMultiplayerTick(): void {
    if (!this.mpRoom || this.screen !== 'hra') return;
    this.mpSyncAccum += FIXED_DT;
    if (this.mpSyncAccum < 0.05) return; // 20 Hz updates
    this.mpSyncAccum = 0;
    const spec = getCarSpec(this.save.selectedCarId);
    this.mp.sendUpdate({
      x: this.auto.x,
      y: this.auto.y,
      uhel: this.auto.uhel,
      steerAngle: this.auto.uhelKol,
      speed: this.auto.v,
      body: spec.body,
      color: this.save.customization.color,
      custom: this.save.customization,
      braking: this.auto.brzdi,
      reversing: this.auto.couva,
      sirenOn: this.sirenActive && this.canUseSiren(),
      damage: this.auto.damage,
      bumps: this.narazy,
      levelIndex: this.levelIndex,
    });
  }

  private triggerFail(reason: 'time' | 'hit'): void {
    this.failed = true;
    this.failReason = reason;
    this.audio.hrajProhra();
    this.emitSnapshot(true);
  }

  private completeLevel(): void {
    this.hotovo = true;
    const lvl = this.activeLevel;
    const stars = computeStars(this.cas, this.narazy, lvl.parTime3, lvl.parTime2);
    const coinsPicked = this.runtimeCoins.filter((c) => c.collected).length;

    const prevRec = this.save.records[lvl.id];
    const { record, isNewBestTime } = updateLevelRecord(
      prevRec,
      this.cas,
      this.narazy,
      stars,
      coinsPicked
    );

    const modeBonus =
      this.mode === 'one_hit'
        ? 45
        : this.mode === 'reverse_only'
          ? 35
          : this.mode === 'time_attack'
            ? 30
            : 0;
    const baseReward = prevRec?.completed
      ? Math.round(lvl.coinReward * (lvl.id === 'lvl-10' ? 0.65 : 0.4))
      : lvl.coinReward;
    const cleanBonus = this.narazy === 0 ? 25 : 0;
    const dailyBonus =
      this.isDailyChallenge && this.save.dailyChallengeClaimedDate !== getTodayKey()
        ? 180
        : 0;
    if (dailyBonus > 0) {
      this.save.dailyChallengeClaimedDate = getTodayKey();
    }
    this.isDailyChallenge = false;
    const totalEarned = baseReward + coinsPicked * 15 + cleanBonus + modeBonus + dailyBonus;

    this.bumpDailyQuest('complete_levels', 1);
    if (this.narazy === 0) this.bumpDailyQuest('clean_parks', 1);

    this.earnedStars = stars;
    this.earnedCoins = totalEarned;
    this.newBestTime = isNewBestTime;

    this.save.records[lvl.id] = record;
    this.save.coins += totalEarned;
    this.save.stats.totalCoinsEarned += totalEarned;
    this.save.stats.levelsCompletedTotal++;

    if (isNewBestTime && this.currentGhost.length > 5) {
      this.save.ghosts[lvl.id] = this.currentGhost;
    }

    // Achievements checks
    this.checkAndGrantAchievement('first_park');
    if (this.narazy === 0) this.checkAndGrantAchievement('no_scratch');
    if (stars === 3) this.checkAndGrantAchievement('three_stars');
    if (lvl.theme === 'night_rain') this.checkAndGrantAchievement('night_driver');
    if (this.save.settings.transmission === 'manual') {
      this.checkAndGrantAchievement('manual_pro');
    }
    if (this.save.stats.totalCoinsEarned >= 200) {
      this.checkAndGrantAchievement('coin_hunter');
    }
    const coreDone = levely.every((cl) => this.save.records[cl.id]?.completed);
    if (coreDone) this.checkAndGrantAchievement('all_levels');

    persistSave(this.save);
    this.statsDirty = false;
    if (this.mpRoom) {
      this.mp.sendFinished(this.cas, this.narazy);
    }
    this.audio.hrajZaparkovano();
    this.spawnConfetti(this.auto.x, this.auto.y);
    this.emitSnapshot(true);
  }

  private checkAndGrantAchievement(id: string): void {
    if (this.save.achievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.save.achievements.push(id);
    this.save.coins += def.reward;
    this.save.stats.totalCoinsEarned += def.reward;
    this.newlyUnlockedAchievements.push(id);
    this.audio.hrajAchievement();
  }

  private updateSensors(colliders: OrientedBox[]): void {
    const hw = this.auto.w / 2;
    const hh = this.auto.h / 2;
    const cos = Math.cos(this.auto.uhel);
    const sin = Math.sin(this.auto.uhel);

    const toWorld = (lx: number, ly: number) => ({
      x: this.auto.x + cos * lx - sin * ly,
      y: this.auto.y + sin * lx + cos * ly,
    });

    const pts = {
      fl: toWorld(hw, -hh + 5),
      fr: toWorld(hw, hh - 5),
      rl: toWorld(-hw, -hh + 5),
      rr: toWorld(-hw, hh - 5),
    };

    const ws = this.getWorldSize(this.activeLevel);
    const range = 72;

    const minDist = (pt: { x: number; y: number }): number => {
      let d = Math.min(pt.x - 20, ws.w - 20 - pt.x, pt.y - 20, ws.h - 20 - pt.y);
      for (const o of colliders) {
        const od = pointToOBBDistance(pt.x, pt.y, o);
        if (od < d) d = od;
      }
      for (const p of this.activeLevel.prekazky) {
        if (!p.circle) continue;
        const cx = p.x + p.sirka / 2;
        const cy = p.y + p.vyska / 2;
        const r = Math.min(p.sirka, p.vyska) / 2;
        const od = Math.max(0, Math.hypot(pt.x - cx, pt.y - cy) - r);
        if (od < d) d = od;
      }
      return Math.max(0, Math.min(1, 1 - d / range));
    };

    this.sensors = {
      fl: minDist(pts.fl),
      fr: minDist(pts.fr),
      rl: minDist(pts.rl),
      rr: minDist(pts.rr),
    };
  }

  private spawnSmoke(x: number, y: number, color: string, size = 4): void {
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 0.6,
      vy: (Math.random() - 0.5) * 0.6,
      life: 0,
      maxLife: 24 + Math.random() * 14,
      size,
      color,
      shape: 'circle',
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1 + Math.random() * 3.1;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 18 + Math.random() * 14,
        size: 2.2 + Math.random() * 2.2,
        color,
        shape: 'rect',
      });
    }
  }

  private spawnConfetti(x: number, y: number): void {
    const colors = ['#30d158', '#ffd60a', '#64d2ff', '#ff453a', '#f2f2f7'];
    for (let i = 0; i < 42; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.5,
        life: 0,
        maxLife: 46 + Math.random() * 26,
        size: 4 + Math.random() * 3,
        color: colors[i % colors.length],
        shape: 'rect',
      });
    }
  }

  private updateWeather(): void {
    const theme = this.activeLevel.theme;
    if (theme !== 'night_rain' && theme !== 'snow') return;
    for (const d of this.weatherDrops) {
      d.y += theme === 'snow' ? d.speed * 0.22 : d.speed;
      d.x += theme === 'snow' ? Math.sin(this.animTime * 1.4 + d.y * 0.02) * 0.5 : d.drift;
      if (d.y > SVET.h + 20) {
        d.y = -20;
        d.x = Math.random() * (SVET.w + 80) - 40;
      }
      if (d.x > SVET.w + 40) d.x = -20;
    }
  }

  private updateEffects(): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - FIXED_DT);
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= FIXED_DT;
      if (this.toastTimer <= 0) {
        this.toastTimer = 0;
        this.toastText = '';
        this.emitSnapshot(true);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.shape === 'circle') p.size += 0.14;
      p.life += 1;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }

    for (let i = this.hornWaves.length - 1; i >= 0; i--) {
      const w = this.hornWaves[i];
      w.radius += 2.6;
      w.alpha -= 0.04;
      if (w.alpha <= 0) this.hornWaves.splice(i, 1);
    }
  }

  // --- RENDERING ---

  private drawArena(): void {
    const ctx = this.ctx;
    const lvl = this.activeLevel;
    const ws = this.getWorldSize(lvl);
    const theme = lvl.theme;

    ctx.fillStyle = this.getThemePattern(theme) ?? '#232830';
    ctx.fillRect(0, 0, ws.w, ws.h);

    // Theme-specific floor details
    if (theme === 'night_rain') {
      // Subtle glossy rain puddles + live ripple rings
      ctx.fillStyle = 'rgba(100, 180, 255, 0.065)';
      ctx.beginPath();
      ctx.ellipse(ws.w * 0.3, ws.h * 0.28, 120, 54, 0.2, 0, Math.PI * 2);
      ctx.ellipse(ws.w * 0.68, ws.h * 0.72, 145, 58, -0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(180, 225, 255, 0.16)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const phase = (this.animTime * 0.9 + i * 0.27) % 1;
        const rx = i < 2 ? ws.w * 0.3 + (i * 70 - 35) : ws.w * 0.68 + ((i - 2) * 85 - 42);
        const ry = i < 2 ? ws.h * 0.28 + (i * 18 - 9) : ws.h * 0.72 + ((i - 2) * 20 - 10);
        ctx.globalAlpha = 1 - phase;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 6 + phase * 26, 3 + phase * 11, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (theme === 'sunset') {
      // Golden lane tint across central street
      const sunGrad = ctx.createLinearGradient(0, 0, ws.w, ws.h);
      sunGrad.addColorStop(0, 'rgba(255, 165, 90, 0.14)');
      sunGrad.addColorStop(1, 'rgba(120, 60, 110, 0.1)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, ws.w, ws.h);
    }

    // Subtle parking bay/lane grid lines
    ctx.strokeStyle =
      theme === 'snow'
        ? 'rgba(71, 85, 105, 0.12)'
        : 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1.5;
    for (let x = 160; x < ws.w; x += 160) {
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.lineTo(x, ws.h - 24);
      ctx.stroke();
    }
    for (let y = 180; y < ws.h; y += 180) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(ws.w - 24, y);
      ctx.stroke();
    }

    // Guiding editor grid
    if (this.screen === 'editor') {
      ctx.strokeStyle = 'rgba(255, 214, 10, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 40; x < ws.w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, ws.h - 20);
        ctx.stroke();
      }
      for (let y = 40; y < ws.h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(ws.w - 20, y);
        ctx.stroke();
      }
    }

    // Painted asphalt directional arrows
    for (const ar of lvl.arrows ?? []) {
      ctx.save();
      ctx.translate(ar.x, ar.y);
      ctx.rotate(ar.uhel);
      ctx.fillStyle =
        theme === 'snow'
          ? 'rgba(51, 65, 85, 0.25)'
          : 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(-18, -5);
      ctx.lineTo(4, -5);
      ctx.lineTo(4, -12);
      ctx.lineTo(22, 0);
      ctx.lineTo(4, 12);
      ctx.lineTo(4, 5);
      ctx.lineTo(-18, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Subtle drainage grates along edges for realistic street detail
    ctx.save();
    ctx.strokeStyle = theme === 'snow' ? 'rgba(71, 85, 105, 0.28)' : 'rgba(0, 0, 0, 0.45)';
    ctx.fillStyle = theme === 'snow' ? 'rgba(100, 116, 139, 0.25)' : 'rgba(10, 14, 20, 0.55)';
    for (let gx = 190; gx < ws.w - 140; gx += 340) {
      for (const gy of [28, ws.h - 40]) {
        ctx.fillRect(gx, gy, 24, 12);
        ctx.lineWidth = 1;
        for (let sx = gx + 4; sx < gx + 22; sx += 5) {
          ctx.beginPath();
          ctx.moveTo(sx, gy + 2);
          ctx.lineTo(sx, gy + 10);
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // Painted roundabout rings (Level 12 & Level 19)
    if (lvl.id === 'lvl-12' || lvl.id === 'lvl-19') {
      const rcx = lvl.id === 'lvl-12' ? 830 : 630;
      const rcy = 510;
      const midR = lvl.id === 'lvl-12' ? 290 : 215;
      const bandW = lvl.id === 'lvl-12' ? 175 : 132;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = bandW;
      ctx.beginPath();
      ctx.arc(rcx, rcy, midR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 214, 10, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([20, 16]);
      ctx.beginPath();
      ctx.arc(rcx, rcy, midR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rcx, rcy, midR - bandW / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rcx, rcy, midR + bandW / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if ((lvl.traffic ?? []).length > 0) {
      // Painted street dashed divider lines
      ctx.save();
      ctx.setLineDash([28, 22]);
      ctx.strokeStyle = 'rgba(255, 214, 10, 0.34)';
      ctx.lineWidth = 2.5;
      const midY =
        lvl.id === 'lvl-6'
          ? 360
          : lvl.id === 'lvl-11'
            ? 532
            : lvl.id === 'lvl-13'
              ? 520
              : lvl.id === 'lvl-14'
                ? 545
                : lvl.id === 'lvl-17'
                  ? 400
                  : 468;
      ctx.beginPath();
      ctx.moveTo(24, midY);
      ctx.lineTo(ws.w - 24, midY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Automatic crisp zebra crosswalks under every walking pedestrian path
    ctx.save();
    ctx.fillStyle = theme === 'snow' ? 'rgba(51, 65, 85, 0.24)' : 'rgba(255, 255, 255, 0.16)';
    for (const ped of lvl.pedestrians ?? []) {
      const dx = ped.endX - ped.startX;
      const dy = ped.endY - ped.startY;
      const len = Math.hypot(dx, dy);
      if (len < 30) continue;
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(ped.startX, ped.startY);
      ctx.rotate(ang);
      for (let d = 8; d < len - 12; d += 22) {
        ctx.fillRect(d, -22, 11, 44);
      }
      ctx.restore();
    }
    ctx.restore();

    // Guide rails painted beneath every moving gate so barriers look realistically motorized
    ctx.save();
    for (const m of lvl.movingObstacles ?? []) {
      const minX = Math.min(m.x, m.x + m.dx);
      const maxX = Math.max(m.x + m.sirka, m.x + m.dx + m.sirka);
      const minY = Math.min(m.y, m.y + m.dy);
      const maxY = Math.max(m.y + m.vyska, m.y + m.dy + m.vyska);
      ctx.fillStyle = 'rgba(15, 20, 28, 0.65)';
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.lineWidth = 1.5;
      if (Math.abs(m.dx) >= Math.abs(m.dy)) {
        const railY = m.y + m.vyska / 2 - 4;
        ctx.fillRect(minX, railY, maxX - minX, 8);
        ctx.strokeRect(minX, railY, maxX - minX, 8);
      } else {
        const railX = m.x + m.sirka / 2 - 4;
        ctx.fillRect(railX, minY, 8, maxY - minY);
        ctx.strokeRect(railX, minY, 8, maxY - minY);
      }
    }
    ctx.restore();

    // Painted parking stall bays & concrete wheel stops under parked cars
    ctx.save();
    for (const pc of lvl.parkedCars ?? []) {
      ctx.save();
      ctx.translate(pc.x, pc.y);
      ctx.rotate(pc.uhel);
      ctx.strokeStyle =
        theme === 'snow'
          ? 'rgba(71, 85, 105, 0.34)'
          : 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-42, -23, 84, 46);
      // Rubber/concrete wheel stop bumper inside stall
      ctx.fillStyle = theme === 'snow' ? '#64748b' : 'rgba(203, 213, 225, 0.28)';
      ctx.fillRect(34, -14, 4.5, 28);
      ctx.restore();
    }
    ctx.restore();

    // Bonus Level 10 golden arena floor ring around center bay
    if (lvl.id === 'lvl-10') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 214, 10, 0.2)';
      ctx.lineWidth = 4;
      ctx.setLineDash([18, 14]);
      ctx.beginPath();
      ctx.arc(ws.w / 2, ws.h / 2, 165, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Soft ground illumination pools cast by street lamps (poles rendered on top layer)
    const lampAlpha =
      theme === 'night_rain' ? 0.22 : theme === 'garage' ? 0.14 : theme === 'sunset' ? 0.16 : 0.045;
    if (lampAlpha > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const lamp of this.getEffectiveStreetLamps()) {
        const ang = lamp.angle ?? Math.PI / 2;
        const headX = lamp.x + Math.cos(ang) * 28;
        const headY = lamp.y + Math.sin(ang) * 28;
        const r = lamp.radius ?? 190;
        const col = lamp.color ?? '#ffe2a8';
        const rgbMatch = col.replace('#', '');
        const lr = parseInt(rgbMatch.slice(0, 2), 16) || 255;
        const lg = parseInt(rgbMatch.slice(2, 4), 16) || 226;
        const lb = parseInt(rgbMatch.slice(4, 6), 16) || 168;
        const g = ctx.createRadialGradient(headX, headY, 6, headX, headY, r);
        g.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${lampAlpha})`);
        g.addColorStop(0.42, `rgba(${lr}, ${lg}, ${lb}, ${lampAlpha * 0.44})`);
        g.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(headX, headY, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Outer perimeter border & curb
    ctx.strokeStyle =
      theme === 'construction'
        ? '#785a32'
        : theme === 'snow'
          ? '#94a3b8'
          : '#383f4d';
    ctx.lineWidth = 20;
    ctx.strokeRect(10, 10, ws.w - 20, ws.h - 20);

    ctx.strokeStyle =
      theme === 'construction'
        ? 'rgba(255, 159, 10, 0.55)'
        : theme === 'snow'
          ? '#64748b'
          : '#535d70';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(20, 20, ws.w - 40, ws.h - 40);
  }

  private drawStartZone(): void {
    const ctx = this.ctx;
    const s = this.activeLevel.start;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.uhel);
    ctx.strokeStyle =
      this.activeLevel.theme === 'snow'
        ? 'rgba(15, 23, 42, 0.25)'
        : 'rgba(242, 242, 247, 0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(-38, -21, 76, 42);
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawParkingBox(): void {
    const ctx = this.ctx;
    const b = this.activeLevel.box;
    const { inside, directionOk } = this.checkBoxAlignment();
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 4);
    const reqDir = this.getRequiredDirection();

    const strokeColor = this.hotovo
      ? '#30d158'
      : inside
        ? directionOk
          ? '#64d2ff'
          : '#ff453a'
        : '#ffd60a';
    const fillColor = this.hotovo
      ? 'rgba(48, 209, 88, 0.24)'
      : inside
        ? directionOk
          ? 'rgba(100, 210, 255, 0.18)'
          : 'rgba(255, 69, 58, 0.2)'
        : `rgba(255, 214, 10, ${0.1 + pulse * 0.06})`;

    // Soft pulsing approach ring when the player car gets close to the bay
    const bcx = b.x + b.sirka / 2;
    const bcy = b.y + b.vyska / 2;
    const distToBox = Math.hypot(this.auto.x - bcx, this.auto.y - bcy);
    if (!this.hotovo && distToBox < 260) {
      const expand = (this.animTime * 22) % 24;
      ctx.save();
      ctx.strokeStyle = inside && directionOk ? '#64d2ff' : '#ffd60a';
      ctx.globalAlpha = Math.max(0, 0.35 * (1 - expand / 24));
      ctx.lineWidth = 2.5;
      ctx.strokeRect(
        b.x - expand,
        b.y - expand,
        b.sirka + expand * 2,
        b.vyska + expand * 2
      );
      ctx.restore();
    }

    ctx.fillStyle = fillColor;
    ctx.fillRect(b.x, b.y, b.sirka, b.vyska);

    // Subtle diagonal bay striping
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.sirka, b.vyska);
    ctx.clip();
    ctx.strokeStyle = this.hotovo
      ? 'rgba(48, 209, 88, 0.14)'
      : 'rgba(255, 214, 10, 0.09)';
    ctx.lineWidth = 6;
    for (let x = b.x - b.vyska; x < b.x + b.sirka + b.vyska; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, b.y + b.vyska);
      ctx.lineTo(x + b.vyska, b.y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(b.x, b.y, b.sirka, b.vyska);

    // Corner brackets
    const corner = 11;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(b.x - 1, b.y + corner);
    ctx.lineTo(b.x - 1, b.y - 1);
    ctx.lineTo(b.x + corner, b.y - 1);
    ctx.moveTo(b.x + b.sirka - corner, b.y - 1);
    ctx.lineTo(b.x + b.sirka + 1, b.y - 1);
    ctx.lineTo(b.x + b.sirka + 1, b.y + corner);
    ctx.moveTo(b.x - 1, b.y + b.vyska - corner);
    ctx.lineTo(b.x - 1, b.y + b.vyska + 1);
    ctx.lineTo(b.x + corner, b.y + b.vyska + 1);
    ctx.moveTo(b.x + b.sirka - corner, b.y + b.vyska + 1);
    ctx.lineTo(b.x + b.sirka + 1, b.y + b.vyska + 1);
    ctx.lineTo(b.x + b.sirka + 1, b.y + b.vyska - corner);
    ctx.stroke();

    // P stencil & optional required parking direction label
    ctx.save();
    ctx.fillStyle = this.hotovo
      ? 'rgba(48, 209, 88, 0.72)'
      : 'rgba(255, 214, 10, 0.65)';
    ctx.font = '700 22px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label =
      reqDir === 'reverse' ? 'P (R)' : reqDir === 'forward' ? 'P (↑)' : 'P';
    ctx.fillText(label, b.x + b.sirka / 2, b.y + b.vyska / 2 + 1);
    ctx.restore();
  }

  private drawObstacles(): void {
    const ctx = this.ctx;
    const theme = this.activeLevel.theme;

    for (const p of this.activeLevel.prekazky) {
      if (p.circle) {
        const cx = p.x + p.sirka / 2;
        const cy = p.y + p.vyska / 2;
        const r = Math.min(p.sirka, p.vyska) / 2;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.beginPath();
        ctx.arc(cx + 6, cy + 8, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme === 'snow' ? '#e2e8f0' : '#3a4250';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme === 'snow' ? '#94a3b8' : '#1e3c2d';
        ctx.beginPath();
        ctx.arc(cx, cy, r - 12, 0, Math.PI * 2);
        ctx.fill();
        // Lush central roundabout landscaping rings & trees
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const bx = cx + Math.cos(ang) * (r * 0.48);
          const by = cy + Math.sin(ang) * (r * 0.48);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
          ctx.beginPath();
          ctx.arc(bx + 3, by + 4, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = theme === 'snow' ? '#64748b' : '#2d6a45';
          ctx.beginPath();
          ctx.arc(bx, by, 21, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = theme === 'snow' ? '#e2e8f0' : '#439662';
          ctx.beginPath();
          ctx.arc(bx - 4, by - 4, 11, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = theme === 'snow' ? '#e2e8f0' : '#3b4a5e';
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }

      // Ground drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(p.x + 5, p.y + 6, p.sirka, p.vyska);

      if (p.kind === 'curb') {
        ctx.fillStyle = theme === 'snow' ? '#e2e8f0' : '#353c48';
        ctx.fillRect(p.x, p.y, p.sirka, p.vyska);
        // Subtle lush planter bed & foliage inside larger curb islands
        if (p.sirka >= 80 && p.vyska >= 70) {
          ctx.fillStyle = theme === 'snow' ? '#94a3b8' : '#213f30';
          ctx.fillRect(p.x + 8, p.y + 8, p.sirka - 16, p.vyska - 16);
          const countX = Math.max(1, Math.floor((p.sirka - 36) / 64));
          const countY = Math.max(1, Math.floor((p.vyska - 36) / 64));
          for (let ix = 0; ix < countX; ix++) {
            for (let iy = 0; iy < countY; iy++) {
              const bx = p.x + 28 + (ix + 0.5) * ((p.sirka - 56) / countX);
              const by = p.y + 28 + (iy + 0.5) * ((p.vyska - 56) / countY);
              ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
              ctx.beginPath();
              ctx.arc(bx + 3, by + 3, 21, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = theme === 'snow' ? '#64748b' : '#2f6a46';
              ctx.beginPath();
              ctx.arc(bx, by, 20, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = theme === 'snow' ? '#e2e8f0' : '#459461';
              ctx.beginPath();
              ctx.arc(bx - 4, by - 4, 11, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        ctx.strokeStyle = theme === 'snow' ? '#64748b' : '#586274';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x, p.y, p.sirka, p.vyska);
      } else if (p.kind === 'pillar') {
        ctx.fillStyle = '#262d38';
        ctx.fillRect(p.x, p.y, p.sirka, p.vyska);
        ctx.strokeStyle = '#ffd60a';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(p.x, p.y, p.sirka, p.vyska);
        ctx.strokeStyle = 'rgba(255, 214, 10, 0.28)';
        ctx.beginPath();
        ctx.moveTo(p.x + 6, p.y + 6);
        ctx.lineTo(p.x + p.sirka - 6, p.y + p.vyska - 6);
        ctx.stroke();
      } else {
        const isContainer =
          this.activeLevel.id === 'lvl-9' && p.sirka >= 240 && p.vyska >= 80;
        const extrudeH = 6;
        // Soft ambient ground shadow for architectural 2.5D depth
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(p.x + 8, p.y + 10, p.sirka, p.vyska);

        // Vertical front extruded face (gives solid 2.5D wall thickness)
        ctx.fillStyle = isContainer
          ? '#162230'
          : p.kind === 'barrier'
            ? '#1d1812'
            : '#0f131a';
        ctx.fillRect(p.x, p.y + extrudeH, p.sirka, p.vyska);

        // Lit top surface
        const topGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.vyska);
        if (isContainer) {
          topGrad.addColorStop(0, '#31455e');
          topGrad.addColorStop(1, '#202e40');
        } else if (p.kind === 'barrier') {
          topGrad.addColorStop(0, '#3b3228');
          topGrad.addColorStop(1, '#26201a');
        } else {
          topGrad.addColorStop(0, '#272f3c');
          topGrad.addColorStop(1, '#181e27');
        }
        ctx.fillStyle = topGrad;
        ctx.fillRect(p.x, p.y, p.sirka, p.vyska);

        ctx.save();
        ctx.beginPath();
        ctx.rect(p.x, p.y, p.sirka, p.vyska);
        ctx.clip();
        if (isContainer) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.lineWidth = 4;
          for (let rx = p.x + 12; rx < p.x + p.sirka; rx += 18) {
            ctx.beginPath();
            ctx.moveTo(rx, p.y);
            ctx.lineTo(rx, p.y + p.vyska);
            ctx.stroke();
          }
        } else if (p.kind === 'barrier') {
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.34)';
          ctx.lineWidth = 9;
          const span = p.sirka + p.vyska;
          for (let d = -p.vyska; d < span; d += 26) {
            ctx.beginPath();
            ctx.moveTo(p.x + d, p.y);
            ctx.lineTo(p.x + d - p.vyska, p.y + p.vyska);
            ctx.stroke();
          }
        } else {
          // Subtle architectural concrete bevel sheen
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
          ctx.lineWidth = 1;
          for (let rx = p.x + 32; rx < p.x + p.sirka; rx += 48) {
            ctx.beginPath();
            ctx.moveTo(rx, p.y);
            ctx.lineTo(rx, p.y + p.vyska);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Crisp hairline bevel border (top light edge + clean outline)
        ctx.strokeStyle = isContainer
          ? 'rgba(147, 197, 253, 0.5)'
          : p.kind === 'barrier'
            ? 'rgba(245, 158, 11, 0.6)'
            : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x + 0.75, p.y + 0.75, p.sirka - 1.5, p.vyska - 1.5);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.beginPath();
        ctx.moveTo(p.x + 1, p.y + 1);
        ctx.lineTo(p.x + p.sirka - 1, p.y + 1);
        ctx.stroke();
      }
    }

    // Moving barrier gates with blinking amber warning beacons
    const beaconOn = Math.sin(this.animTime * 8) > 0;
    for (const m of this.runtimeMoving) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(m.x + 4, m.y + 5, m.cfg.sirka, m.cfg.vyska);
      ctx.fillStyle = '#1f1b13';
      ctx.fillRect(m.x, m.y, m.cfg.sirka, m.cfg.vyska);

      ctx.save();
      ctx.beginPath();
      ctx.rect(m.x, m.y, m.cfg.sirka, m.cfg.vyska);
      ctx.clip();
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 10;
      const span = m.cfg.sirka + m.cfg.vyska;
      for (let d = -m.cfg.vyska; d < span; d += 24) {
        ctx.beginPath();
        ctx.moveTo(m.x + d, m.y);
        ctx.lineTo(m.x + d - m.cfg.vyska, m.y + m.cfg.vyska);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = '#ff9f0a';
      ctx.lineWidth = 2;
      ctx.strokeRect(m.x, m.y, m.cfg.sirka, m.cfg.vyska);

      // Blinking warning beacon caps
      if (beaconOn) {
        ctx.fillStyle = 'rgba(255, 69, 58, 0.9)';
        ctx.beginPath();
        ctx.arc(m.x + m.cfg.sirka / 2, m.y + 6, 4.5, 0, Math.PI * 2);
        ctx.arc(m.x + m.cfg.sirka / 2, m.y + m.cfg.vyska - 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawConesAndCoins(): void {
    const ctx = this.ctx;

    // Spinning shimmering collectible coins
    const bob = Math.sin(this.animTime * 4.5) * 2.5;
    for (let i = 0; i < this.runtimeCoins.length; i++) {
      const coin = this.runtimeCoins[i];
      if (coin.collected) continue;
      const spin = 0.52 + 0.48 * Math.abs(Math.cos(this.animTime * 3.2 + i * 0.45));
      ctx.save();
      ctx.translate(coin.x, coin.y + bob);
      ctx.fillStyle = 'rgba(255, 214, 10, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.scale(spin, 1);
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff9c4';
      ctx.beginPath();
      ctx.arc(-2.5, -3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.font = 'bold 11px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 1);
      ctx.restore();
    }

    // Traffic Cones
    for (const c of this.runtimeCones) {
      ctx.save();
      ctx.translate(c.x, c.y);
      if (c.fallen) ctx.rotate(c.angle ?? 0);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(2, 2, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6b1a';
      ctx.beginPath();
      ctx.arc(0, 0, c.fallen ? 8.5 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6b1a';
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawSkidMarks(): void {
    const ctx = this.ctx;
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.5;
    for (const s of this.skidMarks) {
      ctx.strokeStyle = s.color ?? `rgba(10, 12, 16, ${s.alpha})`;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }

  private drawCars(): void {
    const ctx = this.ctx;
    const theme = this.activeLevel.theme;
    const lightsStrong = theme === 'night_rain' || theme === 'garage';

    // Ghost replay of best time
    if (
      this.screen === 'hra' &&
      this.save.settings.showGhost &&
      this.activeGhostPlayback.length > 0 &&
      !this.hotovo
    ) {
      const idx = Math.min(
        this.activeGhostPlayback.length - 1,
        Math.floor(this.cas * 20)
      );
      const gf = this.activeGhostPlayback[idx];
      if (gf) {
        const spec = getCarSpec(this.save.selectedCarId);
        drawDetailedCar(ctx, {
          x: gf.x,
          y: gf.y,
          w: spec.w,
          h: spec.h,
          angle: gf.uhel,
          body: spec.body,
          color: '#64d2ff',
          ghost: true,
        });
      }
    }

    // Parked obstacle cars
    for (const pc of this.activeLevel.parkedCars ?? []) {
      const dim = getCarDimensions(pc.body);
      drawDetailedCar(ctx, {
        x: pc.x,
        y: pc.y,
        w: dim.w,
        h: dim.h,
        angle: pc.uhel,
        body: pc.body,
        color: pc.color,
      });
    }

    // Live traffic cars (flashing lights on police, ambulance & firetruck)
    for (const tc of this.runtimeTraffic) {
      drawDetailedCar(ctx, {
        x: tc.x,
        y: tc.y,
        w: tc.w,
        h: tc.h,
        angle: tc.uhel,
        body: tc.body,
        color: tc.color,
        headlightsOn: true,
        headlightStrength: lightsStrong ? 0.34 : theme === 'sunset' ? 0.2 : 0.12,
        sirenOn: tc.body === 'ambulance' || tc.body === 'police' || tc.body === 'firetruck',
        timeSec: this.animTime,
      });
    }

    // Remote multiplayer players in the same room & level
    if (this.mpRoom) {
      for (const rp of this.remotePlayers.values()) {
        if (rp.levelIndex !== this.levelIndex) continue;
        const dim = getCarDimensions(rp.body);
        drawDetailedCar(ctx, {
          x: rp.x,
          y: rp.y,
          w: dim.w,
          h: dim.h,
          angle: rp.uhel,
          steerAngle: rp.steerAngle,
          body: rp.body,
          color: rp.color,
          custom: rp.custom,
          braking: rp.braking,
          reversing: rp.reversing,
          headlightsOn: true,
          headlightStrength: lightsStrong ? 0.36 : theme === 'sunset' ? 0.22 : 0.12,
          damage: rp.damage,
          sirenOn: rp.sirenOn,
          timeSec: this.animTime,
        });
        // Floating player nameplate
        ctx.save();
        ctx.font = '600 11px Inter, sans-serif';
        const tw = ctx.measureText(rp.name).width;
        const pw = tw + 12;
        ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
        ctx.strokeStyle = rp.finished ? 'rgba(34, 197, 94, 0.7)' : 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(rp.x - pw / 2, rp.y - dim.h / 2 - 22, pw, 16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rp.name, rp.x, rp.y - dim.h / 2 - 14);
        ctx.restore();
      }
    }

    // Dynamic reverse camera trajectory guidelines when backing up
    if (
      this.screen === 'hra' &&
      this.save.settings.showReverseCamera !== false &&
      (this.auto.couva || this.auto.gear === 'R') &&
      !this.hotovo &&
      !this.failed
    ) {
      this.drawReverseGuidelines();
    }

    // Player Car
    const spec = getCarSpec(this.save.selectedCarId);
    drawDetailedCar(ctx, {
      x: this.auto.x,
      y: this.auto.y,
      w: this.auto.w,
      h: this.auto.h,
      angle: this.auto.uhel,
      steerAngle: this.auto.uhelKol,
      body: spec.body,
      color: this.save.customization.color,
      custom: this.save.customization,
      braking: this.auto.brzdi,
      reversing: this.auto.couva,
      headlightsOn: true,
      headlightStrength: lightsStrong ? 0.46 : theme === 'sunset' ? 0.26 : 0.16,
      damage: this.auto.damage,
      sirenOn: this.sirenActive && this.canUseSiren(),
      timeSec: this.animTime,
    });

    // Parking Sensor Arcs around player bumpers
    if (
      this.screen === 'hra' &&
      this.save.settings.showSensors &&
      !this.hotovo &&
      !this.failed
    ) {
      this.drawSensorArcs();
    }
  }

  private drawReverseGuidelines(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(this.auto.x, this.auto.y);
    ctx.rotate(this.auto.uhel);
    const steerCurve = Math.sin(this.auto.uhelKol) * 48;
    const hw = this.auto.w / 2;
    const hh = this.auto.h / 2 - 2;
    ctx.strokeStyle = 'rgba(255, 214, 10, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-hw, side * hh);
      ctx.quadraticCurveTo(-hw - 36, side * hh + steerCurve * 0.4, -hw - 78, side * hh + steerCurve);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Cross distance ticks behind bumper
    ctx.strokeStyle = 'rgba(255, 69, 58, 0.65)';
    ctx.beginPath();
    ctx.moveTo(-hw - 26, -hh + steerCurve * 0.18);
    ctx.lineTo(-hw - 26, hh + steerCurve * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  private drawHazardsAndCheckpoints(): void {
    const ctx = this.ctx;

    // Glossy rainbow oil slicks
    for (const o of this.activeLevel.oilSlicks ?? []) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.angle ?? 0);
      const grad = ctx.createRadialGradient(-6, -4, 4, 0, 0, Math.max(o.rx, o.ry));
      grad.addColorStop(0, 'rgba(30, 15, 45, 0.92)');
      grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.85)');
      grad.addColorStop(0.82, 'rgba(125, 211, 252, 0.36)');
      grad.addColorStop(1, 'rgba(168, 85, 247, 0.15)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, o.rx, o.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Yellow/black striped speed bumps
    for (const sb of this.activeLevel.speedBumps ?? []) {
      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sb.x, sb.y, sb.sirka, sb.vyska);
      ctx.fillStyle = '#ffd60a';
      const step = 18;
      if (sb.vyska >= sb.sirka) {
        for (let y = sb.y + 4; y < sb.y + sb.vyska - 4; y += step * 2) {
          ctx.fillRect(sb.x + 2, y, sb.sirka - 4, step);
        }
      } else {
        for (let x = sb.x + 4; x < sb.x + sb.sirka - 4; x += step * 2) {
          ctx.fillRect(x, sb.y + 2, step, sb.vyska - 4);
        }
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sb.x, sb.y, sb.sirka, sb.vyska);
      ctx.restore();
    }

    // Traffic lights + optional painted stop line
    for (const tl of this.runtimeTrafficLights) {
      const state = this.getTrafficLightState(tl);
      if (tl.stopX !== undefined && tl.stopY !== undefined && tl.stopW && tl.stopH) {
        ctx.fillStyle = state === 'red' ? 'rgba(255, 69, 58, 0.55)' : 'rgba(255, 255, 255, 0.25)';
        ctx.fillRect(tl.stopX, tl.stopY, tl.stopW, tl.stopH);
      }
      ctx.save();
      ctx.translate(tl.x, tl.y);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-13, -32, 26, 64);
      ctx.strokeRect(-13, -32, 26, 64);
      const lamps: { y: number; col: string; active: boolean }[] = [
        { y: -19, col: '#ff453a', active: state === 'red' },
        { y: 0, col: '#ffd60a', active: state === 'yellow' },
        { y: 19, col: '#30d158', active: state === 'green' },
      ];
      for (const l of lamps) {
        ctx.fillStyle = l.active ? l.col : '#1e293b';
        ctx.beginPath();
        ctx.arc(0, l.y, 7, 0, Math.PI * 2);
        ctx.fill();
        if (l.active) {
          ctx.save();
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.arc(0, l.y, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // Multi-stop checkpoints (A -> B -> C)
    const nextCp = this.runtimeCheckpoints.find((cp) => !cp.reached);
    for (const cp of this.runtimeCheckpoints) {
      const isNext = nextCp?.id === cp.id;
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 5);
      ctx.save();
      ctx.strokeStyle = cp.reached ? '#30d158' : isNext ? '#ffd60a' : 'rgba(255,255,255,0.35)';
      ctx.fillStyle = cp.reached
        ? 'rgba(48, 209, 88, 0.14)'
        : isNext
          ? `rgba(255, 214, 10, ${0.14 + pulse * 0.1})`
          : 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = isNext ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, cp.radius + (isNext ? pulse * 5 : 0), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = cp.reached ? '#30d158' : isNext ? '#ffd60a' : '#94a3b8';
      ctx.font = '700 24px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cp.reached ? '✓' : cp.label, cp.x, cp.y + 1);
      ctx.restore();
    }

    // Realistic animated pedestrians (walking stride + tumble knockdown animation)
    for (const ped of this.runtimePedestrians) {
      const fallen = Boolean(ped.fallen);
      const fp = ped.fallProgress ?? 0;
      const walkCycle = ped.walkCycle ?? 0;
      const isPaused = (ped.pauseTimer ?? 0) > 0 && !fallen;
      const stride = isPaused ? 0 : Math.sin(walkCycle * 1.45);
      const bob = isPaused ? 0 : Math.abs(Math.cos(walkCycle * 1.45)) * 1.4;
      const hair = ped.hairColor ?? '#27201c';
      const pants = ped.pantsColor ?? '#1e293b';
      const skin = ped.skinColor ?? '#f5cfa0';

      ctx.save();
      ctx.translate(ped.x, ped.y);

      if (fallen) {
        // Lying knocked-down animation on asphalt
        ctx.rotate(ped.fallAngle ?? 0);
        const squash = 1 + fp * 0.22;
        const lift = Math.sin(fp * Math.PI) * 5;
        ctx.translate(0, -lift);

        // Sprawled shadow
        ctx.fillStyle = `rgba(0,0,0,${0.32 - fp * 0.08})`;
        ctx.beginPath();
        ctx.ellipse(3, 5, 16 * squash, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Splayed legs
        ctx.strokeStyle = pants;
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-4, -3);
        ctx.lineTo(-14 - fp * 2, -6);
        ctx.moveTo(-4, 3);
        ctx.lineTo(-13 - fp * 2, 7);
        ctx.stroke();

        // Splayed arms
        ctx.strokeStyle = ped.shirtColor;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(4, -5);
        ctx.lineTo(10, -11);
        ctx.moveTo(4, 5);
        ctx.lineTo(12, 10);
        ctx.stroke();

        // Torso
        ctx.fillStyle = ped.shirtColor;
        ctx.beginPath();
        ctx.ellipse(1, 0, 9.5, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Head & hair tilted sideways
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.arc(11.5, 0, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hair;
        ctx.beginPath();
        ctx.arc(10.2, -1.2, 4.2, 0.3, Math.PI * 1.9);
        ctx.fill();
        ctx.restore();
        continue;
      }

      ctx.rotate(ped.angle ?? 0);

      // Soft directional shadow beneath walking pedestrian
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(2, 4.5, 9.5, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated swinging legs & shoes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(stride * 5.2, -3.5, 3.3, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-stride * 5.2, 3.5, 3.3, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pants;
      ctx.beginPath();
      ctx.ellipse(stride * 3.4, -3.2, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-stride * 3.4, 3.2, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Swinging arms (opposite to legs)
      ctx.fillStyle = ped.shirtColor;
      ctx.beginPath();
      ctx.ellipse(-stride * 4.4, -7.8, 3.5, 2.2, -stride * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(stride * 4.4, 7.8, 3.5, 2.2, stride * 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Hands
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(-stride * 6.4, -8.1, 1.8, 0, Math.PI * 2);
      ctx.arc(stride * 6.4, 8.1, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Shoulders / jacket torso with subtle bob & sway
      ctx.fillStyle = ped.shirtColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.8, 8.4 + bob * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Head + nose direction cue + hair cap
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(1.2, 0, 4.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(0.1, 0, 4.9, Math.PI * 0.45, Math.PI * 1.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Subtle floating directional chevron pointing to active checkpoint or parking box
    if (this.screen === 'hra' && !this.hotovo && !this.failed) {
      const targetX = nextCp ? nextCp.x : this.activeLevel.box.x + this.activeLevel.box.sirka / 2;
      const targetY = nextCp ? nextCp.y : this.activeLevel.box.y + this.activeLevel.box.vyska / 2;
      const dist = Math.hypot(targetX - this.auto.x, targetY - this.auto.y);
      if (dist > 140) {
        const ang = Math.atan2(targetY - this.auto.y, targetX - this.auto.x);
        ctx.save();
        ctx.translate(this.auto.x + Math.cos(ang) * 58, this.auto.y + Math.sin(ang) * 58);
        ctx.rotate(ang);
        ctx.fillStyle = nextCp ? '#30d158' : '#ffd60a';
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-6, -5.5);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawSensorArcs(): void {
    const ctx = this.ctx;
    const drawArc = (
      val: number,
      ox: number,
      oy: number,
      baseAngle: number
    ) => {
      if (val < 0.25) return;
      const color =
        val > 0.78 ? '#ff453a' : val > 0.5 ? '#ffd60a' : '#30d158';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.35 + val * 0.65;
      ctx.beginPath();
      ctx.arc(ox, oy, 11 + (1 - val) * 6, baseAngle - 0.55, baseAngle + 0.55);
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    ctx.save();
    ctx.translate(this.auto.x, this.auto.y);
    ctx.rotate(this.auto.uhel);
    const hw = this.auto.w / 2;
    const hh = this.auto.h / 2;
    drawArc(this.sensors.fl, hw, -hh + 6, -0.35);
    drawArc(this.sensors.fr, hw, hh - 6, 0.35);
    drawArc(this.sensors.rl, -hw, -hh + 6, Math.PI + 0.35);
    drawArc(this.sensors.rr, -hw, hh - 6, Math.PI - 0.35);
    ctx.restore();
  }

  private drawParticlesAndWaves(): void {
    const ctx = this.ctx;
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;

    for (const w of this.hornWaves) {
      ctx.strokeStyle = `rgba(255, 214, 10, ${w.alpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawWeatherOverlay(): void {
    const ctx = this.ctx;
    const theme = this.activeLevel.theme;

    if (theme === 'night_rain') {
      // Soft atmospheric vignette
      const vig = ctx.createRadialGradient(
        SVET.w / 2,
        SVET.h / 2,
        240,
        SVET.w / 2,
        SVET.h / 2,
        780
      );
      vig.addColorStop(0, 'rgba(6, 10, 18, 0.05)');
      vig.addColorStop(1, 'rgba(4, 7, 14, 0.5)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, SVET.w, SVET.h);

      // Rain streaks
      ctx.strokeStyle = 'rgba(180, 215, 255, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const d of this.weatherDrops) {
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.drift * 1.4, d.y + d.len);
      }
      ctx.stroke();
    } else if (theme === 'snow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      for (const d of this.weatherDrops) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, 1.5 + (d.len % 2.2), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawStreetLamps(): void {
    const ctx = this.ctx;
    const theme = this.activeLevel.theme;
    const isLit = theme === 'night_rain' || theme === 'garage' || theme === 'sunset';
    const lamps = this.getEffectiveStreetLamps();

    for (const lamp of lamps) {
      const ang = lamp.angle ?? Math.PI / 2;
      const headX = lamp.x + Math.cos(ang) * 28;
      const headY = lamp.y + Math.sin(ang) * 28;
      const col = lamp.color ?? '#ffe2a8';

      ctx.save();
      // Subtle cast pole shadow
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lamp.x + 3, lamp.y + 4);
      ctx.lineTo(headX + 4, headY + 6);
      ctx.stroke();

      // Steel lamp pole base & cantilevered arm
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(lamp.x, lamp.y);
      ctx.lineTo(headX, headY);
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Luminaire fixture head
      ctx.fillStyle = '#1e293b';
      ctx.save();
      ctx.translate(headX, headY);
      ctx.rotate(ang);
      ctx.fillRect(-4, -5.5, 11, 11);
      ctx.fillStyle = isLit ? col : '#cbd5e1';
      ctx.fillRect(-2, -3.5, 7, 7);
      ctx.restore();

      // Atmospheric halo around lit bulb
      if (isLit) {
        const halo = ctx.createRadialGradient(headX, headY, 2, headX, headY, 34);
        halo.addColorStop(0, col);
        halo.addColorStop(0.25, `${col}55`);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.globalAlpha = theme === 'night_rain' ? 0.8 : 0.45;
        ctx.beginPath();
        ctx.arc(headX, headY, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawMiniMap(): void {
    const ws = this.getWorldSize(this.activeLevel);
    if (ws.w <= SVET.w && ws.h <= SVET.h) return;
    if (this.screen !== 'hra') return;

    const ctx = this.ctx;
    const mw = 204;
    const mh = Math.round((ws.h / ws.w) * mw);
    const mx = SVET.w - mw - 20;
    const my = SVET.h - mh - 20;
    const s = mw / ws.w;

    // Fade minimap smoothly to 50% opacity when the player car drives into its screen area
    const carScreenX = this.auto.x - (this.camX - SVET.w / 2);
    const carScreenY = this.auto.y - (this.camY - SVET.h / 2);
    const pad = 46;
    const overlapping =
      carScreenX >= mx - pad &&
      carScreenX <= mx + mw + pad &&
      carScreenY >= my - pad &&
      carScreenY <= my + mh + pad;
    const targetAlpha = overlapping ? 0.5 : 1;
    this.miniMapAlpha += (targetAlpha - this.miniMapAlpha) * 0.14;

    ctx.save();
    ctx.globalAlpha = this.miniMapAlpha;

    // Rounded frosted-obsidian GPS radar card
    const rad = 10;
    ctx.beginPath();
    ctx.moveTo(mx + rad, my);
    ctx.lineTo(mx + mw - rad, my);
    ctx.quadraticCurveTo(mx + mw, my, mx + mw, my + rad);
    ctx.lineTo(mx + mw, my + mh - rad);
    ctx.quadraticCurveTo(mx + mw, my + mh, mx + mw - rad, my + mh);
    ctx.lineTo(mx + rad, my + mh);
    ctx.quadraticCurveTo(mx, my + mh, mx, my + mh - rad);
    ctx.lineTo(mx, my + rad);
    ctx.quadraticCurveTo(mx, my, mx + rad, my);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 13, 18, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.clip();

    // Subtle radar grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let gx = mx + 34; gx < mx + mw; gx += 34) {
      ctx.beginPath();
      ctx.moveTo(gx, my);
      ctx.lineTo(gx, my + mh);
      ctx.stroke();
    }
    for (let gy = my + 34; gy < my + mh; gy += 34) {
      ctx.beginPath();
      ctx.moveTo(mx, gy);
      ctx.lineTo(mx + mw, gy);
      ctx.stroke();
    }

    // Optional roundabout guide ring
    if (this.activeLevel.id === 'lvl-12' || this.activeLevel.id === 'lvl-19') {
      const rcx = this.activeLevel.id === 'lvl-12' ? 830 : 630;
      const rR = this.activeLevel.id === 'lvl-12' ? 290 : 215;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(mx + rcx * s, my + 510 * s, rR * s, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Walls, curbs, and circular roundabouts
    for (const p of this.activeLevel.prekazky) {
      ctx.fillStyle = p.kind === 'curb' ? '#334155' : p.kind === 'barrier' ? '#6b502a' : '#526074';
      if (p.circle) {
        const cx = mx + (p.x + p.sirka / 2) * s;
        const cy = my + (p.y + p.vyska / 2) * s;
        ctx.beginPath();
        ctx.arc(cx, cy, (Math.min(p.sirka, p.vyska) / 2) * s, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(mx + p.x * s, my + p.y * s, Math.max(1.5, p.sirka * s), Math.max(1.5, p.vyska * s));
      }
    }

    // Moving gates
    ctx.fillStyle = '#f59e0b';
    for (const m of this.runtimeMoving) {
      ctx.fillRect(mx + m.x * s, my + m.y * s, Math.max(2, m.cfg.sirka * s), Math.max(2, m.cfg.vyska * s));
    }

    // Traffic lights live color status
    for (const tl of this.runtimeTrafficLights) {
      const state = this.getTrafficLightState(tl);
      ctx.fillStyle = state === 'red' ? '#ef4444' : state === 'yellow' ? '#facc15' : '#22c55e';
      ctx.beginPath();
      ctx.arc(mx + tl.x * s, my + tl.y * s, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pedestrians (dim red when knocked down)
    for (const ped of this.runtimePedestrians) {
      ctx.fillStyle = ped.fallen ? '#ef4444' : '#7dd3fc';
      ctx.beginPath();
      ctx.arc(mx + ped.x * s, my + ped.y * s, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live traffic rendered as directional bars (flashing red/blue for emergency units!)
    for (const tc of this.runtimeTraffic) {
      const isEmergency =
        tc.body === 'police' || tc.body === 'ambulance' || tc.body === 'firetruck';
      ctx.save();
      ctx.translate(mx + tc.x * s, my + tc.y * s);
      ctx.rotate(tc.uhel);
      if (isEmergency) {
        const flash = Math.floor(this.animTime * 10) % 2 === 0;
        ctx.fillStyle = flash ? '#ff3b30' : '#38bdf8';
        ctx.fillRect(-4.6, -2.2, 9.2, 4.4);
      } else {
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-3.8, -1.8, 7.6, 3.6);
      }
      ctx.restore();
    }

    // Remote multiplayer players on minimap
    if (this.mpRoom) {
      for (const rp of this.remotePlayers.values()) {
        if (rp.levelIndex !== this.levelIndex) continue;
        ctx.save();
        ctx.translate(mx + rp.x * s, my + rp.y * s);
        ctx.rotate(rp.uhel);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(5.5, 0);
        ctx.lineTo(-4, -3.5);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(-4, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Checkpoints
    const nextCp = this.runtimeCheckpoints.find((cp) => !cp.reached);
    for (const cp of this.runtimeCheckpoints) {
      const isNext = nextCp?.id === cp.id;
      ctx.strokeStyle = cp.reached ? '#22c55e' : isNext ? '#e5c158' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = isNext ? 1.8 : 1;
      ctx.beginPath();
      ctx.arc(mx + cp.x * s, my + cp.y * s, isNext ? 4.5 + Math.sin(this.animTime * 5) * 1.2 : 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Parking Box (target objective)
    const b = this.activeLevel.box;
    const bx = mx + (b.x + b.sirka / 2) * s;
    const by = my + (b.y + b.vyska / 2) * s;
    const px = mx + this.auto.x * s;
    const py = my + this.auto.y * s;

    // Dashed GPS guidance line to active target
    const targetX = nextCp ? mx + nextCp.x * s : bx;
    const targetY = nextCp ? my + nextCp.y * s : by;
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = nextCp ? 'rgba(34, 197, 94, 0.55)' : 'rgba(229, 193, 88, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(targetX, targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.fillStyle = '#e5c158';
    ctx.fillRect(
      mx + b.x * s,
      my + b.y * s,
      Math.max(5, b.sirka * s),
      Math.max(4, b.vyska * s)
    );

    // Player directional sight cone + crisp nose chevron
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.auto.uhel);
    const cone = ctx.createLinearGradient(0, 0, 22, 0);
    cone.addColorStop(0, 'rgba(34, 197, 94, 0.38)');
    cone.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(22, -9);
    ctx.lineTo(22, 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5.5, -4.8);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5.5, 4.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Subtle GPS corner label
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.font = '600 9px "Inter", sans-serif';
    ctx.fillText('GPS', mx + 8, my + 12);

    ctx.restore();
  }

  private kresli(): void {
    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      const mag = this.shakeStrength * (this.shakeTime / 0.16);
      sx = (Math.random() * 2 - 1) * mag;
      sy = (Math.random() * 2 - 1) * mag;
    }

    // Viewport-normalized 1280x720 space
    ctx.save();
    ctx.translate(this.offsetX + sx, this.offsetY + sy);
    ctx.scale(this.skala, this.skala);
    ctx.beginPath();
    ctx.rect(0, 0, SVET.w, SVET.h);
    ctx.clip();

    // Camera transform inside world (supports Freecam zoom + pan)
    ctx.save();
    ctx.translate(SVET.w / 2, SVET.h / 2);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    this.drawArena();
    this.drawStartZone();
    this.drawSkidMarks();
    this.drawHazardsAndCheckpoints();
    this.drawParkingBox();
    this.drawObstacles();
    this.drawConesAndCoins();
    this.drawCars();
    this.drawStreetLamps();
    this.drawParticlesAndWaves();

    ctx.restore();

    // Crisp Freecam viewfinder overlay
    if (this.screen === 'hra' && this.freecamActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, SVET.w - 28, SVET.h - 28);
      ctx.fillStyle = 'rgba(11, 14, 20, 0.8)';
      ctx.beginPath();
      ctx.roundRect(SVET.w / 2 - 190, 18, 380, 28, 6);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '600 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        this.save.settings.language === 'en'
          ? 'FREECAM · WASD / Drag to pan · Scroll zoom · C to exit'
          : 'FREECAM · WASD / Tažení pohyb · Kolečko zoom · C návrat',
        SVET.w / 2,
        32
      );
      ctx.restore();
    }

    this.drawWeatherOverlay();

    // Subtle high-speed edge wind lines for stronger sense of speed
    if (this.screen === 'hra' && Math.abs(this.auto.v) > 5.0) {
      const intensity = Math.min(1, (Math.abs(this.auto.v) - 5.0) / 3.2);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.14 * intensity})`;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const y = ((this.animTime * 420 + i * 130) % (SVET.h - 40)) + 20;
        const side = i % 2 === 0 ? 18 : SVET.w - 18;
        const len = 30 + intensity * 38;
        ctx.beginPath();
        ctx.moveTo(side, y);
        ctx.lineTo(side + (i % 2 === 0 ? len * 0.15 : -len * 0.15), y + len);
        ctx.stroke();
      }
      ctx.restore();
    }

    this.drawMiniMap();

    if (this.screen === 'menu') {
      ctx.fillStyle = 'rgba(11, 14, 20, 0.62)';
      ctx.fillRect(0, 0, SVET.w, SVET.h);
    }

    ctx.restore();
  }

  private emitSnapshot(force: boolean): void {
    if (!force && !this.onSnapshot) return;
    const { inside, directionOk } = this.checkBoxAlignment();
    const activeLimit =
      this.mode === 'time_attack'
        ? Math.max(15, this.activeLevel.parTime2)
        : this.activeLevel.timeLimit;

    this.onSnapshot({
      screen: this.screen,
      mode: this.mode,
      levelId: this.activeLevel.id,
      levelIndex: this.levelIndex,
      levelName:
        this.save.settings.language === 'en'
          ? this.activeLevel.nameEn
          : this.activeLevel.nazev,
      levelTheme: this.activeLevel.theme,
      isCustomLevel: Boolean(this.activeLevel.isCustom),
      totalLevels: this.getAllLevels().length,
      speedKmh: Math.round(Math.abs(this.auto.v) * 7.2),
      gear: this.auto.gear,
      time: this.cas,
      timeLimit: activeLimit,
      bumps: this.narazy,
      damage: this.auto.damage,
      coinsCollected: this.runtimeCoins.filter((c) => c.collected).length,
      coinsTotal: this.runtimeCoins.length,
      completed: this.hotovo,
      failed: this.failed,
      failReason: this.failReason,
      earnedStars: this.earnedStars,
      earnedCoins: this.earnedCoins,
      newBestTime: this.newBestTime,
      newlyUnlockedAchievements: this.newlyUnlockedAchievements,
      insideBox: inside,
      wrongDirection: inside && !directionOk,
      requiredDir: this.getRequiredDirection(),
      sensors: this.sensors,
      gamepadConnected: this.gamepadConnected,
      musicEnabled: this.save.settings.musicEnabled,
      save: this.save,
      allLevels: this.getAllLevels(),
      editorTool: this.editorTool,
      editorTheme: this.editorTheme,
      editorBoxDir: this.editorBoxDir,
      editorDirty: this.editorDirty,
      devModeActive: this.devModeActive,
      toastText: this.toastText,
      nitroFuel: Math.round(this.nitroFuel),
      sirenActive: this.sirenActive && this.canUseSiren(),
      canUseSiren: this.canUseSiren(),
      checkpointsDone: this.runtimeCheckpoints.filter((cp) => cp.reached).length,
      checkpointsTotal: this.runtimeCheckpoints.length,
      isDailyChallenge: this.isDailyChallenge,
      dailyChallengeLevelIdx: getDailyChallengeIndex(levely.length),
      dailyChallengeDone: this.save.dailyChallengeClaimedDate === getTodayKey(),
      onOilSlick: this.onOilSlick,
      freecamPurchased: this.freecamPurchasedForLevelId === this.activeLevel.id,
      freecamActive: this.freecamActive,
      freecamPrice: FREECAM_PRICE,
      mpConnected: this.mpConnected,
      mpRoomCode: this.mpRoom?.code ?? '',
      mpPlayerCount: this.mpRoom?.players.length ?? 0,
    });
  }
}
