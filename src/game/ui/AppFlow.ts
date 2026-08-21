import type Phaser from 'phaser';
import type { AudioBus } from '../audio/AudioBus';
import { shouldAttemptAudioUnlock } from '../audio/unlock';
import { getLevelConfig } from '../config/levels';
import type { InputManager } from '../input/InputManager';
import type { ResponsiveLayoutManager } from '../layout/ResponsiveLayoutManager';
import { levelIntroCopy } from '../navigation/levelIntro';
import { levelSelectItems } from '../navigation/levelSelect';
import { resolveBootScreen } from '../navigation/resolveBootScreen';
import type { ProgressionStore } from '../progress/ProgressionStore';
import type { GameSettings } from '../progress/settings';
import { GameScene } from '../scenes/GameScene';
import { setGameTestHooks } from '../testHooks';
import type { GameOverView } from './GameOverView';
import { HomeView } from './HomeView';
import { HowToPlayView } from './HowToPlayView';
import type { HudView } from './HudView';
import { LevelIntroView } from './LevelIntroView';
import type { LevelCompleteView } from './LevelCompleteView';
import { LevelSelectView } from './LevelSelectView';
import { PauseView } from './PauseView';
import { SettingsView } from './SettingsView';

export type AppScreen =
  'home' | 'how-to-play' | 'settings' | 'level-select' | 'level-intro' | 'playing' | 'paused';

export class AppFlow {
  private screen: AppScreen = 'home';
  private pendingLevel = 1;
  private settingsReturn: 'home' | 'paused' = 'home';
  private introReturn: 'home' | 'level-select' = 'home';
  private readonly home: HomeView;
  private readonly howToPlay: HowToPlayView;
  private readonly settings: SettingsView;
  private readonly levelSelect: LevelSelectView;
  private readonly levelIntro: LevelIntroView;
  private readonly pauseView: PauseView;

  constructor(
    private readonly root: HTMLElement,
    private readonly game: Phaser.Game,
    private readonly progress: ProgressionStore,
    private readonly layout: ResponsiveLayoutManager,
    private readonly input: InputManager,
    private readonly hud: HudView,
    private readonly gameOver: GameOverView,
    private readonly levelComplete: LevelCompleteView,
    private readonly audio: AudioBus,
  ) {
    this.home = new HomeView(root);
    this.howToPlay = new HowToPlayView(root);
    this.settings = new SettingsView(root);
    this.levelSelect = new LevelSelectView(root);
    this.levelIntro = new LevelIntroView(root);
    this.pauseView = new PauseView(root);
  }

  start(): void {
    this.bind();
    this.layout.setTouchControlMode(this.progress.settings.touchControls);
    this.audio.syncSettings();
    this.publishHooks();

    const boot = resolveBootScreen({
      tutorialCompleted: this.progress.tutorialCompleted,
      search: window.location.search,
    });
    if (boot.screen === 'playing' && boot.level !== undefined) {
      this.startGameplay(boot.level);
      return;
    }
    if (boot.screen === 'how-to-play') {
      this.openHowToPlay('first-run');
      return;
    }
    this.showHome();
  }

