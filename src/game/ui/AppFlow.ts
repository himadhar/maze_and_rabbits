import type Phaser from 'phaser';
import { GAMES } from '../../board/catalog';
import { hasPlayed, type BoardGameApp } from '../../board/games';
import { buildLeaderboard } from '../../board/leaderboard';
import type { ProfileStore } from '../../board/profiles';
import { GamesHomeView } from '../../board/ui/GamesHomeView';
import { MAZE_AND_RABBITS } from '../boardEntry';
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
import { LeaderboardView } from './LeaderboardView';
import { LevelSelectView } from './LevelSelectView';
import { PauseView } from './PauseView';
import { PlayersView } from './PlayersView';
import { SettingsView } from './SettingsView';

export type AppScreen =
  | 'games'
  | 'game-app'
  | 'home'
  | 'how-to-play'
  | 'settings'
  | 'level-select'
  | 'level-intro'
  | 'players'
  | 'leaderboard'
  | 'playing'
  | 'paused';

export class AppFlow {
  private screen: AppScreen = 'home';
  private pendingLevel = 1;
  private settingsReturn: 'home' | 'paused' = 'home';
  private introReturn: 'home' | 'level-select' = 'home';
  private playersReturn: 'games' | 'home' = 'home';
  private readonly games: GamesHomeView;
  private readonly home: HomeView;
  private readonly howToPlay: HowToPlayView;
  private readonly settings: SettingsView;
  private readonly levelSelect: LevelSelectView;
  private readonly levelIntro: LevelIntroView;
  private readonly pauseView: PauseView;
  private readonly players: PlayersView;
  private readonly leaderboard: LeaderboardView;

  constructor(
    private readonly root: HTMLElement,
    private readonly game: Phaser.Game,
    private readonly progress: ProgressionStore,
    private readonly profiles: ProfileStore,
    private readonly layout: ResponsiveLayoutManager,
    private readonly input: InputManager,
    private readonly hud: HudView,
    private readonly gameOver: GameOverView,
    private readonly levelComplete: LevelCompleteView,
    private readonly audio: AudioBus,
    /** Other games on the board, keyed by game id. Maze and Rabbits is driven by this class. */
    private readonly apps: ReadonlyMap<string, BoardGameApp> = new Map(),
  ) {
    this.games = new GamesHomeView(root);
    this.home = new HomeView(root);
    this.howToPlay = new HowToPlayView(root);
    this.settings = new SettingsView(root);
    this.levelSelect = new LevelSelectView(root);
    this.levelIntro = new LevelIntroView(root);
    this.pauseView = new PauseView(root);
    this.players = new PlayersView(root);
    this.leaderboard = new LeaderboardView(root);
  }

  start(): void {
    this.bind();
    this.layout.setTouchControlMode(this.progress.settings.touchControls);
    this.audio.syncSettings();
    this.publishHooks();

    const boot = resolveBootScreen({ search: window.location.search });
    if (boot.screen === 'playing' && boot.level !== undefined) {
      this.startGameplay(boot.level);
      return;
    }
    this.showGames();
  }

  private bind(): void {
    this.games.onOpen((gameId) => {
      if (gameId === MAZE_AND_RABBITS.id) this.enterGame();
      else this.openApp(gameId);
    });
    for (const app of this.apps.values()) app.onExit(() => this.showGames());
    this.games.onProfile(() => this.openPlayers('games'));
    this.home.onGames(() => this.showGames());
    this.home.onPlay(() => this.openIntro(this.progress.nextPlayLevel(), 'home'));
    this.home.onLevels(() => this.openLevels());
    this.home.onHowToPlay(() => this.openHowToPlay('menu'));
    this.home.onSettings(() => this.openSettings('home'));
    this.home.onProfile(() => this.openPlayers('home'));
    this.home.onLeaderboard(() => this.openLeaderboard());
    this.leaderboard.onBack(() => this.showHome());
    this.players.bind({
      validate: (name, exceptId) => this.profiles.validateName(name, exceptId),
      pick: (id) => {
        this.switchProfile(id);
        this.enterAsProfile();
      },
      create: (name) => {
        const profile = this.profiles.create(name);
        this.switchProfile(profile.id);
        this.enterAsProfile();
      },
      rename: (id, name) => {
        this.profiles.rename(id, name);
        this.refreshPlayers();
      },
      remove: (id) => {
        const wasActive = this.profiles.active.id === id;
        this.profiles.remove(id);
        if (wasActive) this.switchProfile(this.profiles.active.id);
        this.refreshPlayers();
      },
      back: () => this.leavePlayers(),
    });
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
    this.root.addEventListener('touchstart', this.unlockAudio, {
      passive: true,
    });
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

  /** Load another player's save. Settings are per device, so they stay as they are. */
  private switchProfile(id: string): void {
    this.profiles.setActive(id);
    this.progress.useStorage(this.profiles.gameStorage(MAZE_AND_RABBITS.id));
    this.home.setProfileName(this.profiles.active.name);
    this.publishHooks();
  }

  /** After picking a player, go back to where the Players screen was opened from. */
  private enterAsProfile(): void {
    if (this.playersReturn === 'games') this.showGames();
    else this.enterGame();
  }

  private leavePlayers(): void {
    if (this.playersReturn === 'games') this.showGames();
    else this.showHome();
  }

  /** New players see How to Play once (it's tracked per player); others go straight Home. */
  private enterGame(): void {
    if (this.progress.tutorialCompleted) this.showHome();
    else this.openHowToPlay('first-run');
  }

  private showGames(): void {
    this.stopPlay();
    this.hideNav();
    this.games.show(
      this.profiles.active.name,
      GAMES.map((game) => {
        const storage = this.profiles.gameStorage(game.id);
        return {
          game,
          stats: game.cardStats(storage),
          played: hasPlayed(game, storage),
        };
      }),
    );
    this.setScreen('games');
  }

  private openApp(gameId: string): void {
    const app = this.apps.get(gameId);
    if (!app) return;
    this.hideNav();
    app.open();
    this.setScreen('game-app');
  }

  private openPlayers(from: 'games' | 'home'): void {
    this.playersReturn = from;
    this.hideNav();
    this.players.show(this.profiles.profiles, this.profiles.active.id);
    this.setScreen('players');
  }

  private refreshPlayers(): void {
    this.players.update(this.profiles.profiles, this.profiles.active.id);
    this.home.setProfileName(this.profiles.active.name);
    this.publishHooks();
  }

  private openLeaderboard(): void {
    this.hideNav();
    this.leaderboard.show(MAZE_AND_RABBITS, buildLeaderboard(this.profiles, MAZE_AND_RABBITS));
    this.setScreen('leaderboard');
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
    this.home.setProfileName(this.profiles.active.name);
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
    for (const app of this.apps.values()) app.close();
    this.games.hide();
    this.home.hide();
    this.howToPlay.hide();
    this.settings.hide();
    this.levelSelect.hide();
    this.levelIntro.hide();
    this.players.hide();
    this.leaderboard.hide();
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
    if (!button || button.closest('.play-area, [data-quiet]')) return;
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
      getProfile: () => this.profiles.active,
      getProfiles: () => this.profiles.profiles.map((profile) => profile.name),
    });
  }
}
