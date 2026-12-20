import { useState } from 'react';
import { Copy, Download, Play, Save, Trash2, X } from 'lucide-react';
import { THEME_LABELS } from '../game/catalog';
import { copyTextSafely } from './ExtraModals';
import type { EditorTool, EnvTheme, ParkDirection } from '../game/types';

interface EditorToolbarProps {
  tool: EditorTool;
  theme: EnvTheme;
  boxDir: ParkDirection;
  en: boolean;
  onTool: (t: EditorTool) => void;
  onTheme: (t: EnvTheme) => void;
  onBoxDir: (d: ParkDirection) => void;
  onSave: (name: string) => void;
  onTest: () => void;
  onClear: () => void;
  onExit: () => void;
  onExportCode: () => string;
  onImportCode: (code: string) => boolean;
  onNotice?: (msg: string) => void;
}

const TOOLS: { id: EditorTool; cs: string; en: string }[] = [
  { id: 'wall', cs: 'Zeď', en: 'Wall' },
  { id: 'parked', cs: 'Auto', en: 'Parked' },
  { id: 'traffic', cs: 'Provoz', en: 'Traffic' },
  { id: 'gate', cs: 'Závora', en: 'Gate' },
  { id: 'cone', cs: 'Kužel', en: 'Cone' },
  { id: 'bump', cs: 'Retardér', en: 'Bump' },
  { id: 'oil', cs: 'Olej', en: 'Oil' },
  { id: 'checkpoint', cs: 'Bod A/B', en: 'Checkpoint' },
  { id: 'coin', cs: 'Mince', en: 'Coin' },
  { id: 'start', cs: 'Start', en: 'Start' },
  { id: 'box', cs: 'Box', en: 'Bay' },
  { id: 'erase', cs: 'Smazat', en: 'Erase' },
];

