import './styles/game.css';
import './styles/board.css';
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
).start();
