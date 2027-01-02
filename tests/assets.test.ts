import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PATIENTS, ROUNDS, NURSE } from '../src/game/data/cast.ts';
import { BEDS, BED_IDS, FLOOR, HOME, STANDS } from '../src/game/ward/layout.ts';

const ART_DIR = path.resolve('public/assets/art');

function pngInfo(file: string): { width: number; height: number; colorType: number } {
  const b = fs.readFileSync(file);
  const sig = b.subarray(0, 8).toString('hex');
  if (sig !== '89504e470d0a1a0a') throw new Error(`${file} is not a PNG`);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), colorType: b[25] };
}

describe('production artwork', () => {
  it('ships all 13 character illustrations plus the ward background', () => {
    const required = ['nurse', ...PATIENTS.map((p) => p.id), 'ward'];
    for (const name of required) {
      const file = path.join(ART_DIR, `${name}.png`);
      expect(fs.existsSync(file), `missing ${file}`).toBe(true);
      const info = pngInfo(file);
      expect(info.width).toBeGreaterThan(200);
      expect(info.height).toBeGreaterThan(200);
      if (name !== 'ward') expect(info.colorType, `${name} needs alpha (RGBA)`).toBe(6);
    }
    // Ward is a 16:9 backdrop at 2x game resolution or similar.
    const ward = pngInfo(path.join(ART_DIR, 'ward.png'));
    expect(ward.width).toBeGreaterThanOrEqual(1280);
    expect(ward.height).toBeGreaterThanOrEqual(720);
    expect(Math.abs(ward.width / ward.height - 16 / 9)).toBeLessThan(0.06);
  });

  it('uses the expected 2x sprite dimensions', () => {
    for (const p of PATIENTS) {
      const info = pngInfo(path.join(ART_DIR, `${p.id}.png`));
      expect(info.width, `${p.id} width`).toBeGreaterThanOrEqual(700);
      expect(info.width).toBeLessThanOrEqual(900);
      expect(info.height).toBeGreaterThanOrEqual(300);
      expect(info.height).toBeLessThanOrEqual(700);
    }
    const nurse = pngInfo(path.join(ART_DIR, 'nurse.png'));
    expect(nurse.height).toBeGreaterThanOrEqual(800);
    expect(nurse.width).toBeGreaterThanOrEqual(200);
    expect(nurse.width).toBeLessThanOrEqual(500);
  });

  it('has removed the obsolete placeholder character files', () => {
    expect(fs.existsSync('tools/character_factory.py')).toBe(false);
    expect(fs.existsSync('public/assets/characters')).toBe(false);
    expect(fs.existsSync('src/characters')).toBe(false);
  });
});

describe('static runtime files', () => {
  it('has a same-origin connectivity resource', () => {
    const file = path.resolve('public/connectivity.json');
    expect(fs.existsSync(file)).toBe(true);
    expect(JSON.parse(fs.readFileSync(file, 'utf8')).ok).toBe(true);
  });

  it('ships the original audio set (music, ambience and effects)', () => {
    const names = [
      'music',
      'ambient',
      'ui',
      'select',
      'walk',
      'treatStart',
      'treatDone',
      'shiftClear',
      'shiftLoss',
      'death',
      'pause',
      'resume',
    ];
    for (const name of names) {
      const file = path.resolve('public/audio', `${name}.mp3`);
      expect(fs.existsSync(file), `missing ${file}`).toBe(true);
      expect(fs.statSync(file).size, `${name} size`).toBeGreaterThan(2000);
    }
  });

  it('does not load external runtime resources in index.html', () => {
    const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
    const urls = html.match(/(?:src|href)=["']https?:\/\/[^"']+/g) ?? [];
    expect(urls).toEqual([]);
    expect(html).not.toMatch(/@import\s+url\(["']?https?:/);
  });
});

describe('cast and form content', () => {
  it('keeps the locked nurse identity data', () => {
    expect(NURSE.id).toBe('nurse');
    for (const token of ['auburn', 'blue eyes', 'white knee-length lab coat', 'magenta', 'charcoal', 'clipboard']) {
      expect(NURSE.art.toLowerCase()).toContain(token);
    }
  });

  it('pre-shift form lines match the scope exactly and never leak diagnosis or deadlines', () => {
    const expected: Record<string, string> = {
      paul: 'He says his chest feels tight.',
      ivan: 'There is something on his leg.',
      sophie: 'Everything hurts.',
      derek: 'He cannot stop coughing.',
      ellen: 'She says she is only sleepy.',
      noah: 'His face is swelling.',
      claire: "My chest. I can't breathe.",
      marcus: 'He says his stomach is bothering him.',
      grace: 'She keeps saying her head feels strange.',
      leo: 'He says he cannot get enough air.',
      amara: 'She feels sick and dizzy.',
      ben: 'His arm is hurting badly.',
    };
    const ages: Record<string, number> = {
      paul: 47, ivan: 19, sophie: 33, derek: 26, ellen: 54, noah: 16, claire: 28, marcus: 41, grace: 62, leo: 23, amara: 35, ben: 30,
    };
    const forbidden = [
      'heart attack', 'venom', 'venomous', 'snake', 'malaria', 'severe pain', 'stroke', 'anaphylaxis', 'panic attack',
      'stomach illness', 'brain bleed', 'asthma', 'dehydration', 'fracture', 'dead at', '10s', '25s', 'deadline',
      'critical', 'priority', 'fatal', 'not fatal',
    ];
    for (const p of PATIENTS) {
      expect(p.form).toBe(expected[p.id]);
      expect(p.age).toBe(ages[p.id]);
      const lower = p.form.toLowerCase();
      for (const word of forbidden) expect(lower, `${p.id} form leaks "${word}"`).not.toContain(word);
    }
  });

  it('rounds contain four unique patients on beds A-D', () => {
    for (const r of [1, 2, 3] as const) {
      expect(ROUNDS[r]).toHaveLength(4);
      expect(ROUNDS[r].map((p) => p.bed)).toEqual(['A', 'B', 'C', 'D']);
      expect(new Set(ROUNDS[r].map((p) => p.id)).size).toBe(4);
    }
    expect(BED_IDS).toEqual(['A', 'B', 'C', 'D']);
  });
});

describe('ward layout', () => {
  it('keeps all four beds inside the floor and leaves the home spot clear', () => {
    for (const bed of BED_IDS) {
      const r = BEDS[bed].rect;
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(1280);
      expect(r.y).toBeGreaterThanOrEqual(FLOOR.top - 10);
      expect(r.y + r.h).toBeLessThanOrEqual(FLOOR.bottom);
      // Nurse stand point is inside the floor and near its bed.
      const s = STANDS[bed];
      expect(s.y).toBeGreaterThan(FLOOR.top);
      expect(s.y).toBeLessThan(FLOOR.bottom);
      expect(Math.hypot(s.x - BEDS[bed].art.cx, s.y - BEDS[bed].art.cy)).toBeLessThan(330);
    }
    expect(HOME.x).toBeGreaterThan(900);
    expect(HOME.y).toBeGreaterThan(FLOOR.top);
  });
});
