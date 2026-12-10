import { skyMarkup } from '../timed/sky';
import { BASKET_HALF_W, HEN_XS, TELEGRAPH_MS } from './logic';
import type { Egg, EggKind, HenEvent, HenState } from './logic';

/** Pixel layout of the yard for a canvas of this CSS size. */
export interface YardMetrics {
  width: number;
  height: number;
  /** Hen sprite box. */
  henSize: number;
  /** Top of the rail the hens sit on. */
  fenceY: number;
  /** Egg centre at logic y = 0. */
  dropY: number;
  /** Egg centre at logic y = 1 (the basket rim). */
  catchY: number;
  /** Where a missed egg splats. */
  groundY: number;
  eggW: number;
  eggH: number;
  /** 2 * BASKET_HALF_W * width. */
  basketW: number;
  basketH: number;
}

/** Brown, gold and an olive green: three eggs you can tell apart at a glance, none of them red. */
export const EGG_COLORS: Record<EggKind, string> = {
  brown: '#c98b55',
  golden: '#ffcf3f',
  rotten: '#87953c',
};

/** Darker edge for each egg. */
const EGG_EDGES: Record<EggKind, string> = {
  brown: '#7a4c2c',
  golden: '#a8741f',
  rotten: '#4c5820',
};

/** Farmyard palette; warm and soft, with no red. */
const YARD = {
  meadow: '#d7ecaa',
  grassHigh: '#b4db7a',
  grassLow: '#79b44b',
  tuft: '#5f9a3a',
  post: '#a8703f',
  postEdge: '#5c301c',
  rail: '#c08a52',
  plumage: ['#fbf3e2', '#e9b47a', '#fbf3e2', '#e9b47a'],
  wing: ['#e8dcc4', '#c98f55', '#e8dcc4', '#c98f55'],
  henEdge: '#7a5a3a',
  comb: '#f4a04a',
  beak: '#f2b33d',
  eye: '#24160d',
  note: '#5c3a1e',
  basket: '#d29a57',
  basketDark: '#8a5a2b',
  basketInside: '#6b4226',
  weave: 'rgba(92, 48, 28, 0.45)',
  shadow: 'rgba(36, 60, 20, 0.22)',
  stink: '#6f8a3c',
  splat: '#fffaf0',
  splatEdge: '#e8dcc4',
  yolk: '#ffcf3f',
  shell: '#d9b48a',
  sparkle: '#fff8d6',
  pop: '#fff6d6',
  popGold: '#ffd84a',
  popEdge: '#5c301c',
};

/** How long each effect from `play` lasts. */
const POP_MS = 800;
const WOBBLE_MS = 800;
const SPLAT_MS = 600;
/** Peak basket tilt for a rotten catch: a few degrees, never a shake. */
const WOBBLE_TILT = 0.07;
/** Kept small: older effects are dropped first if a burst of events ever overflows it. */
const MAX_EFFECTS = 12;

type EffectKind = 'pop' | 'gold' | 'wobble' | 'splat';

interface Effect {
  kind: EffectKind;
  /** Yard x, 0..1. */
  x: number;
  start: number;
}

const EFFECT_MS: Record<EffectKind, number> = {
  pop: POP_MS,
  gold: POP_MS,
  wobble: WOBBLE_MS,
  splat: SPLAT_MS,
};

/** Pixel layout of the yard for a canvas of this CSS size. */
export function yardMetrics(width: number, height: number): YardMetrics {
  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const pad = Math.min(12, h * 0.03);
  const henSize = Math.min(w * 0.2, h * 0.2, 110);
  const fenceY = pad + henSize;
  const rail = henSize * 0.13;
  const eggH = Math.min(44, Math.max(Math.min(20, h * 0.1), h * 0.065));
  const basketW = 2 * BASKET_HALF_W * w;
  const basketH = Math.min(basketW * 0.42, h * 0.13, 84);
  const catchY = h - pad - basketH;
  return {
    width: w,
    height: h,
    henSize,
    fenceY,
    dropY: fenceY + rail + eggH * 0.5,
    catchY,
    groundY: h - pad - basketH * 0.3,
    eggW: eggH * 0.78,
    eggH,
    basketW,
    basketH,
  };
}

