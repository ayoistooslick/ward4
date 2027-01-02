/**
 * Ward 4 game controller.
 *
 * Owns the authoritative GameState, wires it to the Phaser ward scene, the DOM
 * UI, audio, LocalStorage persistence, browser lifecycle events, connectivity
 * gating and the keyboard. Phaser's update loop calls `frame(deltaMs)`.
 */

import Phaser from 'phaser';
import { WardScene } from './ward/WardScene.ts';
import { Ui, type ModalName, type UiActions } from './ui/Ui.ts';
import { AudioEngine } from './audio/AudioEngine.ts';
import { loadAudioSettings, saveAudioSettings, type AudioSettings } from './settings.ts';
import { ConnectivityMonitor } from './connectivity.ts';
import {
  SHIFT_DURATION,
  beginShift,
  continueFromResult,
  newGame,
  retryRun,
  selectBed,
  setPaused,
  startRun,
  toTitle,
  updateGame,
  type GameEvent,
  type GameState,
} from './sim/engine.ts';
import { clearSavedState, loadState, saveState, storageAvailable } from './persistence.ts';
import { BED_IDS, type BedId } from './ward/layout.ts';

export class Controller {
  private state: GameState = newGame();
  private readonly ui: Ui;
  private readonly audio: AudioEngine;
  private audioSettings: AudioSettings;
  private readonly connectivity = new ConnectivityMonitor();
  private scene: WardScene | null = null;
  private game: Phaser.Game | null = null;

  private ready = false;
  private storageOk = true;
  private storageWarned = false;
  private restored = false;
  private restoredPauseShown = false;
  private restoreError: string | null = null;
  private offline = false;
  private visible = true;
  private soundReturn: 'pause' | null = null;
  private pendingStorageStart: (() => void) | null = null;
  private focusBed: BedId | null = null;
  private lastNursePos = { x: 0, y: 0 };
  private walkSoundAcc = 0;
  private checkpointTimer: number | null = null;

  constructor() {
    this.audioSettings = loadAudioSettings();
    this.audio = new AudioEngine(this.audioSettings);
    this.storageOk = storageAvailable();

    const loaded = loadState();
    if (loaded.ok) {
      this.state = loaded.state;
      if (this.state.phase !== 'title') {
        this.restored = true;
        this.state.paused = this.state.phase === 'active' || this.state.phase === 'preshift';
      }
    } else {
      this.state = newGame();
      if (loaded.reason === 'corrupt' || loaded.reason === 'version') {
        this.restoreError =
          loaded.reason === 'version'
            ? 'The saved session was made by a different version of Ward 4 and cannot be loaded safely.'
            : 'The saved session was damaged and could not be read safely.';
      }
    }

    this.ui = new Ui(this.makeActions());
    this.ui.setAudioSettings(this.audioSettings);
    const artBase = import.meta.env.BASE_URL || './';
    this.ui.setTitleArt(`${artBase}assets/art/nurse.png`, `${artBase}assets/art/ward.png`);

    this.fitStage();
    window.addEventListener('resize', () => this.fitStage());
    window.addEventListener('orientationchange', () => this.fitStage());
    window.visualViewport?.addEventListener('resize', () => this.fitStage());
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('beforeunload', this.onPageHide);
    window.addEventListener('keydown', this.onKeyDown);

    this.connectivity.onChange((online) => this.onConnectivity(online));
    this.connectivity.start();

    this.createGame();
    this.checkpointTimer = window.setInterval(() => this.checkpoint(), 250);
    void this.checkpointTimer;

    (window as unknown as { __WARD4__: unknown }).__WARD4__ = {
      ready: () => this.ready,
      getState: () => JSON.parse(JSON.stringify(this.state)) as GameState,
      getScene: () => this.scene?.getSceneDebug() ?? null,
      getAudio: () => this.audio.getDebug(),
      getUi: () => ({
        modal: this.ui.modalName,
        offline: this.offline,
        restored: this.restored,
        restoreError: this.restoreError,
        focusBed: this.focusBed,
        storageOk: this.storageOk,
        audio: { ...this.audioSettings },
      }),
      select: (bed: BedId) => this.onBedSelected(bed),
      actions: {
        startNewRun: () => this.startNewRun(),
        beginShift: () => this.beginShiftAction(),
        requestPause: () => this.requestPause(),
        resume: () => this.resume(),
        restartRun: () => this.restartRun(),
        retryRun: () => this.retryRun(),
        continueNext: () => this.continueNext(),
        playAgain: () => this.playAgain(),
        requestReturnTitle: () => this.requestReturnTitle(),
        confirmYes: () => this.confirmYes(),
        confirmNo: () => this.confirmNo(),
        closeModal: () => this.closeModalAction(),
        openSound: (from: 'title' | 'pause' | 'hud') => this.openSound(from),
        openControls: () => this.ui.openModal('controls'),
        storageOk: () => this.storageOkAction(),
        storageCancel: () => this.storageCancelAction(),
        restoreAck: () => this.restoreAck(),
        restartApp: () => window.location.reload(),
        saveNow: () => this.saveNow(),
      },
    };
  }

