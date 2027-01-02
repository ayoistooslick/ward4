/**
 * WardScene — Phaser 4 scene that renders the illustrated ward, the four
 * patients in their beds, the nurse and all in-world feedback.
 *
 * The scene is presentation only. It reads the authoritative GameState each
 * frame (pushed by the controller) and never changes simulation state itself.
 */

import Phaser from 'phaser';
import { PATIENTS, ROUNDS, type BedId } from '../data/cast.ts';
import { BEDS, BED_IDS } from './layout.ts';
import { NurseActor, PatientActor, type NurseAnim, type PatientVisual } from './actors.ts';
import { TREATMENT_DURATION, type GameEvent, type GameState } from '../sim/engine.ts';

export type WardMode = 'title' | 'preshift' | 'play' | 'result' | 'ending';

export type WardCallbacks = {
  bedSelected: (bed: BedId) => void;
  bedHover: (bed: BedId | null) => void;
};

type ControllerLike = { frame(deltaMs: number): void };

const PRESHIFT_SCALE = 0.695;
const PRESHIFT_X = 8;
const PRESHIFT_Y = 98;
const FONT = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";

export class WardScene extends Phaser.Scene {
  private world!: Phaser.GameObjects.Container;
  private hoverG!: Phaser.GameObjects.Graphics;
  private focusG!: Phaser.GameObjects.Graphics;
  private patients = new Map<BedId, PatientActor>();
  private round = 0;
  private nurse!: NurseActor;
  private zones: Phaser.GameObjects.Zone[] = [];
  private callbacks: WardCallbacks | null = null;
  private mode: WardMode = 'title';
  private hoverBed: BedId | null = null;
  private focusBed: BedId | null = null;
  private viewApplied = '';
  private missingArt: string[] = [];
  private ready = false;
  private fallbackLabels: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('ward');
  }

  preload(): void {
    const base = import.meta.env.BASE_URL || './';
    const load = (key: string, file: string) => this.load.image(key, `${base}assets/art/${file}`);
    load('art:ward', 'ward.png');
    load('art:nurse', 'nurse.png');
    for (const p of PATIENTS) load(`art:${p.id}`, `${p.id}.png`);
    this.load.on('loaderror', (file: { key?: string }) => {
      if (file.key) this.missingArt.push(file.key);
    });
  }

  create(): void {
    this.world = this.add.container(0, 0);
    this.world.setName('ward-world');

    if (this.textures.exists('art:ward')) {
      const bg = this.add.image(0, 0, 'art:ward').setOrigin(0);
      const src = this.textures.get('art:ward').getSourceImage() as { width: number; height: number };
      const scale = Math.max(1280 / src.width, 720 / src.height);
      bg.setScale(scale);
      bg.setPosition((1280 - src.width * scale) / 2, (720 - src.height * scale) / 2);
      this.world.add(bg);
    } else {
      // Development fallback only; production always ships art:ward.
      const g = this.add.graphics();
      g.fillStyle(0xdce6f2, 1).fillRect(0, 0, 1280, 720);
      g.fillStyle(0xc7d8ea, 1).fillRect(0, 0, 1280, 150);
      g.lineStyle(2, 0xb4c8dd, 1);
      for (let x = 0; x <= 1280; x += 80) g.lineBetween(x, 150, x, 720);
      for (let y = 150; y <= 720; y += 80) g.lineBetween(0, y, 1280, y);
      this.world.add(g);
    }

    // Subtle floor shadows for the four bed positions (art also has its own).
    const shadowG = this.add.graphics();
    for (const bed of BED_IDS) {
      const a = BEDS[bed].art;
      shadowG.fillStyle(0x1b1430, 0.1);
      shadowG.fillEllipse(a.cx, a.cy + a.h * 0.4, a.w * 0.8, 30);
    }
    this.world.add(shadowG);

    this.hoverG = this.add.graphics();
    this.focusG = this.add.graphics();
    this.world.add(this.hoverG);
    this.world.add(this.focusG);

    // Click/tap zones for the four beds.
    for (const bed of BED_IDS) {
      const r = BEDS[bed].rect;
      const zone = this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h).setOrigin(0.5, 0.5);
      zone.setName(`bed-zone:${bed}`);
      zone.setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => {
        if (this.callbacks) this.callbacks.bedSelected(bed);
      });
      zone.on('pointerover', () => {
        this.hoverBed = bed;
        if (this.callbacks) this.callbacks.bedHover(bed);
      });
      zone.on('pointerout', () => {
        if (this.hoverBed === bed) this.hoverBed = null;
        if (this.callbacks) this.callbacks.bedHover(null);
      });
      this.world.add(zone);
      this.zones.push(zone);
    }

    this.nurse = new NurseActor(this);
    this.world.add(this.nurse.container);

    this.ready = true;
    this.applyView('title');
    const controller = this.registry.get('controller') as { attachScene?: (scene: WardScene) => void } | undefined;
    if (controller?.attachScene) controller.attachScene(this);
    this.game.events.emit('ward-ready', this);
  }

  update(_time: number, delta: number): void {
    const controller = this.registry.get('controller') as ControllerLike | undefined;
    if (controller) controller.frame(delta);
  }

  setCallbacks(cb: WardCallbacks): void {
    this.callbacks = cb;
  }

  isReady(): boolean {
    return this.ready;
  }

  getMissingArt(): string[] {
    return [...this.missingArt];
  }

  setMode(mode: WardMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.applyView(mode);
  }

  private applyView(mode: WardMode): void {
    const key = mode === 'preshift' ? 'preshift' : mode === 'title' ? 'title' : 'play';
    if (this.viewApplied === key) return;
    this.viewApplied = key;
    this.world.setVisible(key !== 'title');
    if (key === 'preshift') {
      this.world.setScale(PRESHIFT_SCALE);
      this.world.setPosition(PRESHIFT_X, PRESHIFT_Y);
    } else {
      this.world.setScale(1);
      this.world.setPosition(0, 0);
    }
  }

  setRound(round: number): void {
    if (this.round === round) return;
    this.round = round;
    for (const p of this.patients.values()) {
      p.container.removeFromDisplayList();
      p.destroy();
    }
    this.patients.clear();
    for (const t of this.fallbackLabels) t.destroy();
    this.fallbackLabels = [];
    const defs = ROUNDS[round as 1 | 2 | 3];
    if (!defs) return;
    for (const def of defs) {
      if (!this.textures.exists(`art:${def.id}`)) {
        // Development placeholder so the game stays runnable before art exists.
        const spec = BEDS[def.bed].art;
        const label = this.add
          .text(spec.cx, spec.cy, `${def.name}\n(missing art)`, {
            fontFamily: FONT,
            fontSize: '20px',
            color: '#7a1f1f',
            align: 'center',
            backgroundColor: '#ffffffcc',
            padding: { x: 10, y: 8 },
          })
          .setOrigin(0.5)
          .setDepth(12);
        this.world.add(label);
        this.fallbackLabels.push(label);
        continue;
      }
      const actor = new PatientActor(this, def.id, def.name, def.bed, def.motion);
      this.world.add(actor.container);
      this.patients.set(def.bed, actor);
    }
    if (!this.missingArt.includes(`art:${defs[0]?.id}`)) {
      // textures are loaded; nothing else to do
    }
  }

  setFocusBed(bed: BedId | null): void {
    this.focusBed = bed;
  }

  /** Apply one-shot reaction events to the nurse actor. */
  notify(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'treatDone') this.nurse.react('thumbs_up', 1200);
      else if (ev.type === 'death') this.nurse.react('concerned', 1200);
      else if (ev.type === 'shiftClear') this.nurse.react('happy', 1400);
    }
  }

  /** Push simulation state into the scene. `running` is false when frozen/paused. */
  sync(state: GameState, deltaMs: number, running: boolean): void {
    if (!this.ready) return;
    const mode: WardMode = state.phase === 'preshift' ? 'preshift' : state.phase === 'active' ? 'play' : state.phase;
    this.setMode(mode);
    const shift = state.shift;
    if (shift) this.setRound(shift.round);

    // Patients.
    if (shift) {
      for (const bed of BED_IDS) {
        const p = shift.patients.find((x) => x.bed === bed);
        const actor = this.patients.get(bed);
        if (!p || !actor) continue;
        const visual: PatientVisual =
          p.status === 'dead' ? 'dead' : p.status === 'treated' ? 'treated' : p.status === 'treating' ? 'treating' : 'waiting';
        actor.setVisual(visual);
        actor.setSelected(p.selected && state.phase === 'active');
        actor.setTreatProgress(p.treatmentElapsed / TREATMENT_DURATION);
        const bedCx = BEDS[bed].art.cx;
        const near = Math.abs(shift.nurse.x - bedCx) < 240 && Math.abs(shift.nurse.y - BEDS[bed].art.cy) < 260;
        actor.setNurseNear(near && state.phase === 'active' && p.status === 'waiting', shift.nurse.x <= bedCx ? 1 : -1);
        actor.update(deltaMs, running);
      }
    }

    // Nurse.
    if (shift) {
      this.nurse.setPosition(shift.nurse.x, shift.nurse.y);
      const walking = shift.interaction === 'walking' && !!shift.travel;
      const treating = shift.interaction === 'treating';
      if (walking && shift.travel) {
        const pts = shift.travel.points;
        const idx = Math.max(1, Math.min(pts.length - 1, this.segmentIndex(shift.travel)));
        const a = pts[idx - 1];
        const b = pts[idx];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        let anim: NurseAnim;
        if (Math.abs(dy) > Math.abs(dx) * 1.15) anim = dy < 0 ? 'walk_away' : 'walk_toward';
        else anim = dx < 0 ? 'walk_left' : 'walk_right';
        if (anim === 'walk_left') this.nurse.setFacing('left');
        else if (anim === 'walk_right') this.nurse.setFacing('right');
        if (!this.nurse.isBusyOverlay) this.nurse.play(anim);
      } else if (treating && shift.destinationBed) {
        const bed = BEDS[shift.destinationBed].art;
        const dx = bed.cx - shift.nurse.x;
        this.nurse.setTreatDir(Math.abs(dx) > 20 ? Math.sign(dx) : shift.destinationBed === 'C' || shift.destinationBed === 'D' ? 1 : -1);
        if (!this.nurse.isBusyOverlay && this.nurse.currentAnim !== 'exam' && this.nurse.currentAnim !== 'treat') {
          this.nurse.play('exam');
        }
      } else if (!this.nurse.isBusyOverlay) {
        const atHome = shift.nurse.at === 'home';
        const prev = this.nurse.currentAnim;
        const wasWalkOrTreat = prev === 'walk_left' || prev === 'walk_right' || prev === 'walk_toward' || prev === 'walk_away' || prev === 'treat' || prev === 'exam';
        if (wasWalkOrTreat) this.nurse.play('settle');
        else if (atHome) this.nurse.play('clipboard');
        else if (prev !== 'idle' && prev !== 'look_around' && prev !== 'settle' && prev !== 'clipboard') this.nurse.play('idle');
      }
      this.nurse.update(deltaMs, running, {
        walking,
        treating,
        atHome: shift.nurse.at === 'home',
      });
    }

    this.drawBedGuides(state);
  }

  private segmentIndex(travel: { points: Array<{ x: number; y: number }>; elapsed: number; duration: number }): number {
    // Determine which polyline segment the nurse is currently on.
    const dist = Math.min(1, travel.duration > 0 ? travel.elapsed / travel.duration : 1) * Math.max(0, travel.duration);
    void dist;
    const progress = travel.duration > 0 ? Math.min(1, travel.elapsed / travel.duration) : 1;
    // Approximate by cumulative segment fraction using point distances re-derived from the polyline.
    let total = 0;
    const segs: number[] = [];
    for (let i = 1; i < travel.points.length; i++) {
      const s = Math.hypot(travel.points[i].x - travel.points[i - 1].x, travel.points[i].y - travel.points[i - 1].y);
      segs.push(s);
      total += s;
    }
    let target = progress * total;
    for (let i = 0; i < segs.length; i++) {
      if (target <= segs[i] || i === segs.length - 1) return i + 1;
      target -= segs[i];
    }
    return travel.points.length - 1;
  }

  private drawBedGuides(state: GameState): void {
    const hover = this.hoverG;
    const focus = this.focusG;
    hover.clear();
    focus.clear();
    if (state.phase !== 'active' || state.paused) return;

    const drawOutline = (g: Phaser.GameObjects.Graphics, bed: BedId, strong: boolean) => {
      const a = BEDS[bed].art;
      const x = a.cx - a.w / 2;
      const y = a.cy - a.h / 2;
      if (strong) {
        g.lineStyle(5, 0x1d2b4f, 0.85);
        g.strokeRoundedRect(x - 4, y - 2, a.w + 8, a.h + 4, 24);
        g.lineStyle(3, 0xffffff, 0.95);
        g.strokeRoundedRect(x - 4, y - 2, a.w + 8, a.h + 4, 24);
      } else {
        g.lineStyle(3, 0xffffff, 0.55);
        g.strokeRoundedRect(x - 2, y, a.w + 4, a.h, 22);
      }
    };

    const shift = state.shift;
    if (this.hoverBed && shift && shift.interaction === 'idle') {
      const p = shift.patients.find((x) => x.bed === this.hoverBed);
      if (p && p.status === 'waiting') drawOutline(hover, this.hoverBed, false);
    }
    if (this.focusBed) {
      const p = shift?.patients.find((x) => x.bed === this.focusBed);
      if (p && p.status === 'waiting' && shift?.interaction === 'idle') drawOutline(focus, this.focusBed, true);
    }
  }

  /** Debug snapshot used by browser verification and tests. */
  getSceneDebug(): {
    mode: WardMode;
    round: number;
    nurse: { x: number; y: number; anim: string; container: string };
    patients: Array<{ id: string; bed: BedId; visual: string | null; selected: boolean }>;
    hoverBed: BedId | null;
    focusBed: BedId | null;
    missingArt: string[];
    world: { scale: number; x: number; y: number };
  } {
    return {
      mode: this.mode,
      round: this.round,
      nurse: {
        x: Math.round(this.nurse.container.x),
        y: Math.round(this.nurse.container.y),
        anim: this.nurse.currentAnim,
        container: this.nurse.container.name,
      },
      patients: [...this.patients.values()].map((p) => ({
        id: p.id,
        bed: p.bed,
        visual: p.visualState,
        selected: (p as unknown as { selected?: boolean }).selected ?? false,
      })),
      hoverBed: this.hoverBed,
      focusBed: this.focusBed,
      missingArt: [...this.missingArt],
      world: { scale: this.world.scaleX, x: this.world.x, y: this.world.y },
    };
  }
}

