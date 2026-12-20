import type { CarBodyType, CarCustomization } from './types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface OrientedBox {
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
}

export function getOBBCorners(b: OrientedBox): Vec2[] {
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  return [
    { x: b.x + cos * hw - sin * hh, y: b.y + sin * hw + cos * hh },
    { x: b.x - cos * hw - sin * hh, y: b.y - sin * hw + cos * hh },
    { x: b.x - cos * hw + sin * hh, y: b.y - sin * hw - cos * hh },
    { x: b.x + cos * hw + sin * hh, y: b.y + sin * hw - cos * hh },
  ];
}

function projectCorners(corners: Vec2[], axis: Vec2): { min: number; max: number } {
  let min = corners[0].x * axis.x + corners[0].y * axis.y;
  let max = min;
  for (let i = 1; i < corners.length; i++) {
    const p = corners[i].x * axis.x + corners[i].y * axis.y;
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return { min, max };
}

/**
 * Separating Axis Theorem overlap check returning minimum translation vector (pushing A out of B) or null.
 */
export function checkOBBCollision(a: OrientedBox, b: OrientedBox): Vec2 | null {
  const cornersA = getOBBCorners(a);
  const cornersB = getOBBCorners(b);

  const axes: Vec2[] = [
    { x: Math.cos(a.angle), y: Math.sin(a.angle) },
    { x: -Math.sin(a.angle), y: Math.cos(a.angle) },
    { x: Math.cos(b.angle), y: Math.sin(b.angle) },
    { x: -Math.sin(b.angle), y: Math.cos(b.angle) },
  ];

  let minOverlap = Infinity;
  let bestAxis: Vec2 = { x: 0, y: 0 };

  for (const axis of axes) {
    const projA = projectCorners(cornersA, axis);
    const projB = projectCorners(cornersB, axis);
    const overlap = Math.min(projA.max, projB.max) - Math.max(projA.min, projB.min);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }

  // Orient axis to point from B toward A so MTV pushes A out of B
  const dirX = a.x - b.x;
  const dirY = a.y - b.y;
  if (dirX * bestAxis.x + dirY * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }

  return { x: bestAxis.x * minOverlap, y: bestAxis.y * minOverlap };
}

export function pointToOBBDistance(px: number, py: number, b: OrientedBox): number {
  const cos = Math.cos(-b.angle);
  const sin = Math.sin(-b.angle);
  const dx = px - b.x;
  const dy = py - b.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const cx = Math.max(-b.w / 2, Math.min(b.w / 2, lx));
  const cy = Math.max(-b.h / 2, Math.min(b.h / 2, ly));
  return Math.hypot(lx - cx, ly - cy);
}

export function getCarDimensions(body: CarBodyType): { w: number; h: number } {
  switch (body) {
    case 'compact':
      return { w: 56, h: 28 };
    case 'coupe':
    case 'police':
      return { w: 64, h: 31 };
    case 'suv':
      return { w: 68, h: 34 };
    case 'van':
      return { w: 76, h: 35 };
    case 'ambulance':
      return { w: 76, h: 36 };
    case 'firetruck':
      return { w: 88, h: 38 };
  }
}

export function isGhostOrCustomColorValid(c: CarCustomization): CarCustomization {
  return c;
}