  private bind(): void {
    this.home.onPlay(() => this.openIntro(this.progress.nextPlayLevel(), 'home'));
    this.home.onLevels(() => this.openLevels());
    this.home.onHowToPlay(() => this.openHowToPlay('menu'));
    this.home.onSettings(() => this.openSettings('home'));
    this.howToPlay.onDone(() => {
      this.progress.markTutorialCompleted();
      this.showHome();
    });
    this.levelSelect.onPick((level) => this.openIntro(level, 'level-select'));
    this.levelSelect.onBack(() => this.showHome());
    this.levelIntro.onStart(() => this.startGameplay(this.pendingLevel));
    this.levelIntro.onBack(() => {
      if (this.introReturn === 'level-select') this.openLevels();
      else this.showHome();
    });
    this.settings.onChange((patch) => this.applySettings(patch));
    this.settings.onBack(() => {
      this.settings.hide();
      if (this.settingsReturn === 'paused') {
        this.pauseView.show();
        this.setScreen('paused');
        return;
      }
      this.showHome();
    });
    this.pauseView.onResume(() => this.resumePlay());
    this.pauseView.onSettings(() => this.openSettings('paused'));
    this.pauseView.onHome(() => this.goHome());
    this.hud.onPause(() => this.pausePlay());
    this.gameOver.onHome(() => this.goHome());
    this.levelComplete.onHome(() => this.goHome());
    this.levelComplete.onLevels(() => this.goLevels());

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('orientationchange', this.onOrientationChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.root.addEventListener('pointerdown', this.unlockAudio);
    this.root.addEventListener('touchstart', this.unlockAudio, { passive: true });
    this.root.addEventListener('click', this.onUiClick);
  }

  private applySettings(patch: Partial<GameSettings>): void {
    this.progress.setSettings(patch);
    const settings = this.progress.settings;
    this.layout.setTouchControlMode(settings.touchControls);
    this.audio.syncSettings();
    this.settings.sync(settings);
    this.publishHooks();
  }

  private openHowToPlay(mode: 'first-run' | 'menu'): void {
    this.hideNav();
    this.howToPlay.show(mode);
    this.setScreen('how-to-play');
  }

  private openLevels(): void {
    this.hideNav();
    this.levelSelect.show(levelSelectItems(this.progress.highestUnlockedLevel));
    this.setScreen('level-select');
  }

  private openIntro(level: number, from: 'home' | 'level-select'): void {
    if (!this.progress.isLevelUnlocked(level)) return;
    this.pendingLevel = level;
    this.introReturn = from;
    this.hideNav();
    this.levelIntro.show(levelIntroCopy(getLevelConfig(level)));
    this.setScreen('level-intro');
  }

  private openSettings(from: 'home' | 'paused'): void {
    this.settingsReturn = from;
    this.home.hide();
    this.pauseView.hide();
    this.settings.show(this.progress.settings);
    this.setScreen('settings');
  }

  private showHome(): void {
    this.stopPlay();
    this.hideNav();
    this.home.show();
    this.setScreen('home');
  }

  private goHome(): void {
    this.showHome();
  }

  private goLevels(): void {
    this.stopPlay();
    this.openLevels();
  }

  private startGameplay(level: number): void {
    this.progress.markTutorialCompleted();
    this.hideNav();
    this.pauseView.hide();
    this.gameOver.hide();
    this.levelComplete.hide();
    this.setScreen('playing');
    this.whenAssetsReady(() => {
      this.game.registry.set('playLevel', level);
      if (this.game.scene.isActive('GameScene')) {
        this.game.scene.stop('GameScene');
      }
      this.game.scene.start('GameScene');
      this.publishHooks();
    });
  }

  private pausePlay(): void {
    const scene = this.playScene();
    if (!scene?.canPause() || scene.isPaused()) return;
    scene.setPaused(true);
    this.audio.pauseMusic();
    this.pauseView.show();
    this.setScreen('paused');
    this.publishHooks();
  }

  private resumePlay(): void {
    this.settings.hide();
    this.pauseView.hide();
    this.playScene()?.setPaused(false);
    this.audio.resumeMusic();
    this.setScreen('playing');
    this.publishHooks();
  }

  private stopPlay(): void {
    this.gameOver.hide();
    this.levelComplete.hide();
    this.pauseView.hide();
    if (this.game.scene.isActive('GameScene')) {
      this.game.scene.stop('GameScene');
    }
  }

  private hideNav(): void {
    this.home.hide();
    this.howToPlay.hide();
    this.settings.hide();
    this.levelSelect.hide();
    this.levelIntro.hide();
  }

  private setScreen(screen: AppScreen): void {
    this.screen = screen;
    this.root.dataset.screen = screen;
    this.publishHooks();
  }

  private playScene(): GameScene | null {
    if (!this.game.scene.isActive('GameScene')) return null;
    const scene = this.game.scene.getScene('GameScene');
    return scene instanceof GameScene ? scene : null;
  }

  private whenAssetsReady(callback: () => void): void {
    if (this.game.registry.get('assetsReady')) {
      callback();
      return;
    }
    this.game.events.once('assetsready', callback);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    this.unlockAudio();
    if (event.code !== 'Escape') return;
    event.preventDefault();
    if (this.screen === 'paused') {
      this.resumePlay();
      return;
    }
    this.pausePlay();
  };

  private onWindowBlur = (): void => {
    this.pausePlay();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.pausePlay();
      return;
    }
    if (shouldAttemptAudioUnlock('visibility')) this.unlockAudio();
  };

  private unlockAudio = (): void => {
    this.audio.unlock();
  };

  private onOrientationChange = (): void => {
    this.pausePlay();
  };

  private onUiClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button');
    if (!button || button.closest('.play-area')) return;
    this.audio.unlock();
    this.audio.playSfx('ui-click');
  };

  private publishHooks(): void {
    setGameTestHooks({
      ready: window.__mazeAndRabbits?.ready ?? false,
      getPlayerPosition: window.__mazeAndRabbits?.getPlayerPosition ?? (() => ({ x: 0, y: 0 })),
      getInput: () => this.input.snapshot(),
      consumeCleanPressed: () => this.input.consumeCleanPressed(),
      getScreen: () => this.screen,
      getPaused: () => this.playScene()?.isPaused() ?? this.screen === 'paused',
      getSettings: () => this.progress.settings,
      getTutorialCompleted: () => this.progress.tutorialCompleted,
      getHighestUnlocked: () => this.progress.highestUnlockedLevel,
      getAudioUnlocked: () => this.audio.isUnlocked(),
    });
  }
}
