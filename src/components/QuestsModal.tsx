import { useState } from 'react';
import { Check, ClipboardList, Star, Trophy, X } from 'lucide-react';
import { levely } from '../game/levels';
import type { SaveData } from '../game/types';

interface QuestsModalProps {
  save: SaveData;
  onClose: () => void;
  onClaimQuest: (id: string) => void;
}

export function QuestsModal({ save, onClose, onClaimQuest }: QuestsModalProps) {
  const en = save.settings.language === 'en';
  const [tab, setTab] = useState<'quests' | 'leaderboard'>('quests');
  const dailyQuests = save.dailyQuests ?? [];
  const claimableCount = dailyQuests.filter(
    (q) => !q.claimed && q.progress >= q.target
  ).length;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141820]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-3xl font-bold tracking-wide text-[#f2f2f7]">
              {en ? 'Quests & Records' : 'Úkoly a žebříček'}
            </h2>
            {claimableCount > 0 && (
              <span className="font-mono text-xs tabular-nums text-[#30d158]">
                +{claimableCount} {en ? 'ready' : 'k vyzvednutí'}
              </span>
            )}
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

        <div className="flex items-center gap-1 border-b border-white/10 bg-[#11151b] px-4 py-2">
          <button
            type="button"
            onClick={() => setTab('quests')}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'quests'
                ? 'bg-[#2a3140] text-[#f2f2f7]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>{en ? 'Daily Quests' : 'Denní úkoly'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('leaderboard')}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'leaderboard'
                ? 'bg-[#2a3140] text-[#f2f2f7]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>{en ? 'Local Leaderboard' : 'Žebříček (místní)'}</span>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {tab === 'quests' && (
            <div className="space-y-3">
              {dailyQuests.map((q) => {
                const done = q.progress >= q.target;
                const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
                const progressText =
                  q.kind === 'drift_sec'
                    ? `${Math.min(q.target, q.progress).toFixed(1)}/${q.target}s`
                    : `${Math.min(q.target, Math.floor(q.progress))}/${q.target}`;
                return (
                  <div
                    key={q.id}
                    className={`rounded-lg border p-4 ${
                      q.claimed
                        ? 'border-white/10 bg-[#161a22] opacity-65'
                        : done
                          ? 'border-[#30d158]/50 bg-[#16221c]'
                          : 'border-white/10 bg-[#1a1f28]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#f2f2f7]">
                          {en ? q.titleEn : q.titleCs}
                        </div>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                            <div
                              className={`h-full transition-all ${
                                done ? 'bg-[#30d158]' : 'bg-[#ffd60a]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="shrink-0 font-mono text-xs tabular-nums text-zinc-300">
                            {progressText}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="font-mono text-xs tabular-nums text-[#ffd60a]">
                          +{q.reward} $
                        </span>
                        {q.claimed ? (
                          <span className="flex items-center gap-1 text-xs text-zinc-400">
                            <Check className="h-3.5 w-3.5 text-[#30d158]" />
                            {en ? 'Claimed' : 'Hotovo'}
                          </span>
                        ) : done ? (
                          <button
                            type="button"
                            onClick={() => onClaimQuest(q.id)}
                            className="h-8 cursor-pointer rounded-md bg-[#30d158] px-3 text-xs font-semibold text-[#0b120d] hover:brightness-110"
                          >
                            {en ? 'Claim' : 'Vyzvednout'}
                          </button>
                        ) : (
                          <span className="font-mono text-xs tabular-nums text-zinc-500">
                            {pct}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <p className="pt-1 text-xs text-zinc-500">
                {en
                  ? 'Daily quests automatically refresh each calendar day.'
                  : 'Denní úkoly se automaticky obnovují každý nový den.'}
              </p>
            </div>
          )}

          {tab === 'leaderboard' && (
            <div className="divide-y divide-white/8 overflow-hidden rounded-lg border border-white/10 bg-[#181d25]">
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 bg-[#11151b] px-4 py-2 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                <span>{en ? 'Level' : 'Trať'}</span>
                <span className="w-16 text-center">{en ? 'Stars' : 'Hvězdy'}</span>
                <span className="w-16 text-right">{en ? 'Best' : 'Rekord'}</span>
                <span className="w-14 text-right">{en ? 'Bumps' : 'Nárazy'}</span>
              </div>
              {levely.map((lvl) => {
                const rec = save.records[lvl.id];
                const completed = Boolean(rec?.completed);
                return (
                  <div
                    key={lvl.id}
                    className={`grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 px-4 py-2.5 text-xs ${
                      completed ? 'text-zinc-100' : 'text-zinc-500'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {en ? lvl.nameEn : lvl.nazev}
                    </span>
                    <div className="flex w-16 items-center justify-center gap-0.5">
                      {[1, 2, 3].map((st) => (
                        <Star
                          key={st}
                          className={`h-3.5 w-3.5 ${
                            (rec?.stars ?? 0) >= st
                              ? 'fill-[#ffd60a] text-[#ffd60a]'
                              : 'text-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="w-16 text-right font-mono tabular-nums text-[#64d2ff]">
                      {rec?.bestTime !== null && rec?.bestTime !== undefined
                        ? `${rec.bestTime.toFixed(1)}s`
                        : '—'}
                    </span>
                    <span className="w-14 text-right font-mono tabular-nums text-zinc-300">
                      {rec?.fewestBumps !== null && rec?.fewestBumps !== undefined
                        ? rec.fewestBumps
                        : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
