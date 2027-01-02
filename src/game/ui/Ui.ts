/**
 * DOM overlay UI for Ward 4: title, pre-shift form, HUD, modals, blocking
 * overlays. All screens live inside the 1280 × 720 stage, which is scaled as
 * one unit so text, buttons and the Phaser canvas always stay aligned.
 */

import { ROUNDS } from '../data/cast.ts';
import { formatClock, SHIFT_DURATION, type GamePhase, type ShiftResult } from '../sim/engine.ts';
import type { AudioSettings } from '../settings.ts';

export type ModalName = 'pause' | 'result' | 'ending' | 'controls' | 'sound' | 'confirm' | 'restore' | 'storage';

export type UiActions = {
  startNewRun: () => void;
  beginShift: () => void;
  requestPause: () => void;
  resume: () => void;
  openSound: (from: 'title' | 'pause' | 'hud') => void;
  openControls: () => void;
  closeModal: () => void;
  requestReturnTitle: () => void;
  restartRun: () => void;
  retryRun: () => void;
  continueNext: () => void;
  playAgain: () => void;
  confirmYes: () => void;
  confirmNo: () => void;
  restoreAck: () => void;
  storageOk: () => void;
  storageCancel: () => void;
  audioChanged: (settings: AudioSettings) => void;
};

const MODALS: ModalName[] = ['pause', 'result', 'ending', 'controls', 'sound', 'confirm', 'restore', 'storage'];

export class Ui {
  private modal: ModalName | null = null;
  private audio: AudioSettings = { musicVolume: 0.5, sfxVolume: 0.8, muted: false };
  private toastTimer: number | null = null;
  private cache: Record<string, string> = {};
  readonly root: HTMLElement;

  constructor(actions: UiActions) {
    const root = document.getElementById('ui');
    if (!root) throw new Error('#ui missing');
    this.root = root;

    this.click('btn-start', () => actions.startNewRun());
    this.click('btn-controls', () => actions.openControls());
    this.click('btn-sound', () => actions.openSound('title'));
    this.click('btn-begin', () => actions.beginShift());
    this.click('btn-hud-sound', () => actions.openSound('hud'));
    this.click('btn-pause', () => actions.requestPause());
    this.click('btn-resume', () => actions.resume());
    this.click('btn-pause-sound', () => actions.openSound('pause'));
    this.click('btn-restart-run', () => actions.restartRun());
    this.click('btn-pause-title', () => actions.requestReturnTitle());
    this.click('btn-result-continue', () => actions.continueNext());
    this.click('btn-result-retry', () => actions.retryRun());
    this.click('btn-result-title', () => actions.requestReturnTitle());
    this.click('btn-play-again', () => actions.playAgain());
    this.click('btn-controls-close', () => actions.closeModal());
    this.click('btn-sound-close', () => actions.closeModal());
    this.click('btn-confirm-yes', () => actions.confirmYes());
    this.click('btn-confirm-no', () => actions.confirmNo());
    this.click('btn-restore-new', () => actions.restoreAck());
    this.click('btn-storage-ok', () => actions.storageOk());
    this.click('btn-storage-cancel', () => actions.storageCancel());

    const music = this.byId<HTMLInputElement>('vol-music');
    const sfx = this.byId<HTMLInputElement>('vol-sfx');
    const mute = this.byId<HTMLInputElement>('chk-mute');
    const emit = () => {
      this.audio = {
        musicVolume: Number(music.value) / 100,
        sfxVolume: Number(sfx.value) / 100,
        muted: mute.checked,
      };
      this.paintAudio();
      actions.audioChanged({ ...this.audio });
    };
    music.addEventListener('input', emit);
    sfx.addEventListener('input', emit);
    mute.addEventListener('change', emit);
  }

  private byId<T extends HTMLElement = HTMLElement>(id: string): T {
    const el = document.getElementById(id);
    if (!el) throw new Error(`#${id} missing`);
    return el as T;
  }

  private click(id: string, fn: () => void): void {
    this.byId(id).addEventListener('click', (ev) => {
      ev.preventDefault();
      fn();
    });
  }

  get modalName(): ModalName | null {
    return this.modal;
  }

  hideBoot(): void {
    this.byId('boot-msg').classList.add('hidden');
  }

  setTitleArt(nurseUrl: string, wardUrl: string): void {
    const img = this.byId<HTMLImageElement>('title-nurse');
    img.src = nurseUrl;
    const title = this.byId('screen-title');
    title.style.backgroundImage = `linear-gradient(90deg, rgba(13,23,47,.97) 0%, rgba(16,30,60,.92) 34%, rgba(16,30,60,.62) 60%, rgba(16,30,60,.18) 100%), url("${wardUrl}")`;
    title.style.backgroundSize = 'cover';
    title.style.backgroundPosition = 'center';
  }

  // ── Phase screens ────────────────────────────────────────────────────────
  showPhase(phase: GamePhase): void {
    const title = this.byId('screen-title');
    const preshift = this.byId('screen-preshift');
    const hud = this.byId('hud');
    const hint = this.byId('hint');
    title.classList.toggle('hidden', phase !== 'title');
    preshift.classList.toggle('hidden', phase !== 'preshift');
    hud.classList.toggle('hidden', !(phase === 'preshift' || phase === 'active'));
    hint.classList.toggle('hidden', phase !== 'active');
  }

