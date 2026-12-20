import { CARS } from './catalog';
import type { DailyQuest, Keybinds, LevelData, LevelRecord, SaveData } from './types';

const STORAGE_KEY = 'car-parking-2d-save-v2';

export const DEFAULT_KEYBINDS: Keybinds = {
  up: 'w',
  down: 's',
  left: 'a',
  right: 'd',
  handbrake: ' ',
  horn: 'h',
  siren: 'f',
  boost: 'shift',
};

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getDailyChallengeIndex(totalCoreLevels: number): number {
  const key = getTodayKey().replace(/-/g, '');
  const n = Number(key) || 1;
  return totalCoreLevels > 0 ? n % totalCoreLevels : 0;
}

export function createDailyQuests(): DailyQuest[] {
  return [
    {
      id: 'q-clean',
      kind: 'clean_parks',
      titleCs: 'Zaparkuj 2× bez jediného nárazu',
      titleEn: 'Park cleanly 2 times (0 bumps)',
      target: 2,
      progress: 0,
      reward: 120,
      claimed: false,
    },
    {
      id: 'q-coins',
      kind: 'coins',
      titleCs: 'Posbírej 10 mincí na tratích',
      titleEn: 'Collect 10 coins on tracks',
      target: 10,
      progress: 0,
      reward: 90,
      claimed: false,
    },
    {
      id: 'q-drift',
      kind: 'drift_sec',
      titleCs: 'Driftuj celkem 5 sekund',
      titleEn: 'Drift for 5 seconds total',
      target: 5,
      progress: 0,
      reward: 80,
      claimed: false,
    },
    {
      id: 'q-levels',
      kind: 'complete_levels',
      titleCs: 'Dokonči libovolné 3 levely',
      titleEn: 'Complete any 3 levels',
      target: 3,
      progress: 0,
      reward: 150,
      claimed: false,
    },
  ];
}

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    coins: 80,
    selectedCarId: CARS[0].id,
    unlockedCars: [CARS[0].id],
    customization: {
      color: CARS[0].defaultColor,
      decal: 'none',
      spoiler: 'none',
      rim: 'stock',
      neon: '',
      horn: 'classic',
      smokeColor: '',
      finish: 'metallic',
      roof: 'none',
      tint: 'medium',
      bodykit: 'stock',
      headlightColor: '',
    },
    upgrades: {
      engine: 0,
      brakes: 0,
      steering: 0,
      grip: 0,
    },
    records: {},
    ghosts: {},
    achievements: [],
    customLevels: [],
    stats: {
      totalBumps: 0,
      totalDistanceM: 0,
      totalPlayTimeSec: 0,
      totalHonks: 0,
      totalDriftSec: 0,
      totalCoinsEarned: 80,
      levelsCompletedTotal: 0,
    },
    settings: {
      musicVolume: 0.7,
      sfxVolume: 0.85,
      musicEnabled: true,
      transmission: 'auto',
      steeringSensitivity: 1.0,
      showSensors: true,
      showGhost: true,
      showReverseCamera: true,
      language: 'cs',
      keybinds: { ...DEFAULT_KEYBINDS },
    },
    devUnlockedAll: false,
    dailyDate: getTodayKey(),
    dailyQuests: createDailyQuests(),
    dailyChallengeClaimedDate: '',
    playerName: '',
  };
}

