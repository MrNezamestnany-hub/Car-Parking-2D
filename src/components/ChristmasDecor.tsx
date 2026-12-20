import { useMemo } from 'react';

interface Snowflake {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  drift: number;
}

export function ChristmasSnowfall({ count = 28 }: { count?: number }) {
  const flakes = useMemo<Snowflake[]>(() => {
    return Array.from({ length: count }, (_, i) => {
      const seed = (i + 1) * 9301 + 49297;
      const r1 = (seed % 233280) / 233280;
      const r2 = ((seed * 7) % 233280) / 233280;
      const r3 = ((seed * 13) % 233280) / 233280;
      const r4 = ((seed * 19) % 233280) / 233280;
      const r5 = ((seed * 29) % 233280) / 233280;
      return {
        id: i,
        left: r1 * 100,
        size: 2 + r2 * 3.2,
        duration: 9 + r3 * 10,
        delay: -(r4 * 16),
        opacity: 0.16 + r5 * 0.34,
        drift: (r2 - 0.5) * 42,
      };
    });
  }, [count]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      {flakes.map((f) => (
        <span
          key={f.id}
          className="xmas-flake absolute -top-3 rounded-full bg-slate-100"
          style={
            {
              left: `${f.left}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              ['--xmas-drift' as string]: `${f.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/**
 * Restrained architectural warm-white & soft-champagne winter light strip
 * (replaces garish rainbow bulbs while keeping the seasonal Christmas mood).
 */
export function ChristmasLightsBar({ count = 18 }: { count?: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none flex w-full items-center justify-around px-4 py-1"
    >
      {Array.from({ length: count }, (_, i) => {
        const isWarm = i % 3 !== 0;
        const color = isWarm ? '#f5deb3' : '#e0f2fe';
        const delay = (i % 6) * 0.4;
        return (
          <span
            key={i}
            className="xmas-bulb h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor: color,
              boxShadow: `0 0 6px 1px ${color}66`,
              animationDelay: `${delay}s`,
            }}
          />
        );
      })}
    </div>
  );
}