/** Logic position to canvas CSS pixels. */
export function eggPoint(m: YardMetrics, egg: Pick<Egg, 'x' | 'y'>): { x: number; y: number } {
  return { x: egg.x * m.width, y: m.dropY + (m.catchY - m.dropY) * egg.y };
}

/** The sky strip and the yard's canvas, as an HTML string. */
export function yardMarkup(): string {
  return (
    skyMarkup() +
    '<div class="hen-yard" data-hen-yard>' +
    '<canvas class="hen-canvas" data-hen-canvas aria-hidden="true"></canvas>' +
    '</div>'
  );
}

/** A fixed, well-mixed 0..1 value for tuft `i`, so tufts scatter rather than line up. */
function scatter(i: number): number {
  const v = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  return v - Math.floor(v);
}

/** Adds a rounded rectangle to the current path (ctx.roundRect is missing on older iOS Safari). */
function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Adds a separate small circle to the current path. */
function spot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** Draws the yard on one canvas: fence, hens, falling eggs, the basket and little reactions. */
export class YardView {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly reducedMotion: () => boolean;
  /** Grass, tufts and fence, painted once per resize at the backing-store size. */
  private bg: HTMLCanvasElement | null = null;
  private glow: CanvasGradient | null = null;
  private m: YardMetrics = yardMetrics(0, 0);
  private scale = 1;
  private popFont = '';
  private effects: Effect[] = [];

  constructor(canvas: HTMLCanvasElement, options: { reducedMotion?: () => boolean } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (options.reducedMotion) {
      this.reducedMotion = options.reducedMotion;
    } else {
      const query =
        typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
      this.reducedMotion = () => query?.matches ?? false;
    }
  }

  /** CSS pixel size of the yard; sets the backing store to size × min(dpr, 2). */
  resize(width: number, height: number, dpr: number): void {
    this.m = yardMetrics(width, height);
    this.scale = Math.min(Number.isFinite(dpr) && dpr > 0 ? dpr : 1, 2);
    const bw = Math.round(this.m.width * this.scale);
    const bh = Math.round(this.m.height * this.scale);
    this.canvas.width = bw;
    this.canvas.height = bh;
    this.popFont = `800 ${Math.round(Math.max(18, this.m.eggH * 0.75))}px system-ui, sans-serif`;
    if (!this.ctx || bw === 0 || bh === 0) {
      this.bg = null;
      return;
    }
    const r = this.m.eggH * 1.15;
    this.glow = this.ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    this.glow.addColorStop(0, 'rgba(255, 226, 120, 0.6)');
    this.glow.addColorStop(1, 'rgba(255, 226, 120, 0)');
    this.bg = this.paintBackground(bw, bh);
  }

  metrics(): YardMetrics {
    return this.m;
  }

  /** Starts a short effect for an event; `now` is a performance.now() time. */
  play(event: HenEvent, now: number): void {
    let kind: EffectKind;
    switch (event.type) {
      case 'catch':
        kind = 'pop';
        break;
      case 'golden-catch':
        kind = 'gold';
        break;
      case 'rotten-catch':
        kind = 'wobble';
        break;
      case 'splat':
        kind = 'splat';
        break;
      default:
        return;
    }
    if (this.effects.length >= MAX_EFFECTS) this.effects.shift();
    this.effects.push({ kind, x: event.x, start: now });
  }

