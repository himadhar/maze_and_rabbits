import { parseQaLevel } from '../progress/startLevel';

export type BootScreen = 'home' | 'how-to-play' | 'playing';

export function resolveBootScreen(input: { tutorialCompleted: boolean; search: string }): {
  screen: BootScreen;
  level?: number;
} {
  const qa = parseQaLevel(input.search);
  if (qa !== null) return { screen: 'playing', level: qa };
  if (!input.tutorialCompleted) return { screen: 'how-to-play' };
  return { screen: 'home' };
}