export function loadSave(): SaveData {
  const def = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    return {
      ...def,
      ...parsed,
      coins: typeof parsed.coins === 'number' ? parsed.coins : def.coins,
      unlockedCars:
        Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
          ? parsed.unlockedCars
          : def.unlockedCars,
      customization: {
        ...def.customization,
        ...(parsed.customization ?? {}),
      },
      upgrades: {
        ...def.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      records: parsed.records ?? {},
      ghosts: parsed.ghosts ?? {},
      achievements: Array.isArray(parsed.achievements)
        ? parsed.achievements
        : [],
      customLevels: Array.isArray(parsed.customLevels)
        ? parsed.customLevels
        : [],
      stats: {
        ...def.stats,
        ...(parsed.stats ?? {}),
      },
      settings: {
        ...def.settings,
        ...(parsed.settings ?? {}),
        keybinds: {
          ...DEFAULT_KEYBINDS,
          ...(parsed.settings?.keybinds ?? {}),
        },
      },
      dailyDate: parsed.dailyDate === getTodayKey() ? parsed.dailyDate : getTodayKey(),
      dailyQuests:
        parsed.dailyDate === getTodayKey() &&
        Array.isArray(parsed.dailyQuests) &&
        parsed.dailyQuests.length > 0
          ? parsed.dailyQuests
          : createDailyQuests(),
    };
  } catch {
    return def;
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAllAppStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.clear();
  } catch {
    // Ignore
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore
  }
  try {
    if ('caches' in window && window.caches) {
      void window.caches.keys().then((keys) => {
        for (const k of keys) {
          void window.caches.delete(k).catch(() => {});
        }
      });
    }
  } catch {
    // Ignore
  }
}

export function computeStars(
  time: number,
  bumps: number,
  parTime3: number,
  parTime2: number
): number {
  if (bumps === 0 && time <= parTime3) return 3;
  if (bumps <= 2 && time <= parTime2) return 2;
  return 1;
}

export function updateLevelRecord(
  existing: LevelRecord | undefined,
  time: number,
  bumps: number,
  stars: number,
  coinsCollected: number
): { record: LevelRecord; isNewBestTime: boolean } {
  const isNewBestTime =
    !existing || existing.bestTime === null || time < existing.bestTime;
  return {
    isNewBestTime,
    record: {
      completed: true,
      stars: existing ? Math.max(existing.stars, stars) : stars,
      bestTime: isNewBestTime ? time : existing.bestTime,
      fewestBumps:
        !existing || existing.fewestBumps === null
          ? bumps
          : Math.min(existing.fewestBumps, bumps),
      bestCoins: existing
        ? Math.max(existing.bestCoins, coinsCollected)
        : coinsCollected,
    },
  };
}

export function exportSaveJson(save: SaveData): string {
  return JSON.stringify(save, null, 2);
}

export function importSaveJson(raw: string): SaveData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    const def = createDefaultSave();
    const merged: SaveData = {
      ...def,
      ...parsed,
      customization: {
        ...def.customization,
        ...(parsed.customization ?? {}),
      },
      upgrades: {
        ...def.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      stats: {
        ...def.stats,
        ...(parsed.stats ?? {}),
      },
      settings: {
        ...def.settings,
        ...(parsed.settings ?? {}),
      },
      customLevels: Array.isArray(parsed.customLevels)
        ? (parsed.customLevels as LevelData[])
        : [],
    };
    persistSave(merged);
    return merged;
  } catch {
    return null;
  }
}

export function encodeLevelCode(level: LevelData): string {
  try {
    const json = JSON.stringify(level);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return `CP2D:${btoa(bin)}`;
  } catch {
    return '';
  }
}

export function decodeLevelCode(code: string): LevelData | null {
  try {
    const trimmed = code.trim();
    const raw = trimmed.startsWith('CP2D:') ? trimmed.slice(5) : trimmed;
    const bin = atob(raw);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<LevelData>;
    if (
      !parsed ||
      typeof parsed.nazev !== 'string' ||
      !parsed.start ||
      !parsed.box ||
      !Array.isArray(parsed.prekazky)
    ) {
      return null;
    }
    return {
      ...parsed,
      id: `custom-${Date.now()}`,
      nameEn: parsed.nameEn ?? parsed.nazev,
      theme: parsed.theme ?? 'lot',
      parTime3: parsed.parTime3 ?? 16,
      parTime2: parsed.parTime2 ?? 28,
      timeLimit: parsed.timeLimit ?? 75,
      coinReward: parsed.coinReward ?? 90,
      isCustom: true,
    } as LevelData;
  } catch {
    return null;
  }
}