  /** Clears and redraws everything from `state` plus live effects. */
  draw(state: HenState, now: number): void {
    const ctx = this.ctx;
    const m = this.m;
    if (!ctx || !this.bg || m.width <= 0 || m.height <= 0) return;
    this.prune(now);
    const still = this.reducedMotion();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.bg, 0, 0);
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);

    for (const fx of this.effects) {
      if (fx.kind === 'splat') this.drawSplat(fx, now, still);
    }
    this.drawShadows(state);
    for (let i = 0; i < HEN_XS.length; i += 1) this.drawHen(state, i, now, still);

    const bx = state.basketX * m.width;
    const tilt = this.basketTilt(now, still);
    this.drawBasketBack(bx, tilt);
    for (const egg of state.eggs) this.drawEgg(egg, now, still);
    this.drawBasketFront(bx, tilt);

    for (const fx of this.effects) {
      if (fx.kind === 'wobble') this.drawBasketStink(bx, fx, now, still);
      else if (fx.kind === 'pop' || fx.kind === 'gold') this.drawPop(fx, now, still);
    }
    ctx.globalAlpha = 1;
  }

  reset(): void {
    this.effects.length = 0;
  }

  /** Drops finished effects in place, so a frame allocates nothing. */
  private prune(now: number): void {
    let keep = 0;
    for (const fx of this.effects) {
      if (now - fx.start < EFFECT_MS[fx.kind]) {
        this.effects[keep] = fx;
        keep += 1;
      }
    }
    this.effects.length = keep;
  }

  /** The grass, a few tufts and the fence: they never move, so they are painted once. */
  private paintBackground(bw: number, bh: number): HTMLCanvasElement | null {
    const bg = this.canvas.ownerDocument.createElement('canvas');
    bg.width = bw;
    bg.height = bh;
    const ctx = bg.getContext('2d');
    if (!ctx) return null;
    const m = this.m;
    const { width: w, height: h, henSize: s, fenceY } = m;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);

    const grass = ctx.createLinearGradient(0, 0, 0, h);
    grass.addColorStop(0, YARD.meadow);
    grass.addColorStop(Math.min(1, (fenceY + s * 0.4) / h), YARD.grassHigh);
    grass.addColorStop(1, YARD.grassLow);
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, w, h);

    // Tufts scattered over the lower yard, placed by a fixed pattern so they never jump.
    ctx.strokeStyle = YARD.tuft;
    ctx.lineWidth = Math.max(1.5, m.eggH * 0.08);
    ctx.lineCap = 'round';
    const tuft = Math.max(5, m.eggH * 0.35);
    const top = fenceY + s * 0.7;
    const count = Math.max(6, Math.round((w * (h - top)) / 5200));
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const tx = ((i * 0.6180339 + 0.13) % 1) * w;
      const ty = top + scatter(i) * (h - top - tuft * 0.5) + tuft;
      ctx.moveTo(tx - tuft * 0.45, ty - tuft * 0.85);
      ctx.quadraticCurveTo(tx - tuft * 0.15, ty - tuft * 0.3, tx, ty);
      ctx.moveTo(tx, ty - tuft);
      ctx.lineTo(tx, ty);
      ctx.moveTo(tx + tuft * 0.45, ty - tuft * 0.85);
      ctx.quadraticCurveTo(tx + tuft * 0.15, ty - tuft * 0.3, tx, ty);
    }
    ctx.stroke();

    // Fence: posts between the hens, a lower rail, and the top rail the hens sit on.
    const rail = s * 0.13;
    const postW = Math.max(4, s * 0.14);
    const postTop = fenceY - rail * 0.7;
    const postBottom = fenceY + s * 0.62;
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.strokeStyle = YARD.postEdge;
    ctx.fillStyle = YARD.rail;
    ctx.beginPath();
    roundedRect(ctx, -4, fenceY + s * 0.36, w + 8, rail * 0.8, rail * 0.3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = YARD.post;
    for (let i = 0; i <= 4; i += 1) {
      const px = Math.min(w - postW * 0.5 - 2, Math.max(postW * 0.5 + 2, (i / 4) * w));
      ctx.beginPath();
      roundedRect(ctx, px - postW / 2, postTop, postW, postBottom - postTop, postW * 0.3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = YARD.rail;
    ctx.beginPath();
    roundedRect(ctx, -4, fenceY, w + 8, rail, rail * 0.35);
    ctx.fill();
    ctx.stroke();
    return bg;
  }

  /** Soft shadows on the grass under each egg and the basket, so depth reads at a glance. */
  private drawShadows(state: HenState): void {
    const ctx = this.ctx!;
    const m = this.m;
    ctx.fillStyle = YARD.shadow;
    for (const egg of state.eggs) {
      const y = Math.min(1, Math.max(0, egg.y));
      ctx.globalAlpha = 0.35 + 0.65 * y;
      ctx.beginPath();
      ctx.ellipse(
        egg.x * m.width,
        m.groundY,
        m.eggW * (0.25 + 0.35 * y),
        m.eggH * 0.12,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(
      state.basketX * m.width,
      m.catchY + m.basketH,
      m.basketW * 0.45,
      m.basketH * 0.12,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  /** How far through her cluck hen `hen` is (0..1), or -1 when she is not clucking. */
  private cluckProgress(state: HenState, hen: number): number {
    for (const cluck of state.clucks) {
      if (cluck.hen === hen) return Math.min(1, Math.max(0, 1 - cluck.leftMs / TELEGRAPH_MS));
    }
    return -1;
  }

  /** One hen on the top rail; the outer pairs face the middle. A clucking hen wiggles and sings. */
  private drawHen(state: HenState, hen: number, now: number, still: boolean): void {
    const ctx = this.ctx!;
    const s = this.m.henSize;
    const x = HEN_XS[hen] * this.m.width;
    const base = this.m.fenceY;
    const face = hen < 2 ? 1 : -1;
    const p = this.cluckProgress(state, hen);
    const clucking = p >= 0;

    ctx.save();
    ctx.translate(x, base);
    if (clucking && !still) {
      ctx.translate(0, -Math.abs(Math.sin(now / 85)) * s * 0.06);
      ctx.rotate(Math.sin(now / 55) * 0.12);
    }
    ctx.scale(face, 1);
    ctx.lineWidth = Math.max(1.5, s * 0.035);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = YARD.henEdge;

    // Feet gripping the rail.
    ctx.strokeStyle = YARD.beak;
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, -s * 0.06);
    ctx.lineTo(-s * 0.1, s * 0.03);
    ctx.moveTo(s * 0.1, -s * 0.06);
    ctx.lineTo(s * 0.12, s * 0.03);
    ctx.stroke();
    ctx.strokeStyle = YARD.henEdge;

    // Tail feathers.
    ctx.fillStyle = YARD.wing[hen];
    ctx.beginPath();
    ctx.ellipse(-s * 0.34, -s * 0.46, s * 0.1, s * 0.2, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Body.
    ctx.fillStyle = YARD.plumage[hen];
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.3, s * 0.38, s * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wing; it flaps a little while she clucks.
    const flap = clucking && !still ? Math.sin(now / 70) * 0.35 : 0;
    ctx.fillStyle = YARD.wing[hen];
    ctx.beginPath();
    ctx.ellipse(-s * 0.06, -s * 0.3, s * 0.19, s * 0.12, -0.15 - flap, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head, comb and wattle.
    const hx = s * 0.22;
    const hy = -s * 0.6;
    ctx.fillStyle = YARD.comb;
    ctx.beginPath();
    spot(ctx, hx - s * 0.07, hy - s * 0.14, s * 0.055);
    spot(ctx, hx + s * 0.01, hy - s * 0.17, s * 0.06);
    spot(ctx, hx + s * 0.08, hy - s * 0.13, s * 0.05);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(hx + s * 0.12, hy + s * 0.12, s * 0.035, s * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = YARD.plumage[hen];
    ctx.beginPath();
    ctx.arc(hx, hy, s * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Beak: open while she clucks, so the telegraph reads even without motion.
    ctx.fillStyle = YARD.beak;
    ctx.beginPath();
    if (clucking) {
      ctx.moveTo(hx + s * 0.13, hy - s * 0.02);
      ctx.lineTo(hx + s * 0.3, hy - s * 0.05);
      ctx.lineTo(hx + s * 0.14, hy + s * 0.02);
      ctx.lineTo(hx + s * 0.27, hy + s * 0.09);
      ctx.lineTo(hx + s * 0.12, hy + s * 0.06);
    } else {
      ctx.moveTo(hx + s * 0.13, hy - s * 0.03);
      ctx.lineTo(hx + s * 0.27, hy + s * 0.02);
      ctx.lineTo(hx + s * 0.13, hy + s * 0.06);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = YARD.eye;
    ctx.beginPath();
    ctx.arc(hx + s * 0.04, hy - s * 0.03, Math.max(1.2, s * 0.03), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Centred over her head (just above the comb), so neighbouring hens' notes stay apart.
    if (clucking) this.drawNote(x + face * s * 0.22, base - s * 0.92, p, still);
  }

  /**
   * A little music note centred on x above a clucking hen; it fades in and drifts up as the drop
   * nears, but never so high that the yard's top edge clips its stem.
   */
  private drawNote(x: number, y: number, p: number, still: boolean): void {
    const ctx = this.ctx!;
    const n = this.m.henSize * 0.2;
    const lift = still ? 0 : p * n * 0.5;
    const ny = Math.max(y - lift, n * 1.05 + Math.max(1.5, n * 0.14) + 1);
    const sway = still ? 0 : Math.sin(p * Math.PI * 2) * n * 0.15;
    ctx.globalAlpha = still ? 1 : Math.min(1, 0.35 + p * 2);
    ctx.fillStyle = YARD.note;
    ctx.strokeStyle = YARD.note;
    ctx.lineWidth = Math.max(1.5, n * 0.14);
    ctx.lineCap = 'round';
    // The glyph spans -0.32n..+0.75n around its head; shift so the whole note is centred on x.
    const hx = x - n * 0.21 + sway;
    ctx.beginPath();
    ctx.ellipse(hx, ny, n * 0.32, n * 0.24, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx + n * 0.28, ny - n * 0.05);
    ctx.lineTo(hx + n * 0.28, ny - n * 1.05);
    ctx.quadraticCurveTo(hx + n * 0.5, ny - n * 0.7, hx + n * 0.75, ny - n * 0.6);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** Traces an egg outline: rounder at the bottom, narrower at the top. */
  private eggPath(x: number, y: number, w: number, h: number): void {
    const ctx = this.ctx!;
    ctx.beginPath();
    ctx.ellipse(x, y + h * 0.06, w / 2, h * 0.56, 0, Math.PI, Math.PI * 2);
    ctx.ellipse(x, y + h * 0.06, w / 2, h * 0.44, 0, 0, Math.PI);
    ctx.closePath();
  }

  private drawEgg(egg: Egg, now: number, still: boolean): void {
    const ctx = this.ctx!;
    const m = this.m;
    const x = egg.x * m.width;
    const y = m.dropY + (m.catchY - m.dropY) * egg.y;
    const w = m.eggW;
    const h = m.eggH;

    if (egg.kind === 'golden' && this.glow) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = this.glow;
      ctx.fillRect(-h * 1.2, -h * 1.2, h * 2.4, h * 2.4);
      ctx.restore();
    }
    if (egg.kind === 'rotten') {
      this.drawStink(x, y - h * 0.6, h * 0.75, still ? 0 : now / 160, 0.85);
    }

    this.eggPath(x, y, w, h);
    ctx.fillStyle = EGG_COLORS[egg.kind];
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, h * 0.07);
    ctx.strokeStyle = EGG_EDGES[egg.kind];
    ctx.stroke();

    if (egg.kind === 'rotten') {
      ctx.fillStyle = EGG_EDGES.rotten;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      spot(ctx, x + w * 0.15, y + h * 0.12, h * 0.08);
      spot(ctx, x - w * 0.12, y + h * 0.26, h * 0.06);
      spot(ctx, x - w * 0.05, y - h * 0.08, h * 0.05);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Shine.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x - w * 0.17, y - h * 0.16, w * 0.1, h * 0.14, -0.4, 0, Math.PI * 2);
    ctx.fill();

    if (egg.kind === 'golden') {
      const t = still ? 0.8 : now / 380;
      this.drawSparkle(x + Math.cos(t) * w * 0.75, y + Math.sin(t) * h * 0.55, h * 0.16);
    }
  }

  /** A four-pointed twinkle. */
  private drawSparkle(x: number, y: number, r: number): void {
    const ctx = this.ctx!;
    ctx.fillStyle = YARD.sparkle;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }

  /** Three wavy lines rising from (x, bottom), `size` tall; `phase` makes them waft. */
  private drawStink(x: number, bottom: number, size: number, phase: number, alpha: number): void {
    const ctx = this.ctx!;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = YARD.stink;
    ctx.lineWidth = Math.max(1.5, size * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = -1; i <= 1; i += 1) {
      const x0 = x + i * size * 0.4;
      const b = bottom - (i === 0 ? size * 0.15 : 0);
      const k = size * 0.16 * (1 + 0.35 * Math.sin(phase + i * 1.7));
      ctx.moveTo(x0, b);
      ctx.quadraticCurveTo(x0 + k, b - size * 0.22, x0, b - size * 0.45);
      ctx.quadraticCurveTo(x0 - k, b - size * 0.68, x0, b - size * 0.9);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** The basket's tilt from the newest rotten catch: a short "pee-yew" rock that settles. */
  private basketTilt(now: number, still: boolean): number {
    if (still) return 0;
    let tilt = 0;
    for (const fx of this.effects) {
      if (fx.kind !== 'wobble') continue;
      const t = Math.min(1, Math.max(0, (now - fx.start) / WOBBLE_MS));
      tilt = WOBBLE_TILT * Math.sin(t * Math.PI * 5) * (1 - t);
    }
    return tilt;
  }

  /** Tilts about the basket's base. Caller restores. */
  private basketFrame(bx: number, tilt: number): void {
    const ctx = this.ctx!;
    const m = this.m;
    ctx.save();
    if (tilt !== 0) {
      ctx.translate(bx, m.catchY + m.basketH);
      ctx.rotate(tilt);
      ctx.translate(-bx, -(m.catchY + m.basketH));
    }
  }

  /** The dark opening behind the eggs, so a caught egg drops into the basket. */
  private drawBasketBack(bx: number, tilt: number): void {
    const ctx = this.ctx!;
    const m = this.m;
    this.basketFrame(bx, tilt);
    ctx.fillStyle = YARD.basketInside;
    ctx.beginPath();
    ctx.ellipse(bx, m.catchY, m.basketW * 0.48, m.basketH * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** The woven body and the rim. */
  private drawBasketFront(bx: number, tilt: number): void {
    const ctx = this.ctx!;
    const m = this.m;
    const top = m.catchY;
    const bottom = m.catchY + m.basketH;
    const half = m.basketW / 2;
    const foot = half * 0.78;
    this.basketFrame(bx, tilt);

    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.5, m.basketH * 0.05);
    ctx.strokeStyle = YARD.basketDark;
    ctx.fillStyle = YARD.basket;
    ctx.beginPath();
    ctx.moveTo(bx - half, top);
    ctx.lineTo(bx + half, top);
    ctx.lineTo(bx + foot, bottom - m.basketH * 0.12);
    ctx.quadraticCurveTo(bx + foot, bottom, bx + foot - m.basketH * 0.12, bottom);
    ctx.lineTo(bx - foot + m.basketH * 0.12, bottom);
    ctx.quadraticCurveTo(bx - foot, bottom, bx - foot, bottom - m.basketH * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Weave: bands across, and staggered ticks between them.
    ctx.strokeStyle = YARD.weave;
    ctx.lineWidth = Math.max(1, m.basketH * 0.04);
    ctx.beginPath();
    for (let b = 1; b <= 3; b += 1) {
      const t = b / 4;
      const y = top + m.basketH * t;
      const span = half + (foot - half) * t;
      ctx.moveTo(bx - span + 2, y);
      ctx.lineTo(bx + span - 2, y);
    }
    for (let b = 0; b < 4; b += 1) {
      const y0 = top + (m.basketH * b) / 4;
      const y1 = y0 + m.basketH / 4;
      const span = half + (foot - half) * ((b + 0.5) / 4);
      const step = m.basketW / 7;
      for (let k = -3; k <= 3; k += 1) {
        const tx = bx + k * step + (b % 2 === 0 ? 0 : step / 2);
        if (Math.abs(tx - bx) > span - step * 0.4) continue;
        ctx.moveTo(tx, y0 + 2);
        ctx.lineTo(tx, y1 - 2);
      }
    }
    ctx.stroke();

    // Rim.
    const rimH = Math.max(4, m.basketH * 0.2);
    ctx.fillStyle = YARD.basket;
    ctx.strokeStyle = YARD.basketDark;
    ctx.lineWidth = Math.max(1.5, m.basketH * 0.05);
    ctx.beginPath();
    roundedRect(
      ctx,
      bx - half - rimH * 0.2,
      top - rimH * 0.35,
      m.basketW + rimH * 0.4,
      rimH,
      rimH / 2,
    );
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** Stink lines over the basket after a rotten catch, wafting up and fading. */
  private drawBasketStink(bx: number, fx: Effect, now: number, still: boolean): void {
    const m = this.m;
    const t = Math.min(1, Math.max(0, (now - fx.start) / WOBBLE_MS));
    const rise = still ? 0 : t * m.basketH * 0.5;
    const alpha = t < 0.6 ? 0.9 : (0.9 * (1 - t)) / 0.4;
    this.drawStink(
      bx,
      m.catchY - m.basketH * 0.3 - rise,
      m.basketH * 0.9,
      still ? 0 : now / 140,
      alpha,
    );
  }

  /** "+1" or "+5" rising from where the egg was caught. */
  private drawPop(fx: Effect, now: number, still: boolean): void {
    const ctx = this.ctx!;
    const m = this.m;
    const t = Math.min(1, Math.max(0, (now - fx.start) / POP_MS));
    const x = fx.x * m.width;
    const y = m.catchY - m.basketH * 0.45 - (still ? 0 : t * m.eggH * 1.8);
    const gold = fx.kind === 'gold';
    ctx.globalAlpha = t < 0.6 ? 1 : (1 - t) / 0.4;
    if (gold && !still) {
      const r = m.basketW * (0.25 + t * 0.3);
      for (let i = 0; i < 4; i += 1) {
        const a = -Math.PI / 2 + (i - 1.5) * 0.6;
        this.drawSparkle(x + Math.cos(a) * r, m.catchY + Math.sin(a) * r * 0.6, m.eggH * 0.18);
      }
    }
    ctx.font = this.popFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, m.eggH * 0.16);
    ctx.strokeStyle = YARD.popEdge;
    ctx.fillStyle = gold ? YARD.popGold : YARD.pop;
    const label = gold ? '+5' : '+1';
    ctx.strokeText(label, x, y);
    ctx.fillText(label, x, y);
    ctx.globalAlpha = 1;
  }

  /** A soft splat on the grass: egg white, yolk and a couple of shell bits, fading out. */
  private drawSplat(fx: Effect, now: number, still: boolean): void {
    const ctx = this.ctx!;
    const m = this.m;
    const t = Math.min(1, Math.max(0, (now - fx.start) / SPLAT_MS));
    const grow = still ? 1 : 0.75 + 0.25 * Math.min(1, t * 6);
    const x = fx.x * m.width;
    const y = m.groundY;
    const r = m.eggH * 0.6 * grow;
    ctx.globalAlpha = t < 0.5 ? 0.95 : (0.95 * (1 - t)) / 0.5;
    ctx.fillStyle = YARD.splat;
    ctx.strokeStyle = YARD.splatEdge;
    ctx.lineWidth = Math.max(1, m.eggH * 0.05);
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.25, r * 0.5, 0, 0, Math.PI * 2);
    ctx.moveTo(x - r * 1.05 + r * 0.32, y - r * 0.28);
    ctx.arc(x - r * 1.05, y - r * 0.28, r * 0.32, 0, Math.PI * 2);
    ctx.moveTo(x + r * 1.1 + r * 0.26, y + r * 0.18);
    ctx.arc(x + r * 1.1, y + r * 0.18, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = YARD.yolk;
    ctx.beginPath();
    ctx.ellipse(x + r * 0.1, y - r * 0.05, r * 0.42, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = YARD.shell;
    ctx.beginPath();
    ctx.moveTo(x - r * 1.5, y + r * 0.35);
    ctx.lineTo(x - r * 1.2, y + r * 0.15);
    ctx.lineTo(x - r * 1.15, y + r * 0.45);
    ctx.moveTo(x + r * 1.45, y - r * 0.4);
    ctx.lineTo(x + r * 1.75, y - r * 0.3);
    ctx.lineTo(x + r * 1.5, y - r * 0.15);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
