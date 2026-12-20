import type { CarBodyType, CarCustomization } from './types';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 255, g: 244, b: 214 };
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return {
    r: Number.isFinite(r) ? r : 255,
    g: Number.isFinite(g) ? g : 244,
    b: Number.isFinite(b) ? b : 214,
  };
}

function shadeColor(hex: string, factor: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n: number) => Math.min(255, Math.max(0, Math.round(n * factor)));
  return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
}

export interface DrawCarOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  steerAngle?: number;
  body: CarBodyType;
  color: string;
  custom?: Partial<CarCustomization>;
  braking?: boolean;
  reversing?: boolean;
  headlightsOn?: boolean;
  headlightStrength?: number;
  damage?: number;
  alpha?: number;
  ghost?: boolean;
  sirenOn?: boolean;
  timeSec?: number;
}

export function drawDetailedCar(
  ctx: CanvasRenderingContext2D,
  opts: DrawCarOptions
): void {
  const {
    x,
    y,
    w,
    h,
    angle,
    steerAngle = 0,
    body,
    color,
    custom,
    braking = false,
    reversing = false,
    headlightsOn = false,
    headlightStrength = 0.14,
    damage = 0,
    alpha = 1,
    ghost = false,
    sirenOn = false,
    timeSec = 0,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  if (ghost) {
    ctx.strokeStyle = '#64d2ff';
    ctx.fillStyle = 'rgba(100, 210, 255, 0.22)';
    ctx.lineWidth = 2;
    roundRect(ctx, -w / 2, -h / 2, w, h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(100, 210, 255, 0.4)';
    roundRect(ctx, -w * 0.22, -h / 2 + 4, w * 0.44, h - 8, 3);
    ctx.fill();
    ctx.restore();
    return;
  }

  const finish = custom?.finish ?? 'metallic';
  const bodykit = custom?.bodykit ?? 'stock';
  const roofStyle = custom?.roof ?? 'none';
  const tint = custom?.tint ?? 'medium';
  const hlHex = custom?.headlightColor || '#fff2cc';
  const hlRgb = hexToRgb(hlHex);
  const flicker = damage >= 4 && Math.floor(timeSec * 14) % 5 === 0;

  // Optional neon underglow
  if (custom?.neon) {
    ctx.save();
    ctx.shadowColor = custom.neon;
    ctx.shadowBlur = 22;
    ctx.fillStyle = custom.neon;
    ctx.globalAlpha = 0.36 * alpha;
    roundRect(ctx, -w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 9);
    ctx.fill();
    ctx.restore();
  }

  // Single clean unified headlight illumination beam (no confusing overlapping double cones)
  if (headlightsOn && !flicker && headlightStrength > 0.01) {
    const beamLen = 125 + headlightStrength * 235;
    const halfSpreadEnd = h * 0.85 + headlightStrength * 74;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(w / 2, 0, w / 2 + beamLen, 0);
    grad.addColorStop(
      0,
      `rgba(${hlRgb.r}, ${hlRgb.g}, ${hlRgb.b}, ${Math.min(0.42, headlightStrength * 0.95)})`
    );
    grad.addColorStop(
      0.38,
      `rgba(${hlRgb.r}, ${hlRgb.g}, ${hlRgb.b}, ${headlightStrength * 0.44})`
    );
    grad.addColorStop(
      0.78,
      `rgba(${hlRgb.r}, ${hlRgb.g}, ${hlRgb.b}, ${headlightStrength * 0.14})`
    );
    grad.addColorStop(1, `rgba(${hlRgb.r}, ${hlRgb.g}, ${hlRgb.b}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 1, -h / 2 + 4);
    ctx.lineTo(w / 2 + beamLen, -halfSpreadEnd);
    ctx.quadraticCurveTo(w / 2 + beamLen + 18, 0, w / 2 + beamLen, halfSpreadEnd);
    ctx.lineTo(w / 2 - 1, h / 2 - 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Single soft white reverse light wash behind vehicle
  if (reversing) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createLinearGradient(-w / 2, 0, -w / 2 - 48, 0);
    rg.addColorStop(0, 'rgba(241, 245, 249, 0.36)');
    rg.addColorStop(1, 'rgba(241, 245, 249, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2 + 5);
    ctx.lineTo(-w / 2 - 48, -h / 2 - 12);
    ctx.lineTo(-w / 2 - 48, h / 2 + 12);
    ctx.lineTo(-w / 2, h / 2 - 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Braking light spill onto asphalt behind car
  if (braking && !reversing) {
    ctx.save();
    const bg = ctx.createRadialGradient(-w / 2 - 4, 0, 2, -w / 2 - 14, 0, 32);
    bg.addColorStop(0, 'rgba(255, 32, 32, 0.48)');
    bg.addColorStop(0.5, 'rgba(255, 24, 24, 0.16)');
    bg.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(-w / 2 - 10, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft dual-layer 2.5D ambient occlusion ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  roundRect(ctx, -w / 2 + 4, -h / 2 + 6, w + 4, h + 4, body === 'van' ? 7 : 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  roundRect(ctx, -w / 2 + 2.5, -h / 2 + 3.5, w, h, body === 'van' ? 6 : 8);
  ctx.fill();

  // Optional sport / widebody front splitter & side skirts & exhaust tips
  if (bodykit === 'sport' || bodykit === 'wide') {
    const skirtExt = bodykit === 'wide' ? 2.4 : 1.1;
    // Carbon front splitter lip
    ctx.fillStyle = '#0d1117';
    roundRect(ctx, w / 2 - 4, -h / 2 - skirtExt * 0.4, 7.5, h + skirtExt * 0.8, 3);
    ctx.fill();
    // Side skirts
    ctx.fillRect(-w * 0.26, -h / 2 - skirtExt, w * 0.52, skirtExt + 1);
    ctx.fillRect(-w * 0.26, h / 2 - 1, w * 0.52, skirtExt + 1);
    // Rear diffuser & exhaust tips
    ctx.fillStyle = '#11161f';
    roundRect(ctx, -w / 2 - 2.5, -h / 2 + 5, 4, h - 10, 1.5);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    if (bodykit === 'wide') {
      ctx.fillRect(-w / 2 - 4.5, -h / 2 + 6.5, 3, 2.2);
      ctx.fillRect(-w / 2 - 4.5, -h / 2 + 9.8, 3, 2.2);
      ctx.fillRect(-w / 2 - 4.5, h / 2 - 8.7, 3, 2.2);
      ctx.fillRect(-w / 2 - 4.5, h / 2 - 12, 3, 2.2);
    } else {
      ctx.fillRect(-w / 2 - 4, -h / 2 + 7.5, 3, 2.5);
      ctx.fillRect(-w / 2 - 4, h / 2 - 10, 3, 2.5);
    }
  }

  // Tires & rim style
  const axleX = w * 0.29;
  const wheelY = h / 2 + (bodykit === 'wide' ? 1.2 : 0);
  const rimColor =
    custom?.rim === 'gold'
      ? '#f59e0b'
      : custom?.rim === 'bronze'
        ? '#b47449'
        : custom?.rim === 'chrome'
          ? '#f8fafc'
          : custom?.rim === 'sport'
            ? '#e2e8f0'
            : custom?.rim === 'dark'
              ? '#334155'
              : '#64748b';

  const wheels = [
    { kx: axleX, ky: -wheelY, front: true },
    { kx: axleX, ky: wheelY, front: true },
    { kx: -axleX, ky: -wheelY, front: false },
    { kx: -axleX, ky: wheelY, front: false },
  ];
  for (const wh of wheels) {
    ctx.save();
    ctx.translate(wh.kx, wh.ky);
    if (wh.front) ctx.rotate(steerAngle);
    ctx.fillStyle = '#090b0f';
    roundRect(ctx, -6.5, -3.6, 13, 7.2, 2);
    ctx.fill();
    ctx.fillStyle = rimColor;
    ctx.fillRect(-3.6, -1.2, 7.2, 2.4);
    ctx.restore();
  }

  // Side mirrors
  ctx.fillStyle = shadeColor(color, 0.85);
  ctx.fillRect(w * 0.08, -h / 2 - 3, 5, 3);
  ctx.fillRect(w * 0.08, h / 2, 5, 3);

  // Sculpted body shell with selectable paint finish
  const radius = body === 'van' || body === 'firetruck' ? 5 : body === 'suv' ? 6.5 : 8.5;
  const bodyGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  if (finish === 'matte') {
    bodyGrad.addColorStop(0, shadeColor(color, 1.08));
    bodyGrad.addColorStop(0.5, shadeColor(color, 0.96));
    bodyGrad.addColorStop(1, shadeColor(color, 0.82));
  } else if (finish === 'pearl') {
    bodyGrad.addColorStop(0, shadeColor(color, 1.32));
    bodyGrad.addColorStop(0.28, '#f8fafc');
    bodyGrad.addColorStop(0.5, color);
    bodyGrad.addColorStop(0.84, shadeColor(color, 0.85));
    bodyGrad.addColorStop(1, shadeColor(color, 0.72));
  } else if (finish === 'gloss') {
    bodyGrad.addColorStop(0, shadeColor(color, 1.34));
    bodyGrad.addColorStop(0.2, shadeColor(color, 1.15));
    bodyGrad.addColorStop(0.45, color);
    bodyGrad.addColorStop(0.75, shadeColor(color, 0.74));
    bodyGrad.addColorStop(1, shadeColor(color, 0.56));
  } else {
    // metallic default
    bodyGrad.addColorStop(0, shadeColor(color, 1.24));
    bodyGrad.addColorStop(0.22, shadeColor(color, 1.08));
    bodyGrad.addColorStop(0.52, color);
    bodyGrad.addColorStop(0.82, shadeColor(color, 0.8));
    bodyGrad.addColorStop(1, shadeColor(color, 0.62));
  }
  ctx.fillStyle = bodyGrad;
  roundRect(ctx, -w / 2, -h / 2, w, h, radius);
  ctx.fill();

  // Widebody flared fender arches
  if (bodykit === 'wide') {
    ctx.fillStyle = shadeColor(color, 0.82);
    for (const ax of [-axleX, axleX]) {
      ctx.fillRect(ax - 8, -h / 2 - 1.8, 16, 3);
      ctx.fillRect(ax - 8, h / 2 - 1.2, 16, 3);
    }
  }

  // Hood & fender contour creases for 2.5D volume
  ctx.strokeStyle = finish === 'matte' ? 'rgba(255,255,255,0.08)' : 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(w * 0.2, -h / 2 + 5);
  ctx.lineTo(w * 0.43, -h / 2 + 6.5);
  ctx.moveTo(w * 0.2, h / 2 - 5);
  ctx.lineTo(w * 0.43, h / 2 - 6.5);
  ctx.stroke();

  // Optional decal clipped to body shell
  if (custom?.decal && custom.decal !== 'none') {
    ctx.save();
    roundRect(ctx, -w / 2, -h / 2, w, h, radius);
    ctx.clip();
    if (custom.decal === 'stripes') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.fillRect(-w / 2, -5.5, w, 4);
      ctx.fillRect(-w / 2, 1.5, w, 4);
    } else if (custom.decal === 'checker') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      for (let i = -w / 2; i < w / 2; i += 8) {
        const even = Math.floor((i + w / 2) / 8) % 2 === 0;
        ctx.fillRect(i, even ? -h / 2 + 2 : -h / 2 + 6, 4, 4);
        ctx.fillRect(i, even ? h / 2 - 6 : h / 2 - 10, 4, 4);
      }
    } else if (custom.decal === 'racing') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(w * 0.25, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('7', w * 0.25, 0.5);
    }
    ctx.restore();
  }

  // Body subtle specular outline
  ctx.strokeStyle = finish === 'matte' ? 'rgba(255,255,255,0.09)' : 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  roundRect(ctx, -w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1, Math.max(2, radius - 0.5));
  ctx.stroke();

  // Window cabin glass with selectable tint level
  const glassX = body === 'van' || body === 'firetruck' ? w * 0.14 : -w * 0.3;
  const glassW =
    body === 'van' || body === 'firetruck'
      ? w * 0.28
      : body === 'suv'
        ? w * 0.6
        : w * 0.5;
  const glassGrad = ctx.createLinearGradient(glassX, -h / 2 + 4, glassX + glassW, h / 2 - 4);
  if (tint === 'limo') {
    glassGrad.addColorStop(0, '#04060a');
    glassGrad.addColorStop(0.5, '#0b0f17');
    glassGrad.addColorStop(1, '#020408');
  } else if (tint === 'light') {
    glassGrad.addColorStop(0, '#1e324a');
    glassGrad.addColorStop(0.5, '#3b5878');
    glassGrad.addColorStop(1, '#1a2a3f');
  } else {
    glassGrad.addColorStop(0, '#0f1722');
    glassGrad.addColorStop(0.45, '#1d2b3a');
    glassGrad.addColorStop(1, '#0b1017');
  }
  ctx.fillStyle = glassGrad;
  roundRect(ctx, glassX, -h / 2 + 4, glassW, h - 8, 4.5);
  ctx.fill();

  // Roof panel & optional roof accessory
  const roofX = body === 'suv' ? -w * 0.26 : -w * 0.18;
  const roofW = body === 'suv' ? w * 0.42 : w * 0.26;
  if (body === 'van' || body === 'ambulance') {
    ctx.fillStyle = body === 'ambulance' ? '#f8fafc' : shadeColor(color, 1.06);
    roundRect(ctx, -w / 2 + 4, -h / 2 + 3.5, w * 0.6, h - 7, 3);
    ctx.fill();
    if (body === 'ambulance') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-w / 2 + 4, -h / 2 + 3.5, w * 0.6, 3.2);
      ctx.fillRect(-w / 2 + 4, h / 2 - 6.7, w * 0.6, 3.2);
      ctx.fillRect(-w * 0.16 - 2.5, -6, 5, 12);
      ctx.fillRect(-w * 0.16 - 6, -2.5, 12, 5);
    } else {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w * 0.12, -h / 2 + 5);
      ctx.lineTo(-w * 0.12, h / 2 - 5);
      ctx.stroke();
    }
  } else if (body === 'firetruck') {
    // Equipment rear box + white reflective safety stripes
    ctx.fillStyle = '#b91c1c';
    roundRect(ctx, -w / 2 + 2.5, -h / 2 + 2.5, w * 0.64, h - 5, 3);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-w / 2 + 2.5, -h / 2 + 2.5, w * 0.64, 3);
    ctx.fillRect(-w / 2 + 2.5, h / 2 - 5.5, w * 0.64, 3);
    // Silver roller shutters / equipment bays
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-w / 2 + 8, -h / 2 + 7, 14, h - 14);
    ctx.fillRect(-w / 2 + 26, -h / 2 + 7, 14, h - 14);
    // Extendable aluminum rooftop ladder
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-w / 2 + 4, -5.5, w * 0.66, 2);
    ctx.fillRect(-w / 2 + 4, 3.5, w * 0.66, 2);
    ctx.fillStyle = '#94a3b8';
    for (let lx = -w / 2 + 8; lx < w * 0.16; lx += 6.5) {
      ctx.fillRect(lx, -4.5, 1.8, 9);
    }
    // Red cab roof cap
    ctx.fillStyle = '#dc2626';
    roundRect(ctx, w * 0.16, -h / 2 + 4.5, w * 0.18, h - 9, 2.5);
    ctx.fill();
  } else if (body === 'police') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-w * 0.2, -h / 2 + 1, w * 0.34, h - 2);
    ctx.fillStyle = '#f1f5f9';
    roundRect(ctx, -w * 0.17, -h / 2 + 5.5, w * 0.28, h - 11, 2.5);
    ctx.fill();
  } else {
    ctx.fillStyle = shadeColor(color, finish === 'matte' ? 0.92 : 0.95);
    roundRect(ctx, roofX, -h / 2 + 5.5, roofW, h - 11, 2.5);
    ctx.fill();
    if (roofStyle === 'sunroof') {
      ctx.fillStyle = '#090d14';
      roundRect(ctx, roofX + 2.5, -h / 2 + 7.5, roofW - 5, h - 15, 1.8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 197, 255, 0.25)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(roofX + roofW - 5, -h / 2 + 8.5);
      ctx.lineTo(roofX + roofW - 4, h / 2 - 8.5);
      ctx.stroke();
    } else if (roofStyle === 'scoop') {
      ctx.fillStyle = '#11161f';
      roundRect(ctx, roofX + 2, -4, roofW * 0.65, 8, 2);
      ctx.fill();
      ctx.fillStyle = shadeColor(color, 1.15);
      ctx.fillRect(roofX + roofW * 0.4, -2.5, 4, 5);
    } else if (roofStyle === 'rack' || body === 'suv') {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(roofX + 2, -h / 2 + 7);
      ctx.lineTo(roofX + roofW - 2, -h / 2 + 7);
      ctx.moveTo(roofX + 2, h / 2 - 7);
      ctx.lineTo(roofX + roofW - 2, h / 2 - 7);
      if (roofStyle === 'rack') {
        ctx.moveTo(roofX + 4, -h / 2 + 7);
        ctx.lineTo(roofX + 4, h / 2 - 7);
        ctx.moveTo(roofX + roofW - 4, -h / 2 + 7);
        ctx.lineTo(roofX + roofW - 4, h / 2 - 7);
      }
      ctx.stroke();
    }
  }

  // Emergency flashing lightbar for Police, Ambulance & Firetruck
  if (body === 'police' || body === 'ambulance' || body === 'firetruck') {
    const bx = body === 'firetruck' ? w * 0.24 : body === 'ambulance' ? w * 0.06 : -w * 0.02;
    const blinkA = sirenOn && Math.floor(timeSec * 10) % 2 === 0;
    const blinkB = sirenOn && !blinkA;
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, bx - 3.2, -h / 2 + 6, 6.4, h - 12, 2);
    ctx.fill();
    ctx.fillStyle = blinkA ? '#ff2d20' : '#7f1d1d';
    ctx.fillRect(bx - 2.2, -h / 2 + 7, 4.4, (h - 16) / 2);
    ctx.fillStyle = blinkB ? '#38bdf8' : '#1e3a8a';
    ctx.fillRect(bx - 2.2, 1, 4.4, (h - 16) / 2);

    if (sirenOn) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowColor = blinkA ? 'rgba(255, 45, 32, 0.72)' : 'rgba(56, 189, 248, 0.72)';
      const gy = blinkA ? -h * 0.42 : h * 0.42;
      const rg = ctx.createRadialGradient(bx, gy, 2, bx, gy, body === 'firetruck' ? 62 : 48);
      rg.addColorStop(0, glowColor);
      rg.addColorStop(0.45, blinkA ? 'rgba(255, 45, 32, 0.28)' : 'rgba(56, 189, 248, 0.28)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(bx, gy, body === 'firetruck' ? 62 : 48, 0, Math.PI * 2);
      ctx.fill();

      // Rear amber beacon on firetruck
      if (body === 'firetruck') {
        const rearPulse = 0.5 + 0.5 * Math.sin(timeSec * 14);
        const ag = ctx.createRadialGradient(-w / 2 + 4, 0, 1, -w / 2 + 4, 0, 26);
        ag.addColorStop(0, `rgba(251, 191, 36, ${0.25 + rearPulse * 0.45})`);
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(-w / 2 + 4, 0, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Crisp windshield gleam
  ctx.strokeStyle = 'rgba(210, 232, 255, 0.3)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(glassX + glassW - 4, -h / 2 + 6);
  ctx.lineTo(glassX + glassW - 2, h / 2 - 6);
  ctx.stroke();

  // Optional spoiler
  if (custom?.spoiler === 'lip') {
    ctx.fillStyle = shadeColor(color, 0.68);
    ctx.fillRect(-w / 2 + 1, -h / 2 + 3, 4, h - 6);
  } else if (custom?.spoiler === 'gt') {
    ctx.fillStyle = '#0e131b';
    ctx.fillRect(-w / 2 - 2.5, -h / 2 - 1.5, 5.5, h + 3);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-w / 2 + 1, -h / 2 + 6, 3, 2);
    ctx.fillRect(-w / 2 + 1, h / 2 - 8, 3, 2);
  }

  // Modern LED DRL headlights (matching headlight tint)
  ctx.fillStyle = flicker ? '#475569' : damage >= 3 ? '#bfb58d' : hlHex;
  roundRect(ctx, w / 2 - 3.4, -h / 2 + 3.2, 3.2, 7.2, 1.2);
  ctx.fill();
  roundRect(ctx, w / 2 - 3.4, h / 2 - 10.4, 3.2, 7.2, 1.2);
  ctx.fill();
  if (!flicker && headlightsOn) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillRect(w / 2 - 1, -h / 2 + 4.4, 1.6, 4.8);
    ctx.fillRect(w / 2 - 1, h / 2 - 9.2, 1.6, 4.8);
  }

  // Modern LED rear lightbar / brake & reverse optics
  ctx.fillStyle = braking ? 'rgba(255, 42, 42, 0.92)' : 'rgba(115, 20, 20, 0.78)';
  ctx.fillRect(-w / 2 + 0.4, -h / 2 + 3.5, 2.4, h - 7);
  ctx.fillStyle = reversing ? '#f8fafc' : braking ? '#ff2a2a' : '#8f1d1d';
  roundRect(ctx, -w / 2, -h / 2 + 3.2, 3.3, 7.4, 1.1);
  ctx.fill();
  roundRect(ctx, -w / 2, h / 2 - 10.6, 3.3, 7.4, 1.1);
  ctx.fill();

  // Visual damage scuffs
  if (damage > 0) {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 8, -h / 2 + 3);
    ctx.lineTo(w / 2 - 3, -h / 2 + 9);
    if (damage >= 2) {
      ctx.moveTo(-w / 2 + 5, h / 2 - 4);
      ctx.lineTo(-w / 2 + 13, h / 2 - 8);
    }
    if (damage >= 3) {
      ctx.moveTo(w / 2 - 11, h / 2 - 3);
      ctx.lineTo(w / 2 - 4, h / 2 - 8);
    }
    ctx.stroke();
  }

  ctx.restore();
}
