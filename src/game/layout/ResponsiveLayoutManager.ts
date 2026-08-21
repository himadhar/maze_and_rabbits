import Phaser from 'phaser';
import { LAYOUT } from '../config/constants';
import { computeLayout, type LayoutMetrics } from './computeLayout';
import { resolveShowTouchControls, type TouchControlMode } from '../progress/settings';
import { setGameTestHooks } from '../testHooks';

export class ResponsiveLayoutManager {
  private showTouchControls: boolean;
  private touchUnlocked = false;
  private touchControlMode: TouchControlMode = 'auto';
  private current: LayoutMetrics | null = null;

  constructor(
    private readonly shell: HTMLElement,
    private readonly mazeStage: HTMLElement,
    private readonly game: Phaser.Game,
    touchControlMode: TouchControlMode = 'auto',
  ) {
    this.touchControlMode = touchControlMode;
    this.showTouchControls = resolveShowTouchControls(
      touchControlMode,
      detectTouchControls(window.innerWidth),
    );
  }

  start(): void {
    this.apply();
    window.addEventListener('resize', this.apply);
    window.addEventListener('orientationchange', this.apply);
    window.visualViewport?.addEventListener('resize', this.apply);
    window.addEventListener('touchstart', this.onFirstTouch, { passive: true });
  }

  setTouchControlMode(mode: TouchControlMode): void {
    this.touchControlMode = mode;
    this.apply();
  }

  getLayout(): LayoutMetrics | null {
    return this.current;
  }

  private onFirstTouch = (): void => {
    this.touchUnlocked = true;
    if (this.showTouchControls) return;
    this.showTouchControls = true;
    this.apply();
  };

  private apply = (): void => {
    const viewport = readViewport();
    const autoShow =
      viewport.width < LAYOUT.desktopMinWidth ||
      this.touchUnlocked ||
      detectTouchControls(viewport.width);
    this.showTouchControls = resolveShowTouchControls(this.touchControlMode, autoShow);

    const layout = computeLayout({
      viewport,
      showTouchControls: this.showTouchControls,
    });

    this.current = layout;
    this.shell.dataset.layout = layout.layoutMode;
    this.shell.classList.toggle('show-dpad', layout.showDpad);
    this.shell.style.setProperty('--maze-size', `${layout.mazeSize}px`);
    this.shell.style.setProperty('--touch-size', `${layout.touchButtonSize}px`);
    this.shell.style.setProperty('--clean-size', `${layout.cleanButtonSize}px`);
    this.mazeStage.style.width = `${layout.mazeSize}px`;
    this.mazeStage.style.height = `${layout.mazeSize}px`;
    this.game.scale.refresh();

    setGameTestHooks({
      ready: window.__mazeAndRabbits?.ready ?? false,
      getPlayerPosition: window.__mazeAndRabbits?.getPlayerPosition ?? (() => ({ x: 0, y: 0 })),
      getInput:
        window.__mazeAndRabbits?.getInput ??
        (() => ({ direction: { x: 0, y: 0 }, cleanHeld: false })),
      consumeCleanPressed: window.__mazeAndRabbits?.consumeCleanPressed ?? (() => false),
      getBasket: window.__mazeAndRabbits?.getBasket,
      getRabbits: window.__mazeAndRabbits?.getRabbits,
      setPlayerPosition: window.__mazeAndRabbits?.setPlayerPosition,
      getLayout: () => this.current,
    });
  };
}

export function detectTouchControls(width: number): boolean {
  if (width < 1024) return true;
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

export function readViewport(): {
  width: number;
  height: number;
  safeTop: number;
  safeRight: number;
  safeBottom: number;
  safeLeft: number;
} {
  const visual = window.visualViewport;
  const styles = getComputedStyle(document.documentElement);
  return {
    width: visual?.width ?? window.innerWidth,
    height: visual?.height ?? window.innerHeight,
    safeTop: parseCssPx(styles.getPropertyValue('--safe-top')),
    safeRight: parseCssPx(styles.getPropertyValue('--safe-right')),
    safeBottom: parseCssPx(styles.getPropertyValue('--safe-bottom')),
    safeLeft: parseCssPx(styles.getPropertyValue('--safe-left')),
  };
}

function parseCssPx(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
