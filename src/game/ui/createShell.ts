import heroBanner from '@/assets/banner.png';
import type { InputAction } from '../input/types';

export interface GameShell {
  root: HTMLElement;
  mazeStage: HTMLElement;
  hud: HTMLElement;
  dpad: HTMLElement;
  cleanButton: HTMLButtonElement;
}

export function createShell(target: HTMLElement): GameShell {
  target.innerHTML = `
    <div class="game-shell" id="game-shell" data-layout="desktop">
      <div class="menu-backdrop" aria-hidden="true">
        <img class="home-hero" src="${heroBanner}" alt="" />
        <div class="home-hero-veil"></div>
      </div>
      <header class="hud" id="hud">
        <button class="hud-pause" id="hud-pause" type="button" data-pause aria-label="Pause">⏸</button>
        <span class="hud-item hud-level">LV 1</span>
        <span class="hud-item hud-baskets" aria-label="Rabbits collected">🧺 0/5</span>
        <span class="hud-item hud-score">0</span>
      </header>
      <div class="play-area">
        <div class="control-cluster dpad-cluster" id="dpad-cluster">
          <div class="dpad" id="dpad">
            <button class="control-btn dpad-btn dpad-up" type="button" data-action="up" aria-label="Move up">▲</button>
            <div class="dpad-mid">
              <button class="control-btn dpad-btn" type="button" data-action="left" aria-label="Move left">◀</button>
              <button class="control-btn dpad-btn" type="button" data-action="down" aria-label="Move down">▼</button>
              <button class="control-btn dpad-btn" type="button" data-action="right" aria-label="Move right">▶</button>
            </div>
          </div>
        </div>
        <div class="maze-stage" id="maze-stage"></div>
        <div class="control-cluster clean-cluster" id="clean-cluster">
          <button class="clean-btn" id="clean-btn" type="button" data-action="clean" aria-label="Clean">
            <span class="clean-towel" aria-hidden="true"></span>
            <span class="clean-label">CLEAN</span>
          </button>
        </div>
      </div>
      <div class="game-over" id="game-over" hidden aria-hidden="true" role="dialog" aria-labelledby="game-over-title">
        <div class="game-over-card">
          <div class="game-over-ears" aria-hidden="true">
            <span class="game-over-ear"></span>
            <span class="game-over-ear"></span>
          </div>
          <h1 class="game-over-title" id="game-over-title">GAME OVER</h1>
          <p class="game-over-copy">You caught a rabbit<br />with two black ears!</p>
          <dl class="game-over-stats">
            <div><dt>Level:</dt><dd data-game-over-level>1</dd></div>
            <div><dt>Rabbits rescued:</dt><dd data-game-over-rescued>0 / 5</dd></div>
            <div><dt>Score:</dt><dd data-game-over-score>0</dd></div>
          </dl>
          <div class="game-over-actions">
            <button class="game-over-retry" type="button" data-retry>RETRY</button>
            <button class="game-over-home" type="button" data-home>HOME</button>
          </div>
        </div>
      </div>
      <div class="game-over level-complete" id="level-complete" hidden aria-hidden="true" role="dialog" aria-labelledby="level-complete-title">
        <div class="game-over-card">
          <h1 class="game-over-title" id="level-complete-title" data-complete-title>LEVEL 1 COMPLETE</h1>
          <p class="game-over-copy" data-complete-copy>The next meadow is open.</p>
          <dl class="game-over-stats">
            <div><dt>Level:</dt><dd data-complete-level>1</dd></div>
            <div><dt data-complete-rescued-label>Rabbits rescued:</dt><dd data-complete-rescued>0 / 5</dd></div>
            <div><dt data-complete-score-label>Score:</dt><dd data-complete-score>0</dd></div>
            <div data-complete-time-row hidden><dt>Best Time:</dt><dd data-complete-time>—</dd></div>
          </dl>
          <div class="game-over-actions">
            <button class="game-over-retry level-complete-next" type="button" data-complete-primary>NEXT LEVEL</button>
            <button class="game-over-home" type="button" data-complete-levels hidden>LEVEL SELECT</button>
            <button class="game-over-home" type="button" data-complete-home>HOME</button>
          </div>
        </div>
      </div>
      <div class="nav-screen" id="home-screen" hidden aria-hidden="true">
        <button class="profile-chip" type="button" data-home-profile aria-label="Change player">
          <span class="profile-chip-label">Playing as</span>
          <span class="profile-chip-name" data-home-profile-name>Player 1</span>
          <span class="profile-chip-action" aria-hidden="true">CHANGE</span>
        </button>
        <button class="profile-chip board-back-chip" type="button" data-home-games aria-label="Back to all games">
          <span class="profile-chip-name">◀ GAMES</span>
        </button>
        <div class="nav-card home-card">
          <h1 class="home-title" id="home-title">
            <span class="home-ears" aria-hidden="true"></span>
            <span>MAZE</span>
            <span>AND</span>
            <span>RABBITS</span>
          </h1>
          <div class="home-actions">
            <button class="nav-btn nav-btn-primary" type="button" data-home-play>PLAY</button>
            <div class="home-secondary">
              <button class="nav-btn" type="button" data-home-levels>LEVELS</button>
              <button class="nav-btn" type="button" data-home-leaderboard>LEADERBOARD</button>
              <button class="nav-btn" type="button" data-home-howto>HOW TO PLAY</button>
              <button class="nav-btn" type="button" data-home-settings>SETTINGS</button>
            </div>
          </div>
        </div>
      </div>
      <div class="nav-screen" id="players-screen" hidden aria-hidden="true">
        <div class="nav-card">
          <h1 class="nav-title">PLAYERS</h1>
          <p class="nav-copy players-hint">Each player keeps their own levels and scores on this device.</p>
          <ul class="player-list" data-player-list></ul>
          <form class="player-add" data-player-add novalidate>
            <input class="player-input" type="text" data-player-new-name maxlength="16" placeholder="New player name" aria-label="New player name" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" />
            <button class="nav-btn nav-btn-primary player-add-btn" type="submit">ADD</button>
          </form>
          <p class="player-error" data-player-error role="alert" hidden></p>
          <div class="nav-actions">
            <button class="nav-btn" type="button" data-players-back>BACK</button>
          </div>
        </div>
      </div>
      <div class="nav-screen" id="leaderboard-screen" hidden aria-hidden="true">
        <div class="nav-card">
          <h1 class="nav-title">LEADERBOARD</h1>
          <p class="nav-kicker" data-leaderboard-game>MAZE AND RABBITS</p>
          <table class="leaderboard-table" data-leaderboard-table>
            <thead><tr data-leaderboard-head></tr></thead>
            <tbody data-leaderboard-rows></tbody>
          </table>
          <p class="nav-copy leaderboard-empty" data-leaderboard-empty hidden>No scores yet. Finish a level to get on the board!</p>
          <div class="nav-actions">
            <button class="nav-btn" type="button" data-leaderboard-back>BACK</button>
          </div>
        </div>
      </div>
      <div class="nav-screen" id="how-to-play" hidden aria-hidden="true">
        <div class="nav-card">
          <p class="nav-kicker" data-howto-step>1 / 3</p>
          <h1 class="nav-title">HOW TO PLAY</h1>
          <p class="nav-copy" data-howto-copy></p>
          <div class="nav-actions">
            <button class="nav-btn nav-btn-primary" type="button" data-howto-next>NEXT</button>
            <button class="nav-btn" type="button" data-howto-skip>SKIP</button>
            <button class="nav-btn" type="button" data-howto-back hidden>BACK</button>
          </div>
        </div>
      </div>
      <div class="nav-screen" id="level-select" hidden aria-hidden="true">
        <div class="nav-card">
          <h1 class="nav-title">LEVELS</h1>
          <div class="level-grid" data-level-grid></div>
          <div class="nav-actions">
            <button class="nav-btn" type="button" data-levels-back>BACK</button>
          </div>
        </div>
      </div>
      <div class="nav-screen" id="level-intro" hidden aria-hidden="true">
        <div class="nav-card">
          <h1 class="nav-title" data-intro-title>LEVEL 1</h1>
          <p class="nav-copy" data-intro-goal>Rescue 5 rabbits</p>
          <p class="nav-warning" data-intro-warning hidden></p>
          <div class="nav-actions">
            <button class="nav-btn nav-btn-primary" type="button" data-intro-start>START</button>
            <button class="nav-btn" type="button" data-intro-back>BACK</button>
          </div>
        </div>
      </div>
      <div class="nav-screen" id="settings-screen" hidden aria-hidden="true">
        <div class="nav-card">
          <h1 class="nav-title">SETTINGS</h1>
          <div class="settings-list">
            <div class="settings-row">
              <span>Music</span>
              <div class="settings-options" data-setting="music">
                <button type="button" data-value="on">ON</button>
                <button type="button" data-value="off">OFF</button>
              </div>
            </div>
            <div class="settings-row">
              <span>Sound Effects</span>
              <div class="settings-options" data-setting="soundEffects">
                <button type="button" data-value="on">ON</button>
                <button type="button" data-value="off">OFF</button>
              </div>
            </div>
            <div class="settings-row">
              <span>Haptics</span>
              <div class="settings-options" data-setting="haptics">
                <button type="button" data-value="on">ON</button>
                <button type="button" data-value="off">OFF</button>
              </div>
            </div>
            <div class="settings-row">
              <span>Show Touch Controls</span>
              <div class="settings-options" data-setting="touchControls">
                <button type="button" data-value="auto">AUTO</button>
                <button type="button" data-value="on">ON</button>
                <button type="button" data-value="off">OFF</button>
              </div>
            </div>
          </div>
          <div class="nav-actions">
            <button class="nav-btn" type="button" data-settings-back>BACK</button>
          </div>
        </div>
      </div>
      <div class="nav-screen pause-screen" id="pause-overlay" hidden aria-hidden="true">
        <div class="nav-card">
          <h1 class="nav-title">PAUSED</h1>
          <div class="nav-actions">
            <button class="nav-btn nav-btn-primary" type="button" data-pause-resume>RESUME</button>
            <button class="nav-btn" type="button" data-pause-settings>SETTINGS</button>
            <button class="nav-btn" type="button" data-pause-home>HOME</button>
          </div>
        </div>
      </div>
    </div>
  `;

  return {
    root: target.querySelector('#game-shell') as HTMLElement,
    mazeStage: target.querySelector('#maze-stage') as HTMLElement,
    hud: target.querySelector('#hud') as HTMLElement,
    dpad: target.querySelector('#dpad') as HTMLElement,
    cleanButton: target.querySelector('#clean-btn') as HTMLButtonElement,
  };
}

export function bindHoldButton(
  button: HTMLElement,
  action: InputAction,
  onPress: (action: InputAction) => void,
  onRelease: (action: InputAction) => void,
): void {
  const release = (event: PointerEvent) => {
    if (button.hasPointerCapture(event.pointerId)) {
      button.releasePointerCapture(event.pointerId);
    }
    button.classList.remove('is-held');
    onRelease(action);
  };

  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.classList.add('is-held');
    onPress(action);
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or unsupported pointer ids should still register the press.
    }
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
}
