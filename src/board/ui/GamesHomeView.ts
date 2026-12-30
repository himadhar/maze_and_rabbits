import type { GameDescriptor, LeaderboardStat } from '../games';

export interface GameCardData {
  game: GameDescriptor;
  stats: LeaderboardStat[];
  /** False until the player has played this game; the card then invites them in instead. */
  played: boolean;
}

/**
 * The board's landing page: one card per game with the active player's stats.
 * Builds its own DOM so it does not depend on any one game's shell markup.
 */
export class GamesHomeView {
  readonly element: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly profileName: HTMLElement;
  private openHandler: ((gameId: string) => void) | null = null;
  private profileHandler: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'games-home';
    this.element.id = 'games-screen';
    this.element.hidden = true;
    this.element.setAttribute('aria-hidden', 'true');
    this.element.innerHTML = `
      <div class="games-home-inner">
        <header class="games-header">
          <div class="games-sign">
            <span class="games-sign-ears" aria-hidden="true"></span>
            <h1 class="games-title">GAMES</h1>
          </div>
          <button class="profile-chip games-profile" type="button" data-games-profile aria-label="Change player">
            <span class="profile-chip-label">Playing as</span>
            <span class="profile-chip-name" data-games-profile-name>Player 1</span>
            <span class="profile-chip-action" aria-hidden="true">CHANGE</span>
          </button>
        </header>
        <p class="games-subtitle">Pick a game to play</p>
        <ul class="games-grid" data-games-grid></ul>
      </div>
    `;
    this.grid = this.element.querySelector('[data-games-grid]') as HTMLElement;
    this.profileName = this.element.querySelector('[data-games-profile-name]') as HTMLElement;
    this.element
      .querySelector('[data-games-profile]')
      ?.addEventListener('click', () => this.profileHandler?.());
    this.grid.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const card = target.closest<HTMLElement>('[data-game-id]');
      if (card?.dataset.gameId) this.openHandler?.(card.dataset.gameId);
    });
    root.append(this.element);
  }

  onOpen(handler: (gameId: string) => void): void {
    this.openHandler = handler;
  }

  onProfile(handler: () => void): void {
    this.profileHandler = handler;
  }

  show(profileName: string, cards: GameCardData[]): void {
    this.profileName.textContent = profileName;
    this.grid.replaceChildren(...cards.map(renderCard), renderComingSoon());
    this.element.hidden = false;
    this.element.setAttribute('aria-hidden', 'false');
  }

  hide(): void {
    this.element.hidden = true;
    this.element.setAttribute('aria-hidden', 'true');
  }
}

function renderCard({ game, stats, played }: GameCardData): HTMLElement {
  const item = document.createElement('li');
  const card = document.createElement('button');
  card.type = 'button';
  card.className = played ? 'game-card' : 'game-card is-new';
  card.dataset.gameId = game.id;
  card.setAttribute('aria-label', `Play ${game.title}`);

  const art = document.createElement('div');
  art.className = 'game-card-art';
  if (game.art) {
    const img = document.createElement('img');
    img.src = game.art;
    img.alt = '';
    img.loading = 'lazy';
    art.append(img);
  }
  if (!played) {
    const ribbon = document.createElement('span');
    ribbon.className = 'game-card-ribbon';
    ribbon.textContent = 'NEW';
    art.append(ribbon);
  }

  const body = document.createElement('div');
  body.className = 'game-card-body';
  const title = document.createElement('h2');
  title.className = 'game-card-title';
  title.textContent = game.title;
  const tagline = document.createElement('p');
  tagline.className = 'game-card-tagline';
  tagline.textContent = game.tagline;

  const list = document.createElement(played ? 'dl' : 'p');
  list.className = played ? 'game-card-stats' : 'game-card-invite';
  if (!played) list.textContent = game.invite ?? 'No scores yet. Be the first on the board!';
  for (const stat of played ? stats : []) {
    const row = document.createElement('div');
    row.className = 'game-card-stat';
    const value = document.createElement('dd');
    value.textContent = stat.value;
    const label = document.createElement('dt');
    label.textContent = stat.label;
    row.append(label, value);
    list.append(row);
  }

  const play = document.createElement('span');
  play.className = 'game-card-play';
  play.setAttribute('aria-hidden', 'true');
  play.textContent = played ? 'PLAY' : 'PLAY NOW ▶';

  body.append(title, tagline, list, play);
  card.append(art, body);
  item.append(card);
  return item;
}

function renderComingSoon(): HTMLElement {
  const item = document.createElement('li');
  item.className = 'game-card game-card-soon';
  item.innerHTML = `
    <span class="game-card-soon-icon" aria-hidden="true">🌱</span>
    <span class="game-card-soon-title">More games sprouting soon</span>
  `;
  return item;
}
