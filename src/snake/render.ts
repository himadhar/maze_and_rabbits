import type { Dir, Point, SnakeState } from './logic';

/** Veggie-patch palette: tilled soil, garden-green snake, red apples, a golden carrot. */
export const SNAKE_COLORS = {
  soilA: '#7a4c2c',
  soilB: '#6b4226',
  furrow: 'rgba(36, 22, 13, 0.18)',
  fence: '#3d2114',
  body: '#5aae3c',
  bodyDark: '#2a5d27',
  belly: '#c5e86c',
  head: '#4a9a34',
  hurt: '#e05a3a',
  apple: '#d62828',
  appleDark: '#8f1414',
  leaf: '#5aae3c',
  stem: '#5c301c',
  gold: '#ffc83d',
  goldDark: '#8a4a12',
  eye: '#fff',
  pupil: '#24160d',
  tongue: '#d62828',
};

export interface RenderOptions {
  now: number;
  /** 0..1 while the death wobble plays. */
  hurt: number;
}

export function drawBoard(
  ctx: CanvasRenderingContext2D,
  state: SnakeState,
  cell: number,
  options: RenderOptions,
): void {
  const c = SNAKE_COLORS;
  const width = state.cols * cell;
  const height = state.rows * cell;

  for (let y = 0; y < state.rows; y += 1) {
    for (let x = 0; x < state.cols; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? c.soilA : c.soilB;
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  // Furrows across each row so the patch reads as tilled earth.
  ctx.strokeStyle = c.furrow;
  ctx.lineWidth = Math.max(1, cell * 0.06);
  for (let y = 0; y < state.rows; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, y * cell + cell * 0.72);
    ctx.lineTo(width, y * cell + cell * 0.72);
    ctx.stroke();
  }
  if (state.mode === 'wrap') {
    // Dashed edge: the fence is open, you tunnel through.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 216, 138, 0.55)';
    ctx.setLineDash([cell * 0.4, cell * 0.4]);
    ctx.lineWidth = Math.max(2, cell * 0.12);
    ctx.strokeRect(1, 1, width - 2, height - 2);
    ctx.restore();
  }

  drawApple(ctx, state.food, cell, options.now);
  if (state.bonus) {
    const blink = state.bonus.ticksLeft < 12 && Math.floor(options.now / 120) % 2 === 0;
    if (!blink) drawCarrot(ctx, state.bonus.pos, cell, options.now);
  }
  drawSnake(ctx, state, cell, options);
}

function center(p: Point, cell: number): Point {
  return { x: p.x * cell + cell / 2, y: p.y * cell + cell / 2 };
}

function drawApple(ctx: CanvasRenderingContext2D, p: Point, cell: number, now: number): void {
  const c = SNAKE_COLORS;
  const { x, y } = center(p, cell);
  const bob = Math.sin(now / 260) * cell * 0.04;
  const r = cell * 0.36;
  ctx.fillStyle = 'rgba(36, 22, 13, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.95, r * 0.8, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35 + bob, r * 0.1, x, y + bob, r);
  grad.addColorStop(0, '#ff8a7a');
  grad.addColorStop(0.6, c.apple);
  grad.addColorStop(1, c.appleDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y + bob, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = c.stem;
  ctx.lineWidth = Math.max(1.5, cell * 0.08);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.8 + bob);
  ctx.lineTo(x - r * 0.15, y - r * 1.25 + bob);
  ctx.stroke();

  ctx.fillStyle = c.leaf;
  ctx.beginPath();
  ctx.ellipse(x + r * 0.35, y - r * 1.1 + bob, r * 0.38, r * 0.18, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCarrot(ctx: CanvasRenderingContext2D, p: Point, cell: number, now: number): void {
  const c = SNAKE_COLORS;
  const { x, y } = center(p, cell);
  const pulse = 1 + Math.sin(now / 140) * 0.08;
  const s = cell * 0.64 * pulse;

  // Glow so it stands out on the soil.
  const glow = ctx.createRadialGradient(x, y, 0, x, y, cell * 0.85);
  glow.addColorStop(0, 'rgba(255, 220, 120, 0.55)');
  glow.addColorStop(1, 'rgba(255, 220, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - cell, y - cell, cell * 2, cell * 2);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.strokeStyle = c.leaf;
  ctx.lineWidth = Math.max(1.5, cell * 0.09);
  ctx.lineCap = 'round';
  for (const dx of [-0.2, 0, 0.2]) {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.lineTo(dx * s * 1.6, -s * 1.0);
    ctx.stroke();
  }
  ctx.fillStyle = c.gold;
  ctx.strokeStyle = c.goldDark;
  ctx.lineWidth = Math.max(1, cell * 0.06);
  ctx.beginPath();
  ctx.moveTo(-s * 0.32, -s * 0.55);
  ctx.quadraticCurveTo(0, -s * 0.72, s * 0.32, -s * 0.55);
  ctx.lineTo(0, s * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Sparkle.
  const t = (now / 400) % (Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 248, 214, 0.9)';
  const sx = x + Math.cos(t) * cell * 0.45;
  const sy = y + Math.sin(t) * cell * 0.45;
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(1, cell * 0.06), 0, Math.PI * 2);
  ctx.fill();
}

function adjacent(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

function drawSnake(
  ctx: CanvasRenderingContext2D,
  state: SnakeState,
  cell: number,
  options: RenderOptions,
): void {
  const c = SNAKE_COLORS;
  const parts = state.snake;
  const hurt = options.hurt > 0 && Math.floor(options.now / 90) % 2 === 0;
  const bodyColor = hurt ? c.hurt : c.body;
  const width = cell * 0.78;

  const strokePath = (lineWidth: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = parts.length - 1; i > 0; i -= 1) {
      const a = parts[i];
      const b = parts[i - 1];
      const pa = center(a, cell);
      const pb = center(b, cell);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      // A wrap jump is drawn as two stubs instead of a line across the board.
      if (adjacent(a, b)) ctx.lineTo(pb.x, pb.y);
      else ctx.lineTo(pa.x, pa.y);
      ctx.stroke();
    }
  };

  strokePath(width + Math.max(2, cell * 0.12), c.bodyDark);
  strokePath(width, bodyColor);
  // Belly stripe that thins toward the tail.
  ctx.save();
  ctx.setLineDash([cell * 0.35, cell * 0.4]);
  strokePath(Math.max(1.5, cell * 0.14), c.belly);
  ctx.restore();

  const tail = center(parts[parts.length - 1], cell);
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(tail.x, tail.y, width * 0.42, 0, Math.PI * 2);
  ctx.fill();

  drawHead(ctx, parts[0], state.dir, cell, options, hurt);
}

const ANGLES: Record<Dir, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
};

function drawHead(
  ctx: CanvasRenderingContext2D,
  p: Point,
  dir: Dir,
  cell: number,
  options: RenderOptions,
  hurt: boolean,
): void {
  const c = SNAKE_COLORS;
  const { x, y } = center(p, cell);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ANGLES[dir]);

  // Tongue flicks out every so often.
  if (options.hurt === 0 && Math.floor(options.now / 700) % 3 === 0) {
    ctx.strokeStyle = c.tongue;
    ctx.lineWidth = Math.max(1.2, cell * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cell * 0.4, 0);
    ctx.lineTo(cell * 0.62, 0);
    ctx.lineTo(cell * 0.74, -cell * 0.08);
    ctx.moveTo(cell * 0.62, 0);
    ctx.lineTo(cell * 0.74, cell * 0.08);
    ctx.stroke();
  }

  ctx.fillStyle = c.bodyDark;
  ctx.beginPath();
  ctx.ellipse(cell * 0.06, 0, cell * 0.5, cell * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hurt ? c.hurt : c.head;
  ctx.beginPath();
  ctx.ellipse(cell * 0.06, 0, cell * 0.44, cell * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    ctx.fillStyle = c.eye;
    ctx.beginPath();
    ctx.arc(cell * 0.16, side * cell * 0.18, cell * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.pupil;
    ctx.beginPath();
    if (options.hurt > 0) {
      // X eyes.
      const e = cell * 0.07;
      ctx.strokeStyle = c.pupil;
      ctx.lineWidth = Math.max(1, cell * 0.04);
      ctx.moveTo(cell * 0.16 - e, side * cell * 0.18 - e);
      ctx.lineTo(cell * 0.16 + e, side * cell * 0.18 + e);
      ctx.moveTo(cell * 0.16 + e, side * cell * 0.18 - e);
      ctx.lineTo(cell * 0.16 - e, side * cell * 0.18 + e);
      ctx.stroke();
    } else {
      ctx.arc(cell * 0.2, side * cell * 0.18, cell * 0.065, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
