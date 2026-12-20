import { useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Flag,
  Lock,
  Sparkles,
  Terminal,
  Unlock,
  Wrench,
  X,
} from 'lucide-react';
import { CREATOR_CONFIG, getAllSocialsText } from '../game/config';

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand inside restricted iframes
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

interface CreditsModalProps {
  en: boolean;
  onClose: () => void;
  onCopyToast: (msg: string) => void;
}

export function CreditsModal({ en, onClose, onCopyToast }: CreditsModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyOne = async (id: string, url: string, label: string) => {
    await copyTextSafely(url);
    setCopiedId(id);
    onCopyToast(
      en ? `${label} link copied!` : `Odkaz na ${label} zkopírován!`
    );
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  const handleCopyAll = async () => {
    await copyTextSafely(getAllSocialsText());
    setCopiedId('all');
    onCopyToast(
      en ? 'All social links copied!' : 'Všechny sociální sítě zkopírovány!'
    );
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === 'all' ? null : prev));
    }, 1500);
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-white/12 bg-[#141922] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f2f2f7]">
              {en ? 'Credits' : 'Autoři hry'}
            </h2>
            <p className="font-mono text-xs text-zinc-400">
              CAR PARKING 2D · v{CREATOR_CONFIG.version}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#1c222d] text-zinc-300 hover:bg-[#252d3b] hover:text-white"
            aria-label={en ? 'Close' : 'Zavřít'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-lg border border-white/10 bg-[#0f131a] p-4">
          <div className="text-xs uppercase tracking-wider text-zinc-400">
            {en ? 'Created by' : 'Tvůrce'}
          </div>
          <div className="mt-0.5 font-display text-3xl font-extrabold tracking-wide text-[#ffd60a]">
            {CREATOR_CONFIG.name}
          </div>
          <div className="mt-1 text-xs text-zinc-300">
            {en ? CREATOR_CONFIG.roleEn : CREATOR_CONFIG.roleCs}
          </div>
        </div>

        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-300">
              {en ? 'Creator Socials' : 'Sociální sítě tvůrce'}
            </span>
            <button
              type="button"
              onClick={handleCopyAll}
              className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#ffd60a] hover:bg-white/5"
            >
              {copiedId === 'all' ? (
                <Check className="h-3 w-3 text-[#30d158]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{en ? 'Copy all' : 'Kopírovat vše'}</span>
            </button>
          </div>

          {CREATOR_CONFIG.socials.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleCopyOne(s.id, s.url, s.label)}
              className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#191f2a] px-3 py-2 text-left transition-colors hover:border-white/25 hover:bg-[#202735]"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-100">
                  {s.label}
                </div>
                <div className="truncate font-mono text-[11px] text-zinc-400">
                  {s.url}
                </div>
              </div>
              {copiedId === s.id ? (
                <Check className="h-4 w-4 shrink-0 text-[#30d158]" />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              )}
            </button>
          ))}
        </div>

        <p className="mt-4 text-center text-[11px] text-zinc-500">
          {en
            ? 'Thank you for playing!'
            : 'Díky za hraní! Odkazy lze snadno upravit v nastavení projektu.'}
        </p>
      </div>
    </div>
  );
}

interface DevModalProps {
  en: boolean;
  inGame: boolean;
  levelsUnlocked: boolean;
  onClose: () => void;
  onUnlockAllLevels: () => void;
  onUnlockAllCars: () => void;
  onAddCoins: () => void;
  onMaxUpgrades: () => void;
  onCompleteLevel: () => void;
  onResetCheats: () => void;
}

export function DevModal({
  en,
  inGame,
  levelsUnlocked,
  onClose,
  onUnlockAllLevels,
  onUnlockAllCars,
  onAddCoins,
  onMaxUpgrades,
  onCompleteLevel,
  onResetCheats,
}: DevModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-xl border border-[#ffd60a]/35 bg-[#15181e] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-5 w-5 text-[#ffd60a]" />
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#ffd60a]">
              DEV CHEAT PANEL
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#1e232c] text-zinc-300 hover:bg-[#272e3a] hover:text-white"
            aria-label={en ? 'Close' : 'Zavřít'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-2">
          <button
            type="button"
            onClick={onUnlockAllLevels}
            className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#1c222d] px-3.5 py-2.5 text-sm font-medium text-zinc-100 hover:border-[#ffd60a]/50 hover:bg-[#232a37]"
          >
            <span className="flex items-center gap-2">
              <Unlock className="h-4 w-4 text-[#30d158]" />
              {en ? 'Unlock all levels' : 'Odemknout všechny levely'}
            </span>
            {levelsUnlocked && (
              <Check className="h-4 w-4 text-[#30d158]" />
            )}
          </button>

          <button
            type="button"
            onClick={onUnlockAllCars}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#1c222d] px-3.5 py-2.5 text-sm font-medium text-zinc-100 hover:border-[#ffd60a]/50 hover:bg-[#232a37]"
          >
            <Sparkles className="h-4 w-4 text-[#64d2ff]" />
            {en ? 'Unlock all cars' : 'Odemknout všechna auta'}
          </button>

          <button
            type="button"
            onClick={onAddCoins}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#1c222d] px-3.5 py-2.5 text-sm font-medium text-zinc-100 hover:border-[#ffd60a]/50 hover:bg-[#232a37]"
          >
            <Coins className="h-4 w-4 text-[#ffd60a]" />
            +1000 $
          </button>

          <button
            type="button"
            onClick={onMaxUpgrades}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#1c222d] px-3.5 py-2.5 text-sm font-medium text-zinc-100 hover:border-[#ffd60a]/50 hover:bg-[#232a37]"
          >
            <Wrench className="h-4 w-4 text-[#ff9f0a]" />
            {en ? 'Max all upgrades' : 'Všechna vylepšení na MAX'}
          </button>

          {inGame && (
            <button
              type="button"
              onClick={() => {
                onCompleteLevel();
                onClose();
              }}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#30d158]/40 bg-[#18291e] px-3.5 py-2.5 text-sm font-semibold text-[#30d158] hover:bg-[#1e3526]"
            >
              <Flag className="h-4 w-4" />
              {en ? 'Instant win current level' : 'Okamžitě dokončit level'}
            </button>
          )}

          <div className="mt-1 border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={() => {
                onResetCheats();
                onClose();
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#ff453a]/30 bg-[#241618] px-3.5 py-2 text-xs font-medium text-[#ff453a] hover:bg-[#311c1f]"
            >
              <Lock className="h-3.5 w-3.5" />
              {en
                ? 'Disable DEV mode & restore locks'
                : 'Vypnout DEV mode a zamknout levely'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
