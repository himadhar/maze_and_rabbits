import './styles/game.css';
import { AudioBus } from './game/audio/AudioBus';
import { createBrowserAudioBackend } from './game/audio/createBackend';
import { PROGRESS_STORAGE_KEY } from './game/config/constants';
import { createGame } from './game/createGame';
import { InputManager } from './game/input/InputManager';
import { ResponsiveLayoutManager } from './game/layout/ResponsiveLayoutManager';
import { ProgressionStore, type KeyValueStore } from './game/progress/ProgressionStore';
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
const progress = new ProgressionStore(browserStorage());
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
  layout,
  input,
  hudView,
  gameOverView,
  levelCompleteView,
  audio,
).start();

function browserStorage(): KeyValueStore {
  try {
    const storage = window.localStorage;
    storage.getItem(PROGRESS_STORAGE_KEY);
    return storage;
  } catch {
    const data = new Map<string, string>();
    return {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        data.set(key, value);
      },
    };
  }
}
