import { useEffect, useState } from 'react';
import { Award, Check, Download, RotateCcw, Upload, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/catalog';
import { DEFAULT_KEYBINDS } from '../game/storage';
import type { GameSettings, Keybinds, SaveData } from '../game/types';

export function AchievementsModal({
  save,
  onClose,
}: {
  save: SaveData;
  onClose: () => void;
}) {
  const en = save.settings.language === 'en';
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141820]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-3xl font-bold tracking-wide text-[#f2f2f7]">
              {en ? 'Achievements' : 'Úspěchy'}
            </h2>
            <span className="font-mono text-sm tabular-nums text-zinc-400">
              {save.achievements.length}/{ACHIEVEMENTS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#1b2029] text-zinc-300 hover:bg-[#262d3a]"
            aria-label="Zavřít"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-5 sm:grid-cols-2">
          {ACHIEVEMENTS.map((a) => {
            const done = save.achievements.includes(a.id);
            return (
              <div
                key={a.id}
                className={`flex items-start justify-between gap-3 rounded-lg border p-3.5 ${
                  done
                    ? 'border-[#30d158]/40 bg-[#17211c]'
                    : 'border-white/10 bg-[#1a1f28] opacity-75'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {done ? (
                      <Check className="h-4 w-4 shrink-0 text-[#30d158]" />
                    ) : (
                      <Award className="h-4 w-4 shrink-0 text-zinc-500" />
                    )}
                    <span className="truncate text-sm font-semibold text-[#f2f2f7]">
                      {en ? a.titleEn : a.titleCs}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {en ? a.descEn : a.descCs}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs tabular-nums text-[#ffd60a]">
                  +{a.reward} $
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function StatsModal({
  save,
  onClose,
  onExport,
  onImport,
  onReset,
}: {
  save: SaveData;
  onClose: () => void;
  onExport: () => string;
  onImport: (raw: string) => boolean;
  onReset: () => void;
}) {
  const en = save.settings.language === 'en';
  const [importText, setImportText] = useState('');
  const [message, setMessage] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleDownload = () => {
    const json = onExport();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'car-parking-2d-save.json';
    link.click();
    URL.revokeObjectURL(url);
    setMessage(en ? 'Backup exported.' : 'Záloha uložena do souboru.');
  };

  const handleImport = () => {
    const ok = onImport(importText);
    setMessage(
      ok
        ? en
          ? 'Save imported.'
          : 'Postup úspěšně obnoven.'
        : en
          ? 'Invalid JSON save.'
          : 'Neplatný JSON formát zálohy.'
    );
    if (ok) setImportText('');
  };

  const totalStars = Object.values(save.records).reduce(
    (sum, r) => sum + (r.stars ?? 0),
    0
  );

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141820]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-3xl font-bold tracking-wide text-[#f2f2f7]">
            {en ? 'Profile & Backup' : 'Statistiky a záloha'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#1b2029] text-zinc-300 hover:bg-[#262d3a]"
            aria-label="Zavřít"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: en ? 'Total Stars' : 'Hvězdy celkem',
                val: String(totalStars),
              },
              {
                label: en ? 'Distance' : 'Najeto',
                val: `${(save.stats.totalDistanceM / 1000).toFixed(2)} km`,
              },
              {
                label: en ? 'Total Bumps' : 'Nárazy celkem',
                val: String(save.stats.totalBumps),
              },
              {
                label: en ? 'Time Played' : 'Čas ve hře',
                val: `${Math.round(save.stats.totalPlayTimeSec)}s`,
              },
              {
                label: en ? 'Parked Runs' : 'Zaparkováno',
                val: String(save.stats.levelsCompletedTotal),
              },
              {
                label: en ? 'Drift Time' : 'Drift celkem',
                val: `${save.stats.totalDriftSec.toFixed(1)}s`,
              },
              {
                label: en ? 'Honks' : 'Zatroubení',
                val: String(save.stats.totalHonks),
              },
              {
                label: en ? 'Coins Earned' : 'Vyděláno mincí',
                val: `${save.stats.totalCoinsEarned} $`,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-white/10 bg-[#1a1f28] p-3"
              >
                <div className="text-xs text-zinc-400">{item.label}</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#f2f2f7]">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-white/10 pt-4">
            <div className="mb-2 text-sm font-semibold text-[#f2f2f7]">
              {en ? 'Export / Import Save' : 'Export / Import postupu'}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-[#1b2029] px-3.5 text-xs font-medium text-zinc-200 hover:bg-[#262d3a]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{en ? 'Export JSON' : 'Stáhnout zálohu (.json)'}</span>
              </button>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[#ff453a]/40 bg-[#2a1719] px-3.5 text-xs font-medium text-[#ff6961] hover:bg-[#381d20]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>
                    {en ? 'Full Reset (Clear Data)' : 'Kompletní reset (vymazat vše)'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                    setConfirmReset(false);
                    setMessage(
                      en
                        ? 'All progress and memory wiped.'
                        : 'Veškerý postup a paměť vymazány.'
                    );
                  }}
                  className="flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-[#ff453a] px-3.5 text-xs font-semibold text-white"
                >
                  <span>
                    {en ? 'Confirm Complete Wipe' : 'Potvrdit úplné smazání'}
                  </span>
                </button>
              )}
            </div>

            <div className="mt-3 flex gap-2">
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={2}
                placeholder={
                  en
                    ? 'Paste JSON backup here to restore...'
                    : 'Sem vložte JSON zálohu pro obnovení...'
                }
                className="flex-1 rounded-md border border-white/10 bg-[#10141a] px-3 py-2 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-[#ffd60a] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleImport}
                disabled={!importText.trim()}
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-[#1b2029] px-3.5 text-xs font-medium text-zinc-200 hover:bg-[#262d3a] disabled:opacity-40"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{en ? 'Restore' : 'Obnovit'}</span>
              </button>
            </div>
            {message && (
              <p className="mt-2 text-xs text-[#ffd60a]">{message}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  save,
  gamepadConnected,
  onClose,
  onUpdate,
  onFactoryReset,
}: {
  save: SaveData;
  gamepadConnected: boolean;
  onClose: () => void;
  onUpdate: (partial: Partial<GameSettings>) => void;
  onFactoryReset?: () => void;
}) {
  const s = save.settings;
  const en = s.language === 'en';
  const keybinds: Keybinds = { ...DEFAULT_KEYBINDS, ...(s.keybinds ?? {}) };
  const [bindingKey, setBindingKey] = useState<keyof Keybinds | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => {
    if (!bindingKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setBindingKey(null);
        return;
      }
      const nextKey = e.key === ' ' ? ' ' : e.key.toLowerCase();
      onUpdate({ keybinds: { ...keybinds, [bindingKey]: nextKey } });
      setBindingKey(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [bindingKey, keybinds, onUpdate]);

  const formatKeyLabel = (k: string): string => {
    if (k === ' ') return en ? 'Space' : 'Mezerník';
    if (k === 'shift') return 'Shift';
    if (k === 'control') return 'Ctrl';
    if (k === 'alt') return 'Alt';
    return k.toUpperCase();
  };

  const BIND_ROWS: { id: keyof Keybinds; cs: string; en: string }[] = [
    { id: 'up', cs: 'Plyn', en: 'Throttle' },
    { id: 'down', cs: 'Brzda / Couvání', en: 'Brake / Reverse' },
    { id: 'left', cs: 'Doleva', en: 'Steer Left' },
    { id: 'right', cs: 'Doprava', en: 'Steer Right' },
    { id: 'handbrake', cs: 'Ruční brzda', en: 'Handbrake' },
    { id: 'boost', cs: 'Nitro boost', en: 'Nitro Boost' },
    { id: 'horn', cs: 'Klakson', en: 'Horn' },
    { id: 'siren', cs: 'Siréna', en: 'Siren' },
  ];

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141820]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-3xl font-bold tracking-wide text-[#f2f2f7]">
            {en ? 'Settings' : 'Nastavení'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#1b2029] text-zinc-300 hover:bg-[#262d3a]"
            aria-label="Zavřít"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 text-sm">
          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-300">
              <span>{en ? 'Music Volume' : 'Hlasitost hudby'}</span>
              <span className="font-mono tabular-nums">
                {Math.round(s.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.musicVolume}
              onChange={(e) =>
                onUpdate({ musicVolume: Number(e.target.value) })
              }
              className="w-full accent-[#30d158]"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-300">
              <span>{en ? 'SFX & Engine Volume' : 'Hlasitost efektů a motoru'}</span>
              <span className="font-mono tabular-nums">
                {Math.round(s.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.sfxVolume}
              onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) })}
              className="w-full accent-[#30d158]"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-300">
              <span>{en ? 'Steering Sensitivity' : 'Citlivost řízení'}</span>
              <span className="font-mono tabular-nums">
                {s.steeringSensitivity.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.4}
              step={0.1}
              value={s.steeringSensitivity}
              onChange={(e) =>
                onUpdate({ steeringSensitivity: Number(e.target.value) })
              }
              className="w-full accent-[#ffd60a]"
            />
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-3">
            <span className="text-zinc-200">
              {en ? 'Transmission' : 'Převodovka'}
            </span>
            <div className="flex gap-1 rounded-md bg-[#10141a] p-1">
              {(['auto', 'manual'] as const).map((tr) => (
                <button
                  key={tr}
                  type="button"
                  onClick={() => onUpdate({ transmission: tr })}
                  className={`cursor-pointer rounded px-3 py-1 text-xs font-medium ${
                    s.transmission === tr
                      ? 'bg-[#2a3140] text-[#f2f2f7]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tr === 'auto'
                    ? en
                      ? 'Auto'
                      : 'Automat'
                    : en
                      ? 'Manual (Q/E)'
                      : 'Manuál (Q/E)'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-zinc-200">
              {en ? 'Language' : 'Jazyk'}
            </span>
            <div className="flex gap-1 rounded-md bg-[#10141a] p-1">
              {(['cs', 'en'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onUpdate({ language: lang })}
                  className={`cursor-pointer rounded px-3 py-1 text-xs font-medium ${
                    s.language === lang
                      ? 'bg-[#2a3140] text-[#f2f2f7]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {lang === 'cs' ? 'Čeština' : 'English'}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-zinc-200">
              {en ? 'Parking Sensors' : 'Parkovací senzory'}
            </span>
            <input
              type="checkbox"
              checked={s.showSensors}
              onChange={(e) => onUpdate({ showSensors: e.target.checked })}
              className="h-4 w-4 accent-[#30d158]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-zinc-200">
              {en ? 'Best-Time Ghost' : 'Ghost (stín rekordu)'}
            </span>
            <input
              type="checkbox"
              checked={s.showGhost}
              onChange={(e) => onUpdate({ showGhost: e.target.checked })}
              className="h-4 w-4 accent-[#30d158]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-zinc-200">
              {en
                ? 'Reverse Camera & Guidelines'
                : 'Parkovací kamera při couvání'}
            </span>
            <input
              type="checkbox"
              checked={s.showReverseCamera ?? true}
              onChange={(e) =>
                onUpdate({ showReverseCamera: e.target.checked })
              }
              className="h-4 w-4 accent-[#30d158]"
            />
          </label>

          <div className="border-t border-white/10 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                {en ? 'Custom Keybinds' : 'Vlastní klávesy'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setBindingKey(null);
                  onUpdate({ keybinds: { ...DEFAULT_KEYBINDS } });
                }}
                className="cursor-pointer text-[11px] text-[#64d2ff] hover:underline"
              >
                {en ? 'Reset defaults' : 'Obnovit výchozí'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {BIND_ROWS.map((row) => {
                const listening = bindingKey === row.id;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => setBindingKey(listening ? null : row.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                      listening
                        ? 'border-[#ffd60a] bg-[#2c2614] text-[#ffd60a]'
                        : 'border-white/10 bg-[#1a1f28] text-zinc-300 hover:bg-[#222834]'
                    }`}
                  >
                    <span className="truncate">{en ? row.en : row.cs}</span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[#f2f2f7]">
                      {listening
                        ? en
                          ? 'Press...'
                          : 'Stiskni...'
                        : formatKeyLabel(keybinds[row.id])}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-zinc-500">
              {en
                ? 'Arrow keys always remain active as an alternative.'
                : 'Šipky fungují vždy jako alternativa. Esc zruší čekání.'}
            </p>
          </div>

          <div className="border-t border-white/10 pt-3 text-xs text-zinc-400">
            {en ? 'Gamepad' : 'Ovladač (Gamepad)'}:{' '}
            <span
              className={
                gamepadConnected ? 'text-[#30d158]' : 'text-zinc-400'
              }
            >
              {gamepadConnected
                ? en
                  ? 'Connected'
                  : 'Připojen'
                : en
                  ? 'Not detected (press a button)'
                  : 'Nepřipojen (stiskni tlačítko)'}
            </span>
          </div>

          {onFactoryReset && (
            <div className="border-t border-[#ff453a]/25 pt-3">
              <div className="mb-2 text-xs font-semibold text-[#ff6961]">
                {en ? 'Complete Restart & Wipe' : 'Kompletní restart a vymazání paměti'}
              </div>
              <p className="mb-2.5 text-[11px] leading-relaxed text-zinc-400">
                {en
                  ? 'Clears all saved progress, coins, cars, records, custom tracks, settings, and offline cache.'
                  : 'Vymaže veškerý postup, mince, auta, rekordy, vlastní tratě, nastavení i uloženou mezipaměť.'}
              </p>
              {!confirmWipe ? (
                <button
                  type="button"
                  onClick={() => setConfirmWipe(true)}
                  className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-[#ff453a]/45 bg-[#2a1719] px-3 text-xs font-semibold text-[#ff6961] transition-colors hover:bg-[#381d20]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>
                    {en
                      ? 'Complete Reset (Wipe All Data)'
                      : 'Kompletní restart (vymazat vše)'}
                  </span>
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    data-sfx="skip"
                    onClick={() => {
                      onFactoryReset();
                      setConfirmWipe(false);
                      onClose();
                    }}
                    className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#ff453a] px-3 text-xs font-semibold text-white hover:brightness-110"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{en ? 'Yes, Wipe Everything' : 'Ano, vše vymazat'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmWipe(false)}
                    className="h-9 cursor-pointer rounded-md border border-white/15 bg-[#1b2029] px-3.5 text-xs font-medium text-zinc-300 hover:bg-[#252d3a]"
                  >
                    {en ? 'Cancel' : 'Zrušit'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
