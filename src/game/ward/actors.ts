/**
 * Illustrated character actors for the ward scene.
 *
 * Each actor is a real Phaser display tree (shadow, illustration, overlay
 * graphics, badges) driven by a state machine and per-state keyframe-style
 * motion. Patients have individual motion profiles so no two move alike and
 * every patient stays in their lying bed pose.
 */

import Phaser from 'phaser';
import type { BedId, MotionProfile } from '../data/cast.ts';
import { BLINK } from '../data/artMeta.ts';
import { BEDS, HOME } from './layout.ts';

const TAU = Math.PI * 2;
const FONT = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";

export type PatientVisual = 'waiting' | 'treating' | 'treated' | 'dead';

export type NurseAnim =
  | 'idle'
  | 'blink'
  | 'look_around'
  | 'walk_left'
  | 'walk_right'
  | 'walk_toward'
  | 'walk_away'
  | 'settle'
  | 'exam'
  | 'treat'
  | 'thumbs_up'
  | 'concerned'
  | 'happy'
  | 'clipboard';

function smooth(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function easeOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function fillThumbIcon(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number, bg = 0xffffff, fg = 0x2f9e5b): void {
  g.fillStyle(bg, 1);
  g.fillCircle(cx, cy, 18 * s);
  g.lineStyle(2.5 * s, fg, 1);
  g.strokeCircle(cx, cy, 18 * s);
  g.fillStyle(fg, 1);
  g.fillRoundedRect(cx - 6 * s, cy - 1 * s, 12 * s, 10 * s, 3 * s);
  g.fillRoundedRect(cx - 5 * s, cy - 11 * s, 5.5 * s, 11 * s, 2.6 * s);
  g.fillRoundedRect(cx - 10 * s, cy + 0 * s, 4.5 * s, 9 * s, 1.6 * s);
  g.fillStyle(bg, 1);
  g.fillCircle(cx + 1.5 * s, cy + 2.5 * s, 1.1 * s);
}

function fillCrossIcon(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number, bg = 0xf1f3f8, fg = 0x5b6478): void {
  g.fillStyle(bg, 1);
  g.fillCircle(cx, cy, 18 * s);
  g.lineStyle(2.5 * s, fg, 1);
  g.strokeCircle(cx, cy, 18 * s);
  g.lineStyle(4.5 * s, fg, 1);
  g.lineBetween(cx - 6 * s, cy - 6 * s, cx + 6 * s, cy + 6 * s);
  g.lineBetween(cx + 6 * s, cy - 6 * s, cx - 6 * s, cy + 6 * s);
}

function fillStar(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha: number): void {
  g.fillStyle(color, alpha);
  // Four-point sparkle.
  g.fillTriangle(x, y - r, x - r * 0.28, y - r * 0.28, x + r * 0.28, y - r * 0.28);
  g.fillTriangle(x, y + r, x - r * 0.28, y + r * 0.28, x + r * 0.28, y + r * 0.28);
  g.fillTriangle(x - r, y, x - r * 0.28, y - r * 0.28, x - r * 0.28, y + r * 0.28);
  g.fillTriangle(x + r, y, x + r * 0.28, y - r * 0.28, x + r * 0.28, y + r * 0.28);
}

export class PatientActor {
  readonly container: Phaser.GameObjects.Container;
  readonly bed: BedId;
  readonly id: string;
  readonly name: string;

  private readonly art: Phaser.GameObjects.Image;
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly badge: Phaser.GameObjects.Container;
  private readonly badgeG: Phaser.GameObjects.Graphics;
  private readonly badgeText: Phaser.GameObjects.Text;
  private readonly plate: Phaser.GameObjects.Container;
  private readonly plateText: Phaser.GameObjects.Text;
  private readonly treatLabel: Phaser.GameObjects.Text;
  private readonly dispW: number;
  private readonly dispH: number;
  private readonly baseScale: number;
  private readonly profile: MotionProfile;

  private visual: PatientVisual = 'waiting';
  private selected = false;
  private treatProgress = 0;
  private nurseNear = false;
  private nurseSide = 1;
  private t = 0;
  private blinkIn = 1.5;
  private blinkLeft = 0;
  private badgeKind: PatientVisual | null = null;

  constructor(scene: Phaser.Scene, id: string, name: string, bed: BedId, profile: MotionProfile) {
    this.id = id;
    this.name = name;
    this.bed = bed;
    this.profile = profile;
    const spec = BEDS[bed].art;

    const textureKey = `art:${id}`;
    const src = scene.textures.get(textureKey).getSourceImage() as { width: number; height: number };
    this.baseScale = Math.min(spec.w / src.width, spec.h / src.height);
    this.dispW = src.width * this.baseScale;
    this.dispH = src.height * this.baseScale;

    this.container = scene.add.container(spec.cx, spec.cy);
    this.container.setName(`patient:${id}`);

    // Soft contact shadow under the bed.
    const shadow = scene.add.graphics();
    shadow.fillStyle(0x1b1430, 0.26);
    shadow.fillEllipse(0, this.dispH * 0.42, this.dispW * 0.9, 30);

    this.art = scene.add.image(0, 0, textureKey);
    this.art.setScale(this.baseScale);

    this.ring = scene.add.graphics();
    this.fx = scene.add.graphics();

    this.badgeG = scene.add.graphics();
    this.badgeText = scene.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#1f2a44' })
      .setOrigin(0.5, 0.5)
      .setResolution(2);
    this.badge = scene.add.container(0, -this.dispH / 2 - 6, [this.badgeG, this.badgeText]);
    this.badge.setVisible(false);

    this.plateText = scene.add
      .text(0, 0, name, { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5, 0.5)
      .setResolution(2);
    const plateBg = scene.add.graphics();
    const tw = Math.max(54, this.plateText.width + 26);
    plateBg.fillStyle(0x2a3350, 0.86);
    plateBg.fillRoundedRect(-tw / 2, -12, tw, 24, 12);
    plateBg.lineStyle(1.5, 0xffffff, 0.35);
    plateBg.strokeRoundedRect(-tw / 2, -12, tw, 24, 12);
    this.plate = scene.add.container(0, this.dispH / 2 + 4, [plateBg, this.plateText]);

    this.treatLabel = scene.add
      .text(0, -this.dispH / 2 - 26, 'Treating', {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#123a4d',
        backgroundColor: '#d9f4ff',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5, 0.5)
      .setResolution(2)
      .setVisible(false);

    this.container.add([shadow, this.art, this.ring, this.fx, this.treatLabel, this.plate, this.badge]);
    this.container.setDepth(10 + BEDS[bed].art.cy / 100);
  }

  get visualState(): PatientVisual {
    return this.visual;
  }

  setVisual(v: PatientVisual): void {
    if (v === this.visual) return;
    this.visual = v;
    if (v !== 'dead') {
      this.t = 0;
    }
    this.refreshBadge();
  }

  setSelected(v: boolean): void {
    this.selected = v;
  }

  setTreatProgress(p: number): void {
    this.treatProgress = Math.max(0, Math.min(1, p));
  }

  setNurseNear(near: boolean, side: number): void {
    this.nurseNear = near;
    this.nurseSide = side;
  }

  private refreshBadge(): void {
    if (this.badgeKind === this.visual) return;
    this.badgeKind = this.visual;
    this.badgeG.clear();
    this.badgeText.setText('');
    if (this.visual === 'treated') {
      fillThumbIcon(this.badgeG, 0, 0, 1.0);
      this.badgeText.setPosition(30, 0).setOrigin(0, 0.5).setColor('#155c36').setText('Treated');
      const w = this.badgeText.width + 52;
      this.badgeG.fillStyle(0xffffff, 0.94);
      this.badgeG.fillRoundedRect(-22, -17, w, 34, 17);
      this.badgeG.lineStyle(2.5, 0x2f9e5b, 1);
      this.badgeG.strokeRoundedRect(-22, -17, w, 34, 17);
      this.badge.setVisible(true);
      this.badge.setScale(0.6);
    } else if (this.visual === 'dead') {
      fillCrossIcon(this.badgeG, 0, 0, 1.0);
      this.badgeText.setPosition(28, 0).setOrigin(0, 0.5).setColor('#3c465c').setText('Unavailable');
      const w = this.badgeText.width + 50;
      this.badgeG.fillStyle(0xf1f3f8, 0.96);
      this.badgeG.fillRoundedRect(-22, -17, w, 34, 17);
      this.badgeG.lineStyle(2.5, 0x5b6478, 1);
      this.badgeG.strokeRoundedRect(-22, -17, w, 34, 17);
      this.badge.setVisible(true);
      this.badge.setScale(1);
    } else {
      this.badge.setVisible(false);
    }
  }

  /** Advance animation timers and redraw overlays. `animate` is false when frozen. */
  update(dtMs: number, animate: boolean): void {
    const dt = animate ? Math.min(0.06, dtMs / 1000) : 0;
    if (dt > 0) {
      this.t += dt;
      if (this.visual !== 'dead') {
        this.blinkIn -= dt;
        if (this.blinkIn <= 0) {
          this.blinkIn = 2.2 + ((this.t * 7.13) % 2.8);
          this.blinkLeft = 0.13;
        }
        if (this.blinkLeft > 0) this.blinkLeft = Math.max(0, this.blinkLeft - dt);
      }
    }

    const p = this.profile;
    const calm = this.visual === 'treated' ? 0.55 : 1;
    if (this.visual !== 'dead') {
      const breath = Math.sin(this.t * TAU * p.breatheRate);
      let bob = -p.breatheAmp * 0.5 * (0.5 + 0.5 * breath) * calm;
      let x = p.swayAmp * Math.sin(this.t * TAU * 0.21 + 1.3) * calm;
      let shake = p.shakeAmp * Math.sin(this.t * TAU * p.shakeRate) * calm;
      let rot = 0;
      if (p.style === 'cough') {
        const c = Math.sin(this.t * TAU * 0.42);
        if (c > 0.55) bob -= 3.4 * Math.sin(((c - 0.55) / 0.45) * Math.PI);
      }
      if (p.style === 'thrash') {
        x += 2.6 * Math.sin(this.t * TAU * 0.33);
        rot += Math.sin(this.t * TAU * 0.27) * 0.016;
      }
      if (p.style === 'wince' && this.blinkLeft > 0) {
        x += 1.2 * Math.sin(this.t * 55);
      }
      if (this.visual === 'treating') {
        shake *= 0.25;
        x = x * 0.5 + shake;
        bob *= 0.6;
      } else {
        x += shake;
      }
      rot += (p.headTilt * Math.PI) / 180 * 0.16 * Math.sin(this.t * TAU * 0.19 + 0.6) * calm;
      if (this.blinkLeft > 0 && BLINK[this.id] && BLINK[this.id].eyes.length === 0) {
        bob += 0.8; // no eyelid data: tiny brow twitch instead
      }
      if (this.nurseNear && this.visual === 'waiting') rot += -0.012 * this.nurseSide;
      this.art.setPosition(x, bob);
      this.art.setRotation(rot);
      this.art.setScale(this.baseScale * (1 + 0.004 * breath * calm));
    } else {
      this.art.setPosition(0, 0);
      this.art.setRotation(0);
      this.art.setScale(this.baseScale);
    }

    // Badge animation.
    if (this.visual === 'treated') {
      const s = 0.6 + 0.4 * easeOut(Math.min(1, this.t / 0.35));
      this.badge.setScale(s);
      this.badge.setPosition(0, -this.dispH / 2 - 6 - 3 * Math.sin(this.t * TAU * 0.9));
    } else if (this.visual === 'dead') {
      this.badge.setPosition(0, -this.dispH / 2 - 6);
    }

    this.drawOverlays();
  }

  private drawOverlays(): void {
    const g = this.ring;
    const fx = this.fx;
    g.clear();
    fx.clear();
    const halfW = this.dispW / 2;
    const halfH = this.dispH / 2;

    if (this.selected && this.visual !== 'dead') {
      const pulse = 0.72 + 0.2 * Math.sin(this.t * TAU * 1.6);
      g.lineStyle(11, 0xffd45e, 0.22 * pulse);
      g.strokeRoundedRect(-halfW - 8, -halfH - 6, this.dispW + 16, this.dispH + 12, 22);
      g.lineStyle(4, 0xffc63a, pulse);
      g.strokeRoundedRect(-halfW - 8, -halfH - 6, this.dispW + 16, this.dispH + 12, 22);
    }

    if (this.visual === 'treating') {
      // Calm treatment indicator: a labelled progress bar above the patient.
      const barW = 136;
      const barH = 10;
      const bx = -barW / 2;
      const by = -halfH - 44;
      g.fillStyle(0x10233a, 0.72);
      g.fillRoundedRect(bx - 4, by - 4, barW + 8, barH + 8, 9);
      g.fillStyle(0x3cc8c0, 1);
      g.fillRoundedRect(bx, by, Math.max(8, barW * this.treatProgress), barH, 5);
      g.lineStyle(1.5, 0xffffff, 0.65);
      g.strokeRoundedRect(bx - 4, by - 4, barW + 8, barH + 8, 9);
      this.treatLabel.setVisible(true);
      this.treatLabel.setPosition(0, -halfH - 66);

      // Soft rising sparkles around the patient (treatment interaction).
      for (let i = 0; i < 5; i++) {
        const phase = (this.t * 0.55 + i * 0.2) % 1;
        const px = -halfW * 0.55 + i * (this.dispW * 0.27) + 6 * Math.sin(this.t * 2 + i);
        const py = halfH * 0.05 - phase * 54;
        fillStar(fx, px, py, 7 * (1 - phase * 0.5), 0xbff6ff, 0.75 * (1 - phase));
      }
    } else {
      this.treatLabel.setVisible(false);
    }

    if (this.visual === 'dead') {
      // Non-graphic unavailable state: a calm dim veil and a quiet marker.
      fx.fillStyle(0x1b2440, 0.34);
      fx.fillRoundedRect(-halfW - 2, -halfH, this.dispW + 4, this.dispH + 6, 20);
    }

    if (this.visual === 'treated') {
      for (let i = 0; i < 3; i++) {
        const phase = (this.t * 0.5 + i * 0.33) % 1;
        fillStar(fx, -halfW + 30 + i * (this.dispW * 0.2) + 10 * i, -halfH - 12 - phase * 24, 6 * (1 - phase * 0.4), 0xffe27a, 0.7 * (1 - phase));
      }
    }

    // Individual distress body language (subtle, never a timer).
    if (this.visual === 'waiting' || this.visual === 'treating') {
      const style = this.profile.style;
      if (style === 'cough') {
        const c = Math.max(0, Math.sin(this.t * TAU * 0.42) - 0.5) * 2;
        if (c > 0) {
          fx.fillStyle(0xbfe9ff, 0.5 * c);
          fx.fillCircle(halfW * 0.55, -halfH * 0.15 + Math.sin(this.t * 3) * 2, 4 + c * 5);
          fx.fillCircle(halfW * 0.62, -halfH * 0.28, 2 + c * 3);
        }
      } else if (style === 'thrash') {
        const a = 0.35 + 0.3 * Math.sin(this.t * 5.1);
        fx.lineStyle(2.5, 0xffe08a, a);
        fx.lineBetween(halfW * 0.42, -halfH * 0.52, halfW * 0.52, -halfH * 0.62);
        fx.lineBetween(halfW * 0.5, -halfH * 0.42, halfW * 0.62, -halfH * 0.48);
      } else if (style === 'gasp') {
        const a = 0.5 + 0.5 * Math.sin(this.t * TAU * this.profile.breatheRate);
        fx.fillStyle(0xd8f1ff, 0.4 * a);
        fx.fillCircle(halfW * 0.52, -halfH * 0.2 - a * 4, 3 + a * 3);
      } else if (style === 'wince') {
        const a = 0.4 + 0.35 * Math.sin(this.t * TAU * 0.55);
        fx.fillStyle(0xbfe9ff, 0.75 * a);
        fx.fillCircle(halfW * 0.3, -halfH * 0.63, 4.2);
        fx.fillTriangle(halfW * 0.3 - 3.2, -halfH * 0.63 + 1.5, halfW * 0.3 + 3.2, -halfH * 0.63 + 1.5, halfW * 0.3, -halfH * 0.63 + 8);
      }
    }

    // Eyelid blink drawn over the illustration when eye boxes are known.
    const meta = BLINK[this.id];
    if (meta && meta.eyes.length > 0 && this.blinkLeft > 0 && this.visual !== 'dead') {
      for (const eye of meta.eyes) {
        const ex = -halfW + eye.x * this.dispW;
        const ey = -halfH + eye.y * this.dispH;
        const ew = eye.w * this.dispW;
        const eh = eye.h * this.dispH;
        fx.fillStyle(Phaser.Display.Color.HexStringToColor(meta.skin).color, 1);
        fx.fillEllipse(ex, ey, ew * 1.04, eh * 1.08);
        fx.lineStyle(Math.max(2, eh * 0.2), 0x3a2418, 1);
        fx.lineBetween(ex - ew * 0.44, ey + eh * 0.1, ex + ew * 0.44, ey + eh * 0.1);
      }
    }
  }

  destroy(): void {
    this.container.destroy(true);
  }
}

export class NurseActor {
  readonly container: Phaser.GameObjects.Container;
  private readonly scene: Phaser.Scene;
  private readonly art: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Graphics;
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly baseH = 208;
  private baseW = 70;

  private anim: NurseAnim = 'idle';
  private animTime = 0;
  private animDuration = 0;
  private t = 0;
  private facing: 'left' | 'right' = 'left';
  private treatDir = 1;
  private blinkIn = 2.2;
  private blinkLeft = 0;
  private lookIn = 3.2;
  private lookLeft = 0;
  private stepPhase = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.container = scene.add.container(HOME.x, HOME.y);
    this.container.setName('nurse');
    this.shadow = scene.add.graphics();
    this.art = scene.add.image(0, 0, 'art:nurse').setOrigin(0.5, 1);
    const src = scene.textures.get('art:nurse').getSourceImage() as { width: number; height: number };
    this.baseW = (src.width / src.height) * this.baseH;
    this.art.setDisplaySize(this.baseW, this.baseH);
    this.fx = scene.add.graphics();
    this.container.add([this.shadow, this.art, this.fx]);
    this.container.setDepth(40);
    this.drawShadow(1);
  }

  get currentAnim(): NurseAnim {
    return this.anim;
  }

  get isBusyOverlay(): boolean {
    return (this.anim === 'thumbs_up' || this.anim === 'concerned' || this.anim === 'happy') && this.animTime < this.animDuration;
  }

  play(anim: NurseAnim, durationMs = 0): void {
    if (this.anim === anim && durationMs === 0) return;
    this.anim = anim;
    this.animTime = 0;
    this.animDuration = durationMs / 1000;
    this.container.setName(`nurse:${anim}`);
  }

  /** One-shot reaction layer used by events (thumbs up, concerned, happy). */
  react(anim: 'thumbs_up' | 'concerned' | 'happy', durationMs = 1100): void {
    this.anim = anim;
    this.animTime = 0;
    this.animDuration = durationMs / 1000;
  }

  blinkNow(): void {
    this.blinkLeft = 0.13;
  }

  private drawShadow(pulse: number): void {
    this.shadow.clear();
    this.shadow.fillStyle(0x1b1430, 0.3);
    this.shadow.fillEllipse(0, -2, 64 * pulse, 16 * pulse);
  }

  setPosition(x: number, y: number): void {
    this.container.setPosition(x, y);
    this.container.setDepth(40 + y / 1000);
    // Shadow stays glued to the floor plane instead of bobbing with the sprite.
    this.shadow.setPosition(0, 0);
  }

  setFacing(f: 'left' | 'right'): void {
    this.facing = f;
  }

  setTreatDir(dir: number): void {
    this.treatDir = dir >= 0 ? 1 : -1;
  }

  update(dtMs: number, animate: boolean, opts: { walking: boolean; treating: boolean; atHome: boolean } = { walking: false, treating: false, atHome: false }): void {
    const dt = animate ? Math.min(0.06, dtMs / 1000) : 0;
    if (dt > 0) {
      this.t += dt;
      this.animTime += dt;
      // Blink timer.
      this.blinkIn -= dt;
      if (this.blinkIn <= 0) {
        this.blinkIn = 2.4 + ((this.t * 5.7) % 2.4);
        if (BLINK.nurse.eyes.length > 0) this.blinkLeft = 0.13;
      }
      if (this.blinkLeft > 0) this.blinkLeft = Math.max(0, this.blinkLeft - dt);
    }

    // Walking and treating always win over a one-shot reaction: the nurse must
    // never slide along the floor or treat while still playing a thumbs-up pose.
    if (opts.walking) {
      this.animDuration = 0;
      if (this.anim !== 'walk_left' && this.anim !== 'walk_right' && this.anim !== 'walk_toward' && this.anim !== 'walk_away') {
        this.play('walk_left');
      }
    } else if (opts.treating) {
      this.animDuration = 0;
      // exam -> treat transition is handled by the scene via setTreating(); default treat here.
      if (this.anim !== 'exam' && this.anim !== 'treat') this.play('treat');
    } else if (this.isBusyOverlay) {
      // keep playing the reaction
    } else if (opts.atHome) {
      if (this.anim !== 'clipboard' && this.anim !== 'look_around' && this.anim !== 'idle') this.play('clipboard');
    } else if (this.anim !== 'idle' && this.anim !== 'look_around' && this.anim !== 'settle' && this.anim !== 'clipboard') {
      this.play('idle');
    }

    // Idle behaviours: look around and clipboard glance.
    if (this.anim === 'idle' || this.anim === 'clipboard') {
      this.lookIn -= dt;
      if (this.lookIn <= 0) {
        this.lookIn = 3.2 + ((this.t * 3.1) % 2.2);
        this.lookLeft = 1.1;
      }
      if (this.lookLeft > 0) this.lookLeft = Math.max(0, this.lookLeft - dt);
    }
    if (this.anim === 'settle' && this.animTime >= 0.24) this.play(opts.atHome ? 'clipboard' : 'idle');
    if (this.anim === 'exam' && this.animTime >= 0.55) this.play('treat');

    let bob = 0;
    let rot = 0;
    let x = 0;
    let scaleX = 1;
    let scaleY = 1;
    let flip = this.facing === 'right';
    let useBack = false;

    switch (this.anim) {
      case 'idle':
        bob = 1.3 * Math.sin(this.t * TAU * 0.32);
        rot = 0.014 * Math.sin(this.t * TAU * 0.22);
        break;
      case 'blink':
        break;
      case 'look_around': {
        const k = Math.sin(Math.min(1, this.animTime / 0.8) * Math.PI);
        rot = 0.06 * k * (this.lookLeft > 0 ? 1 : -1);
        x = 2.5 * k;
        break;
      }
      case 'clipboard':
        bob = 1.1 * Math.sin(this.t * TAU * 0.3);
        rot = 0.01 * Math.sin(this.t * TAU * 0.2);
        if (this.lookLeft > 0) rot += 0.045 * Math.sin((this.lookLeft / 1.1) * Math.PI);
        break;
      case 'walk_left':
      case 'walk_right': {
        this.stepPhase = this.t * TAU * 2.15;
        flip = this.anim === 'walk_right';
        bob = -4.4 * Math.abs(Math.sin(this.stepPhase)) - 1.2;
        rot = 0.055 * Math.sin(this.stepPhase) * (flip ? 1 : -1);
        x = 1.6 * Math.sin(this.stepPhase);
        scaleY = 1 + 0.012 * Math.sin(this.stepPhase * 2);
        break;
      }
      case 'walk_toward':
        this.stepPhase = this.t * TAU * 2.15;
        bob = -3.6 * Math.abs(Math.sin(this.stepPhase)) - 1;
        rot = 0.035 * Math.sin(this.stepPhase);
        scaleX = 1.02;
        scaleY = 1.02 + 0.012 * Math.sin(this.stepPhase * 2);
        flip = false;
        break;
      case 'walk_away':
        this.stepPhase = this.t * TAU * 2.15;
        bob = -3.4 * Math.abs(Math.sin(this.stepPhase)) - 1;
        rot = 0.03 * Math.sin(this.stepPhase);
        scaleX = 0.95;
        scaleY = 0.95 + 0.01 * Math.sin(this.stepPhase * 2);
        flip = false;
        useBack = true;
        break;
      case 'settle': {
        const k = easeOut(Math.min(1, this.animTime / 0.24));
        scaleX = 1.05 - 0.05 * k;
        scaleY = 0.93 + 0.07 * k;
        break;
      }
      case 'exam': {
        const k = smooth(Math.min(1, this.animTime / 0.55));
        rot = 0.13 * this.treatDir * k;
        x = 5 * this.treatDir * k;
        bob = 1.2 * Math.sin(this.t * TAU * 1.4);
        break;
      }
      case 'treat': {
        rot = 0.14 * this.treatDir + 0.022 * Math.sin(this.t * TAU * 1.15) * this.treatDir;
        x = 6 * this.treatDir;
        bob = 1.8 * Math.sin(this.t * TAU * 1.15);
        scaleY = 1 - 0.008 * (0.5 + 0.5 * Math.sin(this.t * TAU * 1.15));
        flip = this.treatDir < 0;
        break;
      }
      case 'thumbs_up': {
        const k = Math.min(1, this.animTime / 0.85);
        const hop = Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k * 0.4);
        bob = -11 * hop;
        rot = 0.05 * Math.sin(k * Math.PI * 2);
        scaleX = 1; scaleY = 1;
        break;
      }
      case 'concerned': {
        const k = smooth(Math.min(1, this.animTime / 0.9));
        x = -4 * Math.sin(k * Math.PI);
        rot = -0.055 * Math.sin(k * Math.PI);
        bob = 1.2 * Math.sin(this.t * TAU * 0.9);
        break;
      }
      case 'happy': {
        const k = Math.min(1, this.animTime / 0.9);
        bob = -7 * Math.abs(Math.sin(k * Math.PI * 2));
        rot = 0.035 * Math.sin(k * TAU * 1.5);
        break;
      }
    }

    this.art.setTexture(useBack && this.scene.textures.exists('art:nurse-back') ? 'art:nurse-back' : 'art:nurse');
    this.art.setDisplaySize(this.baseW * (useBack && this.scene.textures.exists('art:nurse-back') ? 0.96 : 1), this.baseH);
    this.art.setFlipX(flip);
    this.art.setPosition(x, bob);
    this.art.setRotation(rot);
    this.art.setScale(this.art.scaleX * scaleX, this.art.scaleY * scaleY);
    this.drawShadow(1 + (this.anim === 'treat' || this.anim === 'exam' ? 0.05 * Math.sin(this.t * TAU * 1.15) : 0));

    // Effects layer (local coordinates, origin at the feet).
    const fx = this.fx;
    fx.clear();
    if (this.anim === 'treat' || this.anim === 'exam') {
      // Clipboard/check glints toward the patient while treating.
      for (let i = 0; i < 4; i++) {
        const phase = (this.t * 0.6 + i * 0.25) % 1;
        fillStar(fx, 24 * this.treatDir + this.treatDir * (16 + i * 9), -96 - i * 8 - phase * 22, 6 * (1 - phase * 0.5), 0xc8f7ff, 0.8 * (1 - phase));
      }
    }
    if (this.anim === 'thumbs_up') {
      fillStar(fx, -24, -176, 9, 0xffe27a, 0.95);
      fillStar(fx, 28, -150, 7, 0xffe27a, 0.85);
    }
    if (this.anim === 'concerned') {
      fx.lineStyle(3, 0xffb4a8, 0.9);
      fx.lineBetween(-4, -196, 4, -196);
      fx.lineBetween(0, -201, 0, -188);
      fx.fillCircle(0, -179, 2.6);
    }
    if (this.anim === 'happy' || this.anim === 'clipboard') {
      const a = 0.5 + 0.5 * Math.sin(this.t * TAU * 0.7);
      fillStar(fx, 26, -132 - 6 * a, 5.5, 0xfff0a8, 0.55 + 0.35 * a);
    }
    // Eyelids.
    if (this.blinkLeft > 0 && BLINK.nurse.eyes.length > 0) {
      const w = this.baseW;
      for (const eye of BLINK.nurse.eyes) {
        const ex = (eye.x - 0.5) * w * (flip ? -1 : 1);
        const ey = -this.baseH + eye.y * this.baseH;
        const ew = eye.w * w;
        const eh = eye.h * this.baseH;
        fx.fillStyle(Phaser.Display.Color.HexStringToColor(BLINK.nurse.skin).color, 1);
        fx.fillEllipse(ex, ey, ew * 1.05, eh * 1.08);
        fx.lineStyle(Math.max(2, eh * 0.2), 0x3a2418, 1);
        fx.lineBetween(ex - ew * 0.42, ey + eh * 0.1, ex + ew * 0.42, ey + eh * 0.1);
      }
    }
  }
}
