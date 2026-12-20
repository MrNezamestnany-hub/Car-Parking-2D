import { useEffect, useState } from 'react';
import { ArrowRight, Snowflake, Volume2, VolumeX } from 'lucide-react';
import { ChristmasLightsBar, ChristmasSnowfall } from './ChristmasDecor';

interface WelcomeScreenProps {
  en: boolean;
  christmas: boolean;
  soundMuted: boolean;
  onAutoJingleAttempt: () => boolean;
  onToggleMute: () => void;
  onEnter: () => void;
}

export function WelcomeScreen({
  en,
  christmas,
  soundMuted,
  onAutoJingleAttempt,
  onToggleMute,
  onEnter,
}: WelcomeScreenProps) {
  const [exiting, setExiting] = useState(false);

  const handleStart = () => {
    if (exiting) return;
    setExiting(true);
    onEnter();
  };

  // Play the welcome jingle automatically once (retries once on first gesture if browser blocks autoplay)
  useEffect(() => {
    if (soundMuted) return;
    const played = onAutoJingleAttempt();
    if (played) return;

    const unlockAndPlay = () => {
      if (onAutoJingleAttempt()) {
        window.removeEventListener('pointerdown', unlockAndPlay);
        window.removeEventListener('keydown', unlockAndPlay);
      }
    };
    window.addEventListener('pointerdown', unlockAndPlay, { passive: true });
    window.addEventListener('keydown', unlockAndPlay, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
    };
  }, [onAutoJingleAttempt, soundMuted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#090b0f]/94 backdrop-blur-lg transition-all duration-400 ${
        exiting ? 'pointer-events-none scale-[1.02] opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle architectural vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.045),transparent_58%)]"
      />

      {christmas && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 border-b border-white/[0.06] bg-black/20">
            <ChristmasLightsBar count={24} />
          </div>
          <ChristmasSnowfall count={28} />
        </>
      )}

      {/* Quiet Sound Mute Toggle in Top Right */}
      <button
        type="button"
        data-sfx="skip"
        onClick={onToggleMute}
        className="absolute top-4 right-4 z-40 flex h-9 cursor-pointer items-center gap-2 rounded-md border border-white/[0.1] bg-[#13171e]/90 px-3 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:text-white"
        aria-label={soundMuted ? (en ? 'Unmute audio' : 'Zapnout zvuk') : en ? 'Mute audio' : 'Vypnout zvuk'}
      >
        {soundMuted ? (
          <>
            <VolumeX className="h-3.5 w-3.5 text-zinc-400" />
            <span>{en ? 'Sound Off' : 'Zvuk vypnut'}</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5 text-zinc-200" />
            <span>{en ? 'Mute' : 'Vypnout zvuk'}</span>
          </>
        )}
      </button>

      {/* Center Minimal Title Lockup */}
      <div className="relative z-30 flex w-full max-w-lg flex-col items-center px-6 text-center">
        {christmas && (
          <div className="welcome-rise mb-4 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.26em] text-[#e8d5b5]">
            <Snowflake className="h-3 w-3 opacity-80" />
            <span>{en ? 'Winter Season' : 'Vánoční edice'}</span>
          </div>
        )}

        <h1 className="welcome-rise font-display text-6xl font-bold tracking-[0.06em] text-[#f4f5f7] sm:text-7xl">
          CAR PARKING{' '}
          <span className={christmas ? 'text-[#c94141]' : 'text-[#22c55e]'}>
            2D
          </span>
        </h1>

        <p
          className="welcome-rise mt-2.5 text-sm tracking-wide text-zinc-400"
          style={{ animationDelay: '100ms' }}
        >
          {en
            ? 'Precision Driving & Parking Simulator'
            : 'Simulátor přesného řízení a parkování'}
        </p>

        {/* Minimal Animated Telemetry Track Line */}
        <div
          className="welcome-rise relative mt-9 h-14 w-full max-w-sm overflow-hidden rounded-md border border-white/[0.08] bg-[#101318]"
          style={{ animationDelay: '160ms' }}
        >
          <div className="welcome-pulse absolute top-2.5 right-4 bottom-2.5 w-16 rounded-sm border border-dashed border-white/35 bg-white/[0.03]" />
          <div className="welcome-road absolute inset-x-0 top-1/2 flex h-[2px] -translate-y-1/2 gap-7">
            {Array.from({ length: 16 }, (_, i) => (
              <span key={i} className="h-[2px] w-7 shrink-0 bg-white/15" />
            ))}
          </div>
          <div className="welcome-car absolute top-1/2 left-0 -translate-y-1/2">
            <div className="absolute top-1/2 left-11 h-7 w-14 -translate-y-1/2 bg-gradient-to-r from-white/18 to-transparent [clip-path:polygon(0_32%,100%_0,100%_100%,0_68%)]" />
            <div
              className={`relative h-6 w-12 rounded-[4px] border border-white/25 ${
                christmas ? 'bg-[#a93232]' : 'bg-[#e4e7ec]'
              }`}
            >
              <div className="absolute top-1 right-2 bottom-1 w-3.5 rounded-[2px] bg-[#0f141c]" />
              <span className="absolute top-1 right-0 h-1 w-0.5 bg-white" />
              <span className="absolute right-0 bottom-1 h-1 w-0.5 bg-white" />
              <span className="absolute top-1 left-0 h-1 w-0.5 bg-[#ef4444]" />
              <span className="absolute bottom-1 left-0 h-1 w-0.5 bg-[#ef4444]" />
            </div>
          </div>
        </div>

        {/* Single Restrained Primary Action */}
        <div
          className="welcome-rise mt-8 flex flex-col items-center gap-3"
          style={{ animationDelay: '220ms' }}
        >
          <button
            type="button"
            data-sfx="skip"
            onClick={handleStart}
            className={`group flex h-12 cursor-pointer items-center gap-3 rounded-md px-8 text-sm font-semibold tracking-wider uppercase transition-colors ${
              christmas
                ? 'bg-[#b93232] text-white hover:bg-[#cc3939]'
                : 'bg-[#f4f5f7] text-[#0a0d12] hover:bg-white'
            }`}
          >
            <span>{en ? 'Continue to Menu' : 'Vstoupit do hry'}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </button>

          <span className="text-[11px] text-zinc-500">
            {en ? 'Press Enter to continue' : 'Pokračovat klávesou Enter'}
          </span>
        </div>
      </div>
    </div>
  );
}
