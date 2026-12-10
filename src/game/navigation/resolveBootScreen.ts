import { parseQaLevel } from '../progress/startLevel';

export type BootScreen = 'games' | 'playing';

/** The app opens on the Games home; `?level=N` jumps straight into play for QA. */
export function resolveBootScreen(input: { search: string }): {
  screen: BootScreen;
  level?: number;
} {
  const qa = parseQaLevel(input.search);
  if (qa !== null) return { screen: 'playing', level: qa };
  return { screen: 'games' };
}
