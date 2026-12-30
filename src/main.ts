import './styles/game.css';
import './styles/board.css';
import './styles/snake.css';
import './styles/timed.css';
import './styles/gopher.css';
import './styles/hen.css';
import './styles/dressup.css';
import type { BoardGameApp } from './board/games';
import { AudioBus } from './game/audio/AudioBus';
import { createBrowserAudioBackend } from './game/audio/createBackend';
import { ProfileStore } from './board/profiles';
import { browserBoardStorage } from './board/storage';
import { MAZE_AND_RABBITS } from './game/boardEntry';
import { PROGRESS_STORAGE_KEY } from './game/config/constants';
import { createGame } from './game/createGame';
import { InputManager } from './game/input/InputManager';
import { ResponsiveLayoutManager } from './game/layout/ResponsiveLayoutManager';
import { ProgressionStore } from './game/progress/ProgressionStore';
import { AppFlow } from './game/ui/AppFlow';
import { createShell } from './game/ui/createShell';
import { GameOverView } from './game/ui/GameOverView';
import { HudView } from './game/ui/HudView';
import { LevelCompleteView } from './game/ui/LevelCompleteView';
import { DRESS_UP } from './dressup/boardEntry';
import { DressUpApp } from './dressup/DressUpApp';
import { GOPHER_WHACK } from './gopher/boardEntry';
import { WhackApp } from './gopher/WhackApp';
import { HEN_CATCH } from './hen/boardEntry';
import { HenApp } from './hen/HenApp';
import { GARDEN_SNAKE } from './snake/boardEntry';
import { SnakeApp } from './snake/SnakeApp';
import { TouchControls } from './game/ui/TouchControls';

const app = document.querySelector('#app');

if (!(app instanceof HTMLElement)) {
  throw new Error('Missing #app root');
}

const shell = createShell(app);
const input = new InputManager();
input.bindKeyboard(window);
new TouchControls(shell.root, input).bind();

const hudView = new HudView(shell.hud);
const gameOverView = new GameOverView(shell.root);
const levelCompleteView = new LevelCompleteView(shell.root);
// Saves from before profiles existed move into the first profile ("Player 1") once.
const profiles = new ProfileStore(browserBoardStorage(), {
  legacy: [{ gameId: MAZE_AND_RABBITS.id, key: PROGRESS_STORAGE_KEY }],
});
const progress = new ProgressionStore(
  profiles.gameStorage(MAZE_AND_RABBITS.id),
  profiles.deviceStorage(MAZE_AND_RABBITS.id),
);
const audio = new AudioBus(() => progress.settings, createBrowserAudioBackend());
const game = createGame(
  shell.mazeStage,
  input,
  hudView,
  gameOverView,
  levelCompleteView,
  progress,
  audio,
);
const layout = new ResponsiveLayoutManager(
  shell.root,
  shell.mazeStage,
  game,
  progress.settings.touchControls,
);
layout.start();
const snake = new SnakeApp(shell.root, {
  storage: () => profiles.gameStorage(GARDEN_SNAKE.id),
  device: profiles.deviceStorage(GARDEN_SNAKE.id),
  // Reuses the farm sound set; it already honours the device's sound and haptics settings.
  sounds: {
    eat: () => {
      audio.playSfx('collect');
      audio.haptic('collect');
    },
    bonusSpawn: () => audio.playSfx('spawn'),
    bonusEat: () => {
      audio.playSfx('clean');
      audio.haptic('clean');
    },
    die: () => {
      audio.playSfx('game-over');
      audio.haptic('danger');
    },
  },
});
const gopher = new WhackApp(shell.root, {
  storage: () => profiles.gameStorage(GOPHER_WHACK.id),
  // Soft cues only: never 'danger', 'warning' or 'game-over' in this calm game.
  sounds: {
    bonk: () => {
      audio.playSfx('collect');
      audio.haptic('collect');
    },
    hatBonk: () => {
      audio.playSfx('clean');
      audio.haptic('clean');
    },
    rabbit: () => audio.playSfx('ui-click'),
    streak: () => audio.playSfx('spawn'),
    finish: () => audio.playSfx('level-complete'),
  },
});
const hen = new HenApp(shell.root, {
  storage: () => profiles.gameStorage(HEN_CATCH.id),
  // Soft cues only: never 'danger', 'warning' or 'game-over' in this calm game.
  sounds: {
    cluck: () => audio.playSfx('spawn'),
    catch: () => {
      audio.playSfx('collect');
      audio.haptic('collect');
    },
    golden: () => {
      audio.playSfx('clean');
      audio.haptic('clean');
    },
    rotten: () => audio.playSfx('ui-click'),
    finish: () => audio.playSfx('level-complete'),
  },
});
const dressUp = new DressUpApp(shell.root, {
  storage: () => profiles.gameStorage(DRESS_UP.id),
  // Soft cues only: never 'danger', 'warning' or 'game-over' in this calm game.
  sounds: {
    pick: () => audio.playSfx('ui-click'),
    snap: () => {
      audio.playSfx('collect');
      audio.haptic('collect');
    },
    off: () => audio.playSfx('ui-click'),
    surprise: () => audio.playSfx('spawn'),
    tada: () => audio.playSfx('level-complete'),
  },
});
new AppFlow(
  shell.root,
  game,
  progress,
  profiles,
  layout,
  input,
  hudView,
  gameOverView,
  levelCompleteView,
  audio,
  new Map<string, BoardGameApp>([
    [GARDEN_SNAKE.id, snake],
    [GOPHER_WHACK.id, gopher],
    [HEN_CATCH.id, hen],
    [DRESS_UP.id, dressUp],
  ]),
).start();