export function EditorToolbar({
  tool,
  theme,
  boxDir,
  en,
  onTool,
  onTheme,
  onBoxDir,
  onSave,
  onTest,
  onClear,
  onExit,
  onExportCode,
  onImportCode,
  onNotice,
}: EditorToolbarProps) {
  const [name, setName] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [importError, setImportError] = useState(false);

  const handleSave = () => {
    onSave(name);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleShareCode = async () => {
    const code = onExportCode();
    const ok = await copyTextSafely(code);
    onNotice?.(
      ok
        ? en
          ? 'Track code copied to clipboard!'
          : 'Kód tratě zkopírován do schránky!'
        : en
          ? 'Could not copy track code.'
          : 'Nepodařilo se zkopírovat kód tratě.'
    );
  };

  const handleImportSubmit = () => {
    const ok = onImportCode(codeInput.trim());
    if (ok) {
      setCodeInput('');
      setImportError(false);
      setShowImport(false);
      onNotice?.(
        en ? 'Track code loaded into editor!' : 'Trať načtena do editoru!'
      );
    } else {
      setImportError(true);
    }
  };

  return (
    <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#12161d] px-3 py-2">
      <div className="flex flex-wrap items-center gap-1">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onTool(t.id)}
            className={`h-8 cursor-pointer whitespace-nowrap rounded-md border px-2 text-xs font-medium transition-colors ${
              tool === t.id
                ? 'border-[#ffd60a] bg-[#2a3140] text-[#f2f2f7]'
                : 'border-white/10 bg-[#1a1f28] text-zinc-300 hover:bg-[#222834]'
            }`}
            title={
              en
                ? 'Left click to place · Right click to erase'
                : 'Levý klik umístí · Pravý klik smaže'
            }
          >
            {en ? t.en : t.cs}
          </button>
        ))}
        <span className="ml-1 hidden text-[11px] text-zinc-500 xl:inline">
          {en ? 'Right-click erases' : 'Pravý klik = smazat'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <select
          value={theme}
          onChange={(e) => onTheme(e.target.value as EnvTheme)}
          className="h-8 rounded-md border border-white/10 bg-[#1a1f28] px-2 text-xs text-zinc-200 focus:border-[#ffd60a] focus:outline-none"
        >
          {(Object.keys(THEME_LABELS) as EnvTheme[]).map((k) => (
            <option key={k} value={k}>
              {en ? THEME_LABELS[k].en : THEME_LABELS[k].cs}
            </option>
          ))}
        </select>

        <select
          value={boxDir}
          onChange={(e) => onBoxDir(e.target.value as ParkDirection)}
          className="h-8 rounded-md border border-white/10 bg-[#1a1f28] px-2 text-xs text-zinc-200 focus:border-[#ffd60a] focus:outline-none"
        >
          <option value="any">{en ? 'Dir: Any' : 'Směr: Libovolný'}</option>
          <option value="forward">{en ? 'Dir: Forward' : 'Směr: Čumákem'}</option>
          <option value="reverse">{en ? 'Dir: Reverse' : 'Směr: Couváním'}</option>
        </select>

        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={en ? 'Track name...' : 'Název tratě...'}
          className="h-8 w-28 rounded-md border border-white/10 bg-[#0f1318] px-2.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-[#ffd60a] focus:outline-none"
        />

        <button
          type="button"
          onClick={handleShareCode}
          className="flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[#64d2ff]/35 bg-[#14222a] px-2.5 text-xs font-medium text-[#64d2ff] hover:bg-[#1a2d38]"
          title={en ? 'Copy shareable track code' : 'Zkopírovat kód tratě ke sdílení'}
        >
          <Copy className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{en ? 'Share' : 'Sdílet'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowImport((v) => !v);
            setImportError(false);
          }}
          className={`flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium ${
            showImport
              ? 'border-[#ffd60a] bg-[#2a3140] text-[#f2f2f7]'
              : 'border-white/10 bg-[#1a1f28] text-zinc-300 hover:bg-[#222834]'
          }`}
          title={en ? 'Load track code' : 'Načíst kód tratě'}
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{en ? 'Load' : 'Načíst'}</span>
        </button>

        <button
          type="button"
          onClick={handleSave}
          className="flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[#30d158]/40 bg-[#18251e] px-2.5 text-xs font-medium text-[#30d158] hover:bg-[#1f3128]"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{savedNotice ? (en ? 'Saved!' : 'Uloženo!') : en ? 'Save' : 'Uložit'}</span>
        </button>

        <button
          type="button"
          onClick={onTest}
          className="flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md bg-[#30d158] px-3 text-xs font-semibold text-[#0b120d] hover:brightness-110"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>{en ? 'Test Drive' : 'Vyzkoušet'}</span>
        </button>

        <button
          type="button"
          onClick={onClear}
          className="flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-white/10 bg-[#1b2029] px-2 text-xs font-medium text-zinc-300 hover:bg-[#262d3a]"
          title={en ? 'Clear track' : 'Vyčistit trať'}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onExit}
          className="flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-white/10 bg-[#1b2029] px-2.5 text-xs font-medium text-zinc-200 hover:bg-[#262d3a]"
        >
          <X className="h-3.5 w-3.5" />
          <span>{en ? 'Exit' : 'Zpět'}</span>
        </button>
      </div>

      {showImport && (
        <div className="absolute top-full right-3 z-40 mt-1.5 flex w-[min(26rem,calc(100vw-1.5rem))] flex-col gap-2 rounded-lg border border-white/15 bg-[#141820] p-3 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#f2f2f7]">
              {en ? 'Import track code (CP2D:...)' : 'Vložit kód tratě (CP2D:...)'}
            </span>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="cursor-pointer text-zinc-400 hover:text-zinc-100"
              aria-label="Zavřít"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value);
                setImportError(false);
              }}
              placeholder="CP2D:..."
              className="h-8 flex-1 rounded-md border border-white/10 bg-[#0d1016] px-2.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-[#ffd60a] focus:outline-none"
            />
            <button
              type="button"
              disabled={!codeInput.trim()}
              onClick={handleImportSubmit}
              className="h-8 cursor-pointer rounded-md bg-[#30d158] px-3 text-xs font-semibold text-[#0b120d] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {en ? 'Import' : 'Načíst'}
            </button>
          </div>
          {importError && (
            <p className="text-xs text-[#ff6961]">
              {en
                ? 'Invalid code. Paste a full CP2D:... share string.'
                : 'Neplatný kód. Vlož celý text začínající CP2D:.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