  setHint(text: string | null): void {
    const hint = this.byId('hint');
    if (text === null) {
      hint.classList.add('hidden');
      return;
    }
    hint.classList.remove('hidden');
    if (this.cache.hint !== text) {
      this.cache.hint = text;
      hint.textContent = text;
    }
  }

  setHud(round: number, timeLeft: number, phase: GamePhase): void {
    const roundText = `Shift ${round} of 3`;
    if (this.cache.round !== roundText) {
      this.cache.round = roundText;
      this.byId('hud-round').textContent = roundText;
    }
    const clockText = formatClock(phase === 'preshift' ? SHIFT_DURATION : timeLeft);
    if (this.cache.clock !== clockText) {
      this.cache.clock = clockText;
      this.byId('clock').textContent = clockText;
    }
    const low = phase === 'active' && timeLeft <= 10;
    const pill = this.byId('clock-pill');
    pill.classList.toggle('low', low);
    const pauseBtn = this.byId<HTMLButtonElement>('btn-pause');
    pauseBtn.classList.toggle('hidden', phase !== 'active');
  }

  renderPreshift(round: 1 | 2 | 3): void {
    this.byId('form-round').textContent = `SHIFT ${round} OF 3`;
    const list = this.byId('form-list');
    list.replaceChildren();
    for (const def of ROUNDS[round]) {
      const item = document.createElement('div');
      item.className = 'form-item';
      item.dataset.patient = def.id;

      const bed = document.createElement('div');
      bed.className = 'form-bed';
      bed.textContent = def.bed;
      bed.setAttribute('aria-hidden', 'true');

      const name = document.createElement('div');
      name.className = 'form-name';
      name.textContent = def.name;
      const age = document.createElement('small');
      age.textContent = `${def.age} years`;
      name.append(age);

      const line = document.createElement('div');
      line.className = 'form-line';
      line.textContent = `\u201C${def.form}\u201D`;

      item.append(bed, name, line);
      list.append(item);
    }
  }

  // ── Modals ───────────────────────────────────────────────────────────────
  openModal(name: ModalName): void {
    this.modal = name;
    for (const m of MODALS) this.byId(`modal-${m}`).classList.toggle('hidden', m !== name);
    // Move keyboard focus into the dialog.
    const card = this.byId(`modal-${name}`);
    const primary = card.querySelector<HTMLButtonElement>('.modal-actions .btn:not(.hidden)');
    if (primary) window.setTimeout(() => primary.focus({ preventScroll: true }), 30);
  }

  closeModal(): void {
    for (const m of MODALS) this.byId(`modal-${m}`).classList.add('hidden');
    this.modal = null;
  }

  setPauseInfo(opts: { kicker: string; text: string }): void {
    this.byId('pause-kicker').textContent = opts.kicker;
    this.byId('pause-text').textContent = opts.text;
  }

  showResult(round: number, result: ShiftResult): void {
    const clear = result.outcome === 'clear';
    const badge = this.byId('result-badge');
    badge.className = `result-badge ${clear ? 'clear' : 'loss'}`;
    badge.textContent = clear ? '\u2713' : '\u2715';
    this.byId('result-kicker').textContent = `SHIFT ${round} OF 3`;
    this.byId('result-title').textContent = clear ? 'Shift Cleared' : 'Shift Lost';
    this.byId('result-text').textContent = clear
      ? 'All four patients were treated and nobody died.'
      : 'The shift was lost. Review what happened, then try again.';
    const list = this.byId('result-messages');
    list.replaceChildren();
    for (const msg of result.messages) {
      const li = document.createElement('li');
      li.textContent = msg;
      list.append(li);
    }
    this.byId('btn-result-continue').classList.toggle('hidden', !clear);
    this.byId('btn-result-retry').classList.toggle('hidden', clear);
    this.byId('btn-result-title').classList.toggle('hidden', clear);
    // Put Retry above Title on a loss.
    this.openModal('result');
  }

  showConfirm(title: string, text: string, yesLabel: string): void {
    this.byId('confirm-title').textContent = title;
    this.byId('confirm-text').textContent = text;
    this.byId('btn-confirm-yes').textContent = yesLabel;
    this.openModal('confirm');
  }

  setRestoreError(text: string): void {
    this.byId('restore-text').textContent = text;
    this.openModal('restore');
  }

  // ── Toast / blocking overlays ────────────────────────────────────────────
  toast(text: string, kind: 'danger' | 'info' = 'info', ms = 3400): void {
    const el = this.byId('toast');
    el.textContent = text;
    el.classList.toggle('info', kind === 'info');
    el.classList.remove('hidden');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.clearToast(), ms);
  }

  clearToast(): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = null;
    this.byId('toast').classList.add('hidden');
  }

  setOffline(offline: boolean): void {
    this.byId('offline-overlay').classList.toggle('hidden', !offline);
  }

  // ── Audio settings ───────────────────────────────────────────────────────
  setAudioSettings(settings: AudioSettings): void {
    this.audio = { ...settings };
    this.byId<HTMLInputElement>('vol-music').value = String(Math.round(settings.musicVolume * 100));
    this.byId<HTMLInputElement>('vol-sfx').value = String(Math.round(settings.sfxVolume * 100));
    this.byId<HTMLInputElement>('chk-mute').checked = settings.muted;
    this.paintAudio();
  }

  private paintAudio(): void {
    this.byId('vol-music-out').textContent = `${Math.round(this.audio.musicVolume * 100)}%`;
    this.byId('vol-sfx-out').textContent = `${Math.round(this.audio.sfxVolume * 100)}%`;
  }
}