  private makeActions(): UiActions {
    return {
      startNewRun: () => this.startNewRun(),
      beginShift: () => this.beginShiftAction(),
      requestPause: () => this.requestPause(),
      resume: () => this.resume(),
      openSound: (from) => this.openSound(from),
      openControls: () => {
        this.audio.unlock();
        this.audio.play('ui');
        this.ui.openModal('controls');
      },
      closeModal: () => this.closeModalAction(),
      requestReturnTitle: () => this.requestReturnTitle(),
      restartRun: () => this.restartRun(),
      retryRun: () => this.retryRun(),
      continueNext: () => this.continueNext(),
      playAgain: () => this.playAgain(),
      confirmYes: () => this.confirmYes(),
      confirmNo: () => this.confirmNo(),
      restoreAck: () => this.restoreAck(),
      storageOk: () => this.storageOkAction(),
      storageCancel: () => this.storageCancelAction(),
      audioChanged: (s) => this.audioChanged(s),
    };
  }

  private createGame(): void {
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      width: 1280,
      height: 720,
      backgroundColor: '#dbe6f3',
      scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER, width: 1280, height: 720 },
      scene: [WardScene],
      render: { antialias: true, roundPixels: false },
      audio: { noAudio: true },
      banner: false,
    });
    this.game.registry.set('controller', this);
    this.game.events.on('ward-ready', (scene: WardScene) => this.attachScene(scene));
  }

  attachScene(scene: WardScene): void {
    if (this.scene === scene && this.ready) return;
    this.scene = scene;
    scene.setCallbacks({
      bedSelected: (bed) => this.onBedSelected(bed),
      bedHover: () => undefined,
    });
    this.ready = true;
    this.ui.hideBoot();
    this.refresh();
  }

  // ── Stage scaling ────────────────────────────────────────────────────────
  fitStage(): void {
    const stage = document.getElementById('stage');
    if (!stage) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = Math.min(vw / 1280, vh / 720);
    const x = Math.round((vw - 1280 * scale) / 2);
    const y = Math.round((vh - 720 * scale) / 2);
    stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }

  // ── Rendering refresh ────────────────────────────────────────────────────
  private refresh(): void {
    const phase = this.state.phase;
    if ((document.activeElement as HTMLElement | null)?.blur) (document.activeElement as HTMLElement).blur();
    this.ui.setOffline(this.offline);

    if (this.restoreError) {
      this.focusBed = null;
      this.ui.showPhase('title');
      this.ui.setHint(null);
      this.ui.setRestoreError(this.restoreError);
      this.syncWard(0, false);
      return;
    }

    this.ui.clearToast();
    this.ui.showPhase(phase);
    this.focusBed = null;

    if (phase === 'title') {
      this.ui.setHint(null);
    } else if (phase === 'preshift') {
      this.ui.renderPreshift(this.state.round);
      this.ui.setHud(this.state.round, SHIFT_DURATION, 'preshift');
      this.ui.setHint(null);
    } else if (phase === 'active') {
      this.ui.setHud(this.state.round, this.state.shift?.timeLeft ?? SHIFT_DURATION, 'active');
    } else if (phase === 'result') {
      this.ui.setHint(null);
      const result = this.state.shift?.result;
      if (result) this.ui.showResult(this.state.round, result);
    } else if (phase === 'ending') {
      this.ui.setHint(null);
      this.ui.openModal('ending');
    }

    if (this.offline) {
      this.ui.closeModal();
      this.ui.setOffline(true);
    } else if (this.restored && !this.restoredPauseShown && (phase === 'active' || phase === 'preshift')) {
      this.restoredPauseShown = true;
      this.ui.openModal('pause');
      this.ui.setPauseInfo({
        kicker: 'SESSION RESTORED',
        text: 'Your previous position, clock and treatment progress were restored. Press Resume to continue.',
      });
    } else if (phase === 'active' && this.state.paused && this.ui.modalName !== 'pause') {
      this.ui.openModal('pause');
      this.ui.setPauseInfo({ kicker: 'PAUSED', text: 'The clock and everyone in the ward are frozen.' });
    }
    this.syncWard(0, false);
  }

  private syncWard(dtMs: number, running: boolean): void {
    if (!this.scene) return;
    this.scene.setFocusBed(this.focusBed);
    this.scene.sync(this.state, running ? dtMs : 0, running);
  }

  // ── Frame loop (driven by Phaser) ────────────────────────────────────────
  frame(deltaMs: number): void {
    if (!this.ready) return;
    const dtMs = Math.min(Math.max(deltaMs, 0), 100);
    const running = this.state.phase === 'active' && !this.state.paused && !this.offline && this.visible;

    if (running && this.state.shift) {
      const events = updateGame(this.state, dtMs / 1000);
      if (events.length) this.handleEvents(events);
      this.updateWalkSound();
      if (this.state.phase === 'result') {
        this.onShiftEnded();
        return;
      }
    }

    this.syncWard(dtMs, running);

    if (this.state.phase === 'active' && this.state.shift) {
      this.ui.setHud(this.state.round, this.state.shift.timeLeft, 'active');
      const it = this.state.shift.interaction;
      this.ui.setHint(
        it === 'walking'
          ? 'The nurse is walking to the bed. The clock keeps running.'
          : it === 'treating'
            ? 'Treatment in progress. It cannot be cancelled.'
            : 'Select a patient or bed. The nurse walks over and treats them.',
      );
    }
  }

  private handleEvents(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'select') this.audio.play('select');
      else if (ev.type === 'treatStart') this.audio.play('treatStart');
      else if (ev.type === 'treatDone') {
        this.audio.play('treatDone');
        this.saveNow();
      } else if (ev.type === 'death') {
        this.audio.play('death');
        this.ui.toast(ev.text, 'danger', 3800);
        this.saveNow();
      } else if (ev.type === 'shiftClear') {
        this.audio.play('shiftClear');
        this.saveNow();
      } else if (ev.type === 'shiftLoss') {
        this.audio.play('shiftLoss');
        this.saveNow();
      }
    }
    this.scene?.notify(events);
  }

  private updateWalkSound(): void {
    const shift = this.state.shift;
    if (!shift || shift.interaction !== 'walking') {
      this.lastNursePos = { x: shift?.nurse.x ?? 0, y: shift?.nurse.y ?? 0 };
      return;
    }
    const dx = shift.nurse.x - this.lastNursePos.x;
    const dy = shift.nurse.y - this.lastNursePos.y;
    const d = Math.hypot(dx, dy);
    if (d < 80) {
      this.walkSoundAcc += d;
      if (this.walkSoundAcc >= 105) {
        this.walkSoundAcc = 0;
        this.audio.play('walk');
      }
    }
    this.lastNursePos = { x: shift.nurse.x, y: shift.nurse.y };
  }

  private onShiftEnded(): void {
    this.focusBed = null;
    this.ui.clearToast();
    this.ui.showPhase('result');
    this.ui.setHint(null);
    const result = this.state.shift?.result;
    if (result) this.ui.showResult(this.state.round, result);
    this.saveNow();
    this.syncWard(0, false);
  }

  // ── Player actions ───────────────────────────────────────────────────────
  onBedSelected(bed: BedId): void {
    if (!this.ready || this.offline) return;
    if (this.ui.modalName) return;
    if (this.state.phase !== 'active' || this.state.paused) return;
    const shift = this.state.shift;
    if (!shift || shift.interaction !== 'idle') return;
    this.audio.unlock();
    const events = selectBed(this.state, bed);
    if (!events.length) return;
    this.focusBed = null;
    this.lastNursePos = { x: shift.nurse.x, y: shift.nurse.y };
    this.walkSoundAcc = 0;
    this.handleEvents(events);
    this.saveNow();
  }

  startNewRun(): void {
    if (this.state.phase !== 'title' && this.state.phase !== 'result' && this.state.phase !== 'ending') return;
    this.audio.unlock();
    this.audio.play('ui');
    this.restoreError = null;
    this.state = startRun(this.state);
    this.restored = false;
    this.restoredPauseShown = false;
    this.ui.closeModal();
    this.saveNow();
    this.refresh();
  }

  private beginShiftAction(): void {
    if (this.state.phase !== 'preshift' || this.offline) return;
    this.audio.unlock();
    if (!this.storageOk && !this.storageWarned) {
      this.pendingStorageStart = () => this.doBeginShift();
      this.ui.openModal('storage');
      return;
    }
    this.doBeginShift();
  }

  private doBeginShift(): void {
    if (this.state.phase !== 'preshift') return;
    if (!beginShift(this.state)) return;
    this.restored = false;
    this.restoredPauseShown = true;
    this.focusBed = null;
    this.audio.play('ui');
    this.ui.clearToast();
    this.ui.closeModal();
    this.saveNow();
    const shift = this.state.shift!;
    this.lastNursePos = { x: shift.nurse.x, y: shift.nurse.y };
    this.ui.showPhase('active');
    this.ui.setHud(this.state.round, shift.timeLeft, 'active');
    this.syncWard(0, true);
  }

  requestPause(): void {
    if (this.state.phase !== 'active' || this.state.paused || this.offline) return;
    setPaused(this.state, true);
    this.audio.play('pause');
    this.focusBed = null;
    this.saveNow();
    this.ui.openModal('pause');
    this.ui.setPauseInfo({ kicker: 'PAUSED', text: 'The clock and everyone in the ward are frozen.' });
  }

  resume(): void {
    if (this.offline) return;
    if (this.ui.modalName !== 'pause') return;
    if (this.state.phase === 'active' || this.state.phase === 'preshift') {
      setPaused(this.state, false);
    }
    this.restored = false;
    this.restoredPauseShown = true;
    this.audio.unlock();
    this.audio.resumeContext();
    this.audio.play('resume');
    this.ui.closeModal();
    this.saveNow();
  }

  openSound(from: 'title' | 'pause' | 'hud'): void {
    this.audio.unlock();
    if (from === 'hud' || from === 'pause') {
      if (this.state.phase === 'active' && !this.state.paused && !this.offline) {
        setPaused(this.state, true);
        this.saveNow();
      }
      this.soundReturn = 'pause';
    } else {
      this.soundReturn = null;
    }
    this.ui.openModal('sound');
  }

  closeModalAction(): void {
    const cur: ModalName | null = this.ui.modalName;
    if (cur === 'sound' && this.soundReturn === 'pause') {
      this.soundReturn = null;
      const phase = this.state.phase;
      if (phase === 'active' || phase === 'preshift') {
        if (this.offline) {
          this.ui.closeModal();
          return;
        }
        this.ui.openModal('pause');
        this.ui.setPauseInfo({ kicker: 'PAUSED', text: 'The clock and everyone in the ward are frozen.' });
        return;
      }
    }
    this.soundReturn = null;
    this.ui.closeModal();
  }

  requestReturnTitle(): void {
    const phase = this.state.phase;
    if (phase === 'title') return;
    if (phase === 'active' || phase === 'preshift') {
      this.ui.showConfirm(
        'Return to title?',
        'This discards the current run and all progress in it. You will start again from Shift 1.',
        'Yes, return to title',
      );
      return;
    }
    this.goTitle();
  }

  confirmYes(): void {
    this.goTitle();
  }

  confirmNo(): void {
    const phase = this.state.phase;
    if (phase === 'active' || phase === 'preshift') {
      this.ui.openModal('pause');
      this.ui.setPauseInfo({ kicker: 'PAUSED', text: 'The clock and everyone in the ward are frozen.' });
    } else {
      this.ui.closeModal();
    }
  }

  private goTitle(): void {
    this.state = toTitle(this.state);
    this.restored = false;
    this.restoredPauseShown = true;
    this.focusBed = null;
    this.ui.clearToast();
    this.ui.closeModal();
    this.audio.resumeContext();
    clearSavedState();
    this.refresh();
  }

  restartRun(): void {
    this.audio.unlock();
    this.audio.play('ui');
    this.state = retryRun(this.state);
    this.restored = false;
    this.restoredPauseShown = true;
    this.focusBed = null;
    this.ui.closeModal();
    this.audio.resumeContext();
    this.saveNow();
    this.refresh();
  }

  retryRun(): void {
    this.restartRun();
  }

  continueNext(): void {
    if (!continueFromResult(this.state)) return;
    this.audio.play('ui');
    this.restored = false;
    this.focusBed = null;
    this.ui.closeModal();
    this.saveNow();
    this.refresh();
  }

  playAgain(): void {
    this.audio.unlock();
    this.audio.play('ui');
    this.state = startRun(this.state);
    this.restored = false;
    this.restoredPauseShown = true;
    this.focusBed = null;
    this.ui.closeModal();
    this.saveNow();
    this.refresh();
  }

  private restoreAck(): void {
    this.restoreError = null;
    this.state = newGame();
    clearSavedState();
    this.ui.closeModal();
    this.refresh();
  }

  private storageOkAction(): void {
    const fn = this.pendingStorageStart;
    this.pendingStorageStart = null;
    this.storageWarned = true;
    this.ui.closeModal();
    if (fn) fn();
  }

  private storageCancelAction(): void {
    this.pendingStorageStart = null;
    this.ui.closeModal();
  }

  private audioChanged(settings: AudioSettings): void {
    this.audioSettings = { ...settings };
    saveAudioSettings(this.audioSettings);
    this.audio.updateSettings(this.audioSettings);
  }

  // ── Persistence ──────────────────────────────────────────────────────────
  saveNow(): void {
    if (this.state.phase === 'title') {
      clearSavedState();
      return;
    }
    saveState(this.state);
  }

  private checkpoint(): void {
    if (!this.ready) return;
    if (this.state.phase === 'active' && !this.state.paused && !this.offline) this.saveNow();
  }

  // ── Browser lifecycle ────────────────────────────────────────────────────
  private autoPause(): void {
    if (this.state.phase !== 'active' || this.state.paused || this.offline) return;
    setPaused(this.state, true);
    this.audio.play('pause');
    this.focusBed = null;
    this.saveNow();
    if (this.ready) {
      this.ui.openModal('pause');
      this.ui.setPauseInfo({
        kicker: 'PAUSED',
        text: 'The game paused automatically when the ward lost focus. Press Resume to continue.',
      });
      this.syncWard(0, false);
    }
  }

  private onVisibility = (): void => {
    if (document.hidden) {
      this.visible = false;
      this.audio.suspendContext();
      this.autoPause();
    } else {
      this.visible = true;
      this.audio.resumeContext();
    }
  };

  private onBlur = (): void => {
    this.autoPause();
  };

  private onPageHide = (): void => {
    this.saveNow();
  };

  private onConnectivity(online: boolean): void {
    if (!online) {
      if (this.offline) return;
      this.offline = true;
      if (this.state.phase === 'active' && !this.state.paused) {
        setPaused(this.state, true);
        this.audio.play('pause');
        this.ui.openModal('pause');
        this.ui.setPauseInfo({ kicker: 'PAUSED', text: 'The clock and everyone in the ward are frozen.' });
      }
      this.focusBed = null;
      this.saveNow();
      if (this.ready) {
        this.ui.setOffline(true);
        this.syncWard(0, false);
      }
    } else {
      if (!this.offline) return;
      this.offline = false;
      if (!this.ready) return;
      this.ui.setOffline(false);
      if (this.state.phase === 'active') {
        this.ui.openModal('pause');
        this.ui.setPauseInfo({
          kicker: 'CONNECTION RESTORED',
          text: 'The internet connection is back. Press Resume to continue.',
        });
      } else if (this.state.phase === 'result') {
        const result = this.state.shift?.result;
        if (result) {
          this.ui.showPhase('result');
          this.ui.showResult(this.state.round, result);
        }
      } else if (this.state.phase === 'ending') {
        this.ui.openModal('ending');
      }
      this.syncWard(0, false);
    }
  }

  // ── Keyboard ─────────────────────────────────────────────────────────────
  private onKeyDown = (ev: KeyboardEvent): void => {
    if (!this.ready || this.offline) return;
    const key = ev.key;
    const modal = this.ui.modalName;

    if (key === 'Escape') {
      if (modal === 'pause') {
        ev.preventDefault();
        this.resume();
      } else if (modal === 'sound' || modal === 'controls') {
        ev.preventDefault();
        this.closeModalAction();
      } else if (modal === 'confirm') {
        ev.preventDefault();
        this.confirmNo();
      } else if (!modal && this.state.phase === 'active' && !this.state.paused) {
        ev.preventDefault();
        this.requestPause();
      }
      return;
    }
    if (modal) return;
    if (this.state.phase !== 'active' || this.state.paused) return;
    const shift = this.state.shift;
    if (!shift) return;

    const direct: Record<string, BedId> = { a: 'A', b: 'B', c: 'C', d: 'D', '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
    const bed = direct[key.toLowerCase()];
    if (bed) {
      if (shift.interaction === 'idle') {
        ev.preventDefault();
        this.onBedSelected(bed);
      }
      return;
    }

    const waiting = BED_IDS.filter((b) => shift.patients.find((p) => p.bed === b)?.status === 'waiting');
    if (key === 'Tab') {
      ev.preventDefault();
      if (shift.interaction !== 'idle' || waiting.length === 0) return;
      const idx = this.focusBed ? waiting.indexOf(this.focusBed) : -1;
      const step = ev.shiftKey ? -1 : 1;
      this.focusBed = waiting[(((idx + step) % waiting.length) + waiting.length) % waiting.length];
      this.syncWard(0, false);
      return;
    }
    if (key === 'Enter' || key === ' ') {
      if (this.focusBed && shift.interaction === 'idle') {
        ev.preventDefault();
        this.onBedSelected(this.focusBed);
      }
    }
  };
}
