import { LAYOUT, LOGICAL_SIZE } from '../config/constants';

export interface ViewportSize {
  width: number;
  height: number;
  safeTop?: number;
  safeRight?: number;
  safeBottom?: number;
  safeLeft?: number;
}

export interface LayoutInput {
  viewport: ViewportSize;
  showTouchControls: boolean;
}

export type LayoutMode = 'desktop' | 'stacked' | 'landscape-sides';
export type Breakpoint = 'mobile' | 'tablet' | 'desktop';
export type Orientation = 'portrait' | 'landscape';

export interface LayoutMetrics {
  viewportWidth: number;
  viewportHeight: number;
  orientation: Orientation;
  breakpoint: Breakpoint;
  mazeSize: number;
  hudHeight: number;
  controlsHeight: number;
  sideControlsWidth: number;
  scale: number;
  margin: number;
  layoutMode: LayoutMode;
  showDpad: boolean;
  showClean: boolean;
  touchButtonSize: number;
  cleanButtonSize: number;
}

export function computeLayout(input: LayoutInput): LayoutMetrics {
  const { viewport, showTouchControls } = input;
  const safeTop = viewport.safeTop ?? 0;
  const safeRight = viewport.safeRight ?? 0;
  const safeBottom = viewport.safeBottom ?? 0;
  const safeLeft = viewport.safeLeft ?? 0;

  const contentWidth = Math.max(0, viewport.width - safeLeft - safeRight);
  const contentHeight = Math.max(0, viewport.height - safeTop - safeBottom);
  const orientation: Orientation = viewport.width >= viewport.height ? 'landscape' : 'portrait';
  const breakpoint = getBreakpoint(viewport.width);
  const margin = LAYOUT.margin;
  const hudHeight = LAYOUT.hudHeight;
  const hudGap = LAYOUT.hudGap;

  const layoutMode = resolveLayoutMode(breakpoint, orientation, showTouchControls);
  const showDpad = layoutMode !== 'desktop' && showTouchControls;
  const showClean = true;
  const touchButtonSize = LAYOUT.preferredTouchTarget;
  const cleanButtonSize = LAYOUT.cleanButtonSize;

  let controlsHeight = 0;
  let sideControlsWidth = 0;
  let availableWidth = contentWidth - margin * 2;
  let availableHeight = contentHeight - hudHeight - hudGap - margin * 2;

  if (layoutMode === 'desktop') {
    controlsHeight = LAYOUT.desktopCleanHeight;
    availableHeight -= controlsHeight;
  } else if (layoutMode === 'stacked') {
    controlsHeight = LAYOUT.stackedControlsHeight;
    availableHeight -= controlsHeight;
  } else {
    sideControlsWidth = LAYOUT.landscapeSideWidth;
    availableWidth -= sideControlsWidth * 2;
  }

  const mazeSize = Math.max(0, Math.floor(Math.min(availableWidth, availableHeight)));
  const scale = mazeSize / LOGICAL_SIZE;

  return {
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    orientation,
    breakpoint,
    mazeSize,
    hudHeight,
    controlsHeight,
    sideControlsWidth,
    scale,
    margin,
    layoutMode,
    showDpad,
    showClean,
    touchButtonSize,
    cleanButtonSize,
  };
}

export function getBreakpoint(width: number): Breakpoint {
  if (width >= LAYOUT.desktopMinWidth) return 'desktop';
  if (width >= LAYOUT.tabletMinWidth) return 'tablet';
  return 'mobile';
}

function resolveLayoutMode(
  breakpoint: Breakpoint,
  orientation: Orientation,
  showTouchControls: boolean,
): LayoutMode {
  if (breakpoint === 'desktop' && !showTouchControls) {
    return 'desktop';
  }
  if (orientation === 'landscape' && showTouchControls) {
    return 'landscape-sides';
  }
  if (orientation === 'landscape' && breakpoint !== 'desktop') {
    return 'landscape-sides';
  }
  return 'stacked';
}
