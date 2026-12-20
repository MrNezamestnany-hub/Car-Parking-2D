import { useEffect, useRef, useState } from 'react';
import { Check, Lock, Siren, Volume2, X } from 'lucide-react';
import { drawDetailedCar } from '../game/carRenderer';
import {
  BODYKIT_OPTIONS,
  CARS,
  DECAL_OPTIONS,
  getCarSpec,
  getUpgradeCost,
  HEADLIGHT_OPTIONS,
  HORN_OPTIONS,
  NEON_OPTIONS,
  PAINT_COLORS,
  PAINT_FINISH_OPTIONS,
  RIM_OPTIONS,
  ROOF_OPTIONS,
  SMOKE_COLORS,
  SPOILER_OPTIONS,
  TINT_OPTIONS,
  UPGRADE_DEFS,
} from '../game/catalog';
import type { CarCustomization, SaveData, UpgradeLevels } from '../game/types';

interface GarageModalProps {
  save: SaveData;
  onClose: () => void;
  onSelectOrBuyCar: (carId: string) => void;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onCustomize: (partial: Partial<CarCustomization>) => void;
  onHonk: () => void;
}

type GarageTab = 'cars' | 'paint' | 'body' | 'upgrades';

export function GarageModal({
  save,
  onClose,
  onSelectOrBuyCar,
  onBuyUpgrade,
  onCustomize,
  onHonk,
}: GarageModalProps) {
  const [tab, setTab] = useState<GarageTab>('cars');
  const [sirenPreview, setSirenPreview] = useState(true);
  const [brakePreview, setBrakePreview] = useState(false);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const en = save.settings.language === 'en';
  const activeSpec = getCarSpec(save.selectedCarId);
  const hasSiren =
    activeSpec.body === 'police' || activeSpec.body === 'ambulance';

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    const draw = () => {
      t += 0.02;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Sleek matte studio showroom background
      const bg = ctx.createRadialGradient(w / 2, h / 2, 24, w / 2, h / 2, Math.max(w, h) * 0.6);
      bg.addColorStop(0, '#1e2430');
      bg.addColorStop(1, '#0e1116');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 74, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(2.1, 2.1);
      drawDetailedCar(ctx, {
        x: 0,
        y: 0,
        w: activeSpec.w,
        h: activeSpec.h,
        angle: Math.sin(t * 0.55) * 0.14,
        steerAngle: Math.sin(t * 1.3) * 0.34,
        body: activeSpec.body,
        color: save.customization.color,
        custom: save.customization,
        braking: brakePreview,
        headlightsOn: true,
        headlightStrength: 0.3,
        sirenOn: hasSiren && sirenPreview,
        timeSec: t,
      });
      ctx.restore();

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [activeSpec, save.customization, hasSiren, sirenPreview, brakePreview]);

  const optBtn = (active: boolean) =>
    `cursor-pointer rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
      active
        ? 'border-white/30 bg-[#252c3a] text-white'
        : 'border-white/[0.08] bg-[#14181f] text-zinc-300 hover:border-white/20 hover:bg-[#1b2029]'
    }`;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/[0.09] bg-[#0e1116]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-3xl font-bold tracking-wide text-[#f4f5f7]">
              {en ? 'Garage' : 'Garáž'}
            </h2>
            <span className="font-mono text-sm tabular-nums text-[#e5c158]">
              {save.coins} $
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/[0.09] bg-[#161a22] text-zinc-300 hover:bg-[#1f2530]"
            aria-label="Zavřít"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Car Preview Canvas */}
        <div className="relative h-44 shrink-0 border-b border-white/[0.08] sm:h-48">
          <canvas ref={previewRef} className="block h-full w-full" />
          <div className="absolute bottom-3 left-4 text-xs text-zinc-300">
            <span className="font-semibold text-[#f4f5f7]">
              {en ? activeSpec.nameEn : activeSpec.name}
            </span>
            <span aria-hidden="true" className="mx-2 text-zinc-600">
              ·
            </span>
            <span className="font-mono tabular-nums text-zinc-400">
              {Math.round(activeSpec.maxSpeed * 7.2)} km/h
            </span>
          </div>
          <div className="absolute right-4 bottom-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBrakePreview((v) => !v)}
              className={`flex h-8 cursor-pointer items-center whitespace-nowrap rounded-md border px-2.5 text-xs font-medium ${
                brakePreview
                  ? 'border-[#ef4444]/50 bg-[#2a1517]/90 text-[#fca5a5]'
                  : 'border-white/[0.1] bg-[#161a22]/90 text-zinc-300 hover:bg-[#1f2530]'
              }`}
            >
              {en ? 'Brake Light' : 'Brzdy'}
            </button>
            {hasSiren && (
              <button
                type="button"
                onClick={() => setSirenPreview((v) => !v)}
                className={`flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium ${
                  sirenPreview
                    ? 'border-[#ef4444]/50 bg-[#2a1517]/90 text-[#fca5a5]'
                    : 'border-white/[0.1] bg-[#161a22]/90 text-zinc-300 hover:bg-[#1f2530]'
                }`}
              >
                <Siren className="h-3.5 w-3.5" />
                <span>{en ? 'Siren' : 'Siréna'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onHonk}
              className="flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.1] bg-[#161a22]/90 px-3 text-xs font-medium text-zinc-200 hover:bg-[#1f2530]"
            >
              <Volume2 className="h-3.5 w-3.5 text-zinc-400" />
              <span>{en ? 'Horn' : 'Klakson'}</span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-white/[0.08] bg-[#0b0e13] px-4 py-2">
          {(
            [
              { id: 'cars', cs: 'Auta', en: 'Cars' },
              { id: 'paint', cs: 'Lak a světla', en: 'Paint & Lights' },
              { id: 'body', cs: 'Karoserie a kola', en: 'Body & Wheels' },
              { id: 'upgrades', cs: 'Výkon', en: 'Upgrades' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                tab === t.id
                  ? 'bg-[#1e242f] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {en ? t.en : t.cs}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {tab === 'cars' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {CARS.map((car) => {
                const unlocked = save.unlockedCars.includes(car.id);
                const selected = save.selectedCarId === car.id;
                const canBuy = save.coins >= car.price;
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => onSelectOrBuyCar(car.id)}
                    className={`relative flex cursor-pointer flex-col gap-2 overflow-hidden rounded-md border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-white/30 bg-[#1c222c]'
                        : unlocked
                          ? 'border-white/[0.08] bg-[#14181f] hover:border-white/20'
                          : canBuy
                            ? 'border-[#22c55e]/35 bg-[#121a16] hover:border-[#22c55e]/60'
                            : 'border-white/[0.05] bg-[#11141a] opacity-65'
                    }`}
                  >
                    {selected && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-[3px] bg-[#22c55e]"
                      />
                    )}
                    <div className="flex w-full items-center justify-between">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[#f4f5f7]">
                          {en ? car.nameEn : car.name}
                        </span>
                        {(car.body === 'police' || car.body === 'ambulance') && (
                          <span className="shrink-0 text-[11px] font-medium text-[#7dd3fc]">
                            {en ? 'Siren (F)' : 'Siréna (F)'}
                          </span>
                        )}
                        {car.id === 'drift' && (
                          <span className="shrink-0 text-[11px] font-medium text-[#f472b6]">
                            Drift
                          </span>
                        )}
                      </div>
                      {selected ? (
                        <Check className="h-4 w-4 shrink-0 text-[#22c55e]" />
                      ) : unlocked ? (
                        <span className="shrink-0 text-xs text-zinc-400">
                          {en ? 'Owned' : 'Vlastníš'}
                        </span>
                      ) : (
                        <span className="flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums text-[#e5c158]">
                          <Lock className="h-3 w-3" />
                          {car.price} $
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums text-zinc-400">
                      <div>{Math.round(car.maxSpeed * 7.2)} km/h</div>
                      <div>
                        {en ? 'Steer' : 'Rejd'}: {Math.round(car.maxSteer * 100)}
                      </div>
                      <div>
                        Grip: {Math.round((1 - (car.grip - 0.7)) * 100)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'paint' && (
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Paint Color' : 'Barva laku'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {PAINT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onCustomize({ color: c.id })}
                      className={`h-8 w-8 cursor-pointer rounded-md border-2 transition-transform hover:scale-105 ${
                        save.customization.color === c.id
                          ? 'border-white'
                          : 'border-white/15'
                      }`}
                      style={{ backgroundColor: c.id }}
                      title={en ? c.nameEn : c.name}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 text-xs font-medium text-zinc-400">
                    {en ? 'Paint Finish' : 'Povrch laku'}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PAINT_FINISH_OPTIONS.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => onCustomize({ finish: o.id })}
                        className={optBtn((save.customization.finish ?? 'metallic') === o.id)}
                      >
                        {en ? o.en : o.cs}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-medium text-zinc-400">
                    {en ? 'Window Tint' : 'Tónování skel'}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {TINT_OPTIONS.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => onCustomize({ tint: o.id })}
                        className={optBtn((save.customization.tint ?? 'medium') === o.id)}
                      >
                        {en ? o.en : o.cs}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Headlight Beams' : 'Světlomety'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {HEADLIGHT_OPTIONS.map((o) => (
                    <button
                      key={o.id || 'halogen'}
                      type="button"
                      onClick={() => onCustomize({ headlightColor: o.id })}
                      className={`flex items-center gap-2 ${optBtn(
                        (save.customization.headlightColor ?? '') === o.id
                      )}`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: o.swatch }}
                      />
                      <span>{en ? o.en : o.cs}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Underglow Neon' : 'Podsvícení podvozku'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {NEON_OPTIONS.map((o) => (
                    <button
                      key={o.id || 'off'}
                      type="button"
                      onClick={() => onCustomize({ neon: o.id })}
                      className={`flex items-center gap-2 ${optBtn(save.customization.neon === o.id)}`}
                    >
                      {o.id && (
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: o.id }}
                        />
                      )}
                      <span>{en ? o.en : o.cs}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Drift Tire Smoke' : 'Barva kouře z pneumatik'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {SMOKE_COLORS.map((o) => (
                    <button
                      key={o.id || 'classic'}
                      type="button"
                      onClick={() => onCustomize({ smokeColor: o.id })}
                      className={`flex items-center gap-2 ${optBtn(
                        (save.customization.smokeColor ?? '') === o.id
                      )}`}
                    >
                      {o.id && (
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: o.id }}
                        />
                      )}
                      <span>{en ? o.en : o.cs}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'body' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Body Kit & Exhaust' : 'Body kit a výfuk'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {BODYKIT_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onCustomize({ bodykit: o.id })}
                      className={optBtn((save.customization.bodykit ?? 'stock') === o.id)}
                    >
                      {en ? o.en : o.cs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Spoiler' : 'Spoiler'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {SPOILER_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onCustomize({ spoiler: o.id })}
                      className={optBtn(save.customization.spoiler === o.id)}
                    >
                      {en ? o.en : o.cs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Roof Accessory' : 'Střešní doplněk'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ROOF_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onCustomize({ roof: o.id })}
                      className={optBtn((save.customization.roof ?? 'none') === o.id)}
                    >
                      {en ? o.en : o.cs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Decal' : 'Polep'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {DECAL_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onCustomize({ decal: o.id })}
                      className={optBtn(save.customization.decal === o.id)}
                    >
                      {en ? o.en : o.cs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Wheel Rims' : 'Kola / ráfky'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {RIM_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onCustomize({ rim: o.id })}
                      className={optBtn(save.customization.rim === o.id)}
                    >
                      {en ? o.en : o.cs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  {en ? 'Horn Style' : 'Styl klaksonu'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {HORN_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        onCustomize({ horn: o.id });
                        setTimeout(onHonk, 30);
                      }}
                      className={optBtn(save.customization.horn === o.id)}
                    >
                      {en ? o.en : o.cs}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {UPGRADE_DEFS.map((u) => {
                const lvl = save.upgrades[u.key];
                const maxed = lvl >= 3;
                const cost = maxed ? 0 : getUpgradeCost(u.baseCost, lvl);
                const canAfford = save.coins >= cost;
                return (
                  <div
                    key={u.key}
                    className="flex flex-col justify-between gap-3 rounded-md border border-white/[0.08] bg-[#14181f] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#f4f5f7]">
                        {en ? u.en : u.cs}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-zinc-400">
                        {lvl}/3
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className={`h-2 rounded-[2px] ${
                            i < lvl ? 'bg-[#22c55e]' : 'bg-white/10'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => onBuyUpgrade(u.key)}
                      className={`h-9 w-full rounded-md text-xs font-semibold transition-colors ${
                        maxed
                          ? 'bg-white/5 text-zinc-400'
                          : canAfford
                            ? 'cursor-pointer bg-[#f4f5f7] text-[#0a0d12] hover:bg-white'
                            : 'cursor-not-allowed bg-white/5 text-zinc-500'
                      }`}
                    >
                      {maxed
                        ? en
                          ? 'Maxed Out'
                          : 'Maximum'
                        : `${en ? 'Upgrade' : 'Vylepšit'} · ${cost} $`}
                    </button>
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
