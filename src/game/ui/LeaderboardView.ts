import type { GameDescriptor } from '../../board/games';
import type { LeaderboardRow } from '../../board/leaderboard';
import { setOverlayVisible } from './overlay';

export class LeaderboardView {
  private readonly overlay: HTMLElement | null;
  private backHandler: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#leaderboard-screen');
    this.overlay?.querySelector('[data-leaderboard-back]')?.addEventListener('click', () => {
      this.backHandler?.();
    });
  }

  onBack(handler: () => void): void {
    this.backHandler = handler;
  }

  show(game: GameDescriptor, rows: LeaderboardRow[]): void {
    this.render(game, rows);
    setOverlayVisible(this.overlay, true);
  }

  hide(): void {
    setOverlayVisible(this.overlay, false);
  }

  private render(game: GameDescriptor, rows: LeaderboardRow[]): void {
    const title = this.overlay?.querySelector('[data-leaderboard-game]');
    if (title) title.textContent = game.title.toUpperCase();

    const head = this.overlay?.querySelector('[data-leaderboard-head]');
    head?.replaceChildren(
      ...['#', 'Player', 'Best', ...game.statLabels].map((label) => cell('th', label)),
    );

    const body = this.overlay?.querySelector('[data-leaderboard-rows]');
    body?.replaceChildren(
      ...rows.map((row) => {
        const tr = document.createElement('tr');
        tr.dataset.profileId = row.profileId;
        tr.classList.toggle('is-active', row.isActive);
        tr.append(
          cell('td', row.rank <= 3 ? ['🥇', '🥈', '🥉'][row.rank - 1] : String(row.rank)),
          cell('td', row.name),
          cell('td', row.score.toLocaleString()),
          ...row.stats.map((stat) => cell('td', stat.value)),
        );
        return tr;
      }),
    );

    const table = this.overlay?.querySelector<HTMLElement>('[data-leaderboard-table]');
    const empty = this.overlay?.querySelector<HTMLElement>('[data-leaderboard-empty]');
    if (table) table.hidden = rows.length === 0;
    if (empty) empty.hidden = rows.length > 0;
  }
}

function cell(tag: 'td' | 'th', text: string): HTMLElement {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
