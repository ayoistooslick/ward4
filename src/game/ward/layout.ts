/**
 * Logical 1280 × 720 ward geometry, shared by the simulation and the renderer.
 * Pure data + path helpers so the simulation can run without Phaser.
 */

export type BedId = 'A' | 'B' | 'C' | 'D';
export type Point = { x: number; y: number };

export const WORLD = { width: 1280, height: 720 };

/** Logical floor area (below the back wall). */
export const FLOOR = { top: 150, bottom: 720 };

/** Nurse home / nurse-station spot. */
export const HOME: Point = { x: 1000, y: 215 };

/** Walking speed in logical pixels per second (tuned with tests). */
export const SPEED = 340;

/** Where the nurse stands while treating each bed. */
export const STANDS: Record<BedId, Point> = {
  A: { x: 475, y: 350 },
  B: { x: 475, y: 628 },
  C: { x: 740, y: 392 },
  D: { x: 740, y: 684 },
};

/** Bed hit area (logical) and art placement (centre + target size). */
export const BEDS: Record<BedId, { rect: { x: number; y: number; w: number; h: number }; art: { cx: number; cy: number; w: number; h: number } }> = {
  A: { rect: { x: 45, y: 142, w: 410, h: 224 }, art: { cx: 248, cy: 252, w: 420, h: 232 } },
  B: { rect: { x: 45, y: 440, w: 410, h: 226 }, art: { cx: 248, cy: 553, w: 420, h: 232 } },
  C: { rect: { x: 535, y: 140, w: 415, h: 226 }, art: { cx: 742, cy: 252, w: 420, h: 232 } },
  D: { rect: { x: 535, y: 442, w: 415, h: 226 }, art: { cx: 742, cy: 555, w: 420, h: 232 } },
};

export const BED_IDS: BedId[] = ['A', 'B', 'C', 'D'];

export type NavNode = 'H' | 'R1' | 'R2' | 'V2' | 'V3' | 'A' | 'B' | 'C' | 'D';

export const NAV: Record<NavNode, Point> = {
  H: HOME,
  R1: { x: 988, y: 392 },
  R2: { x: 988, y: 684 },
  V2: { x: 475, y: 392 },
  V3: { x: 475, y: 684 },
  A: STANDS.A,
  B: STANDS.B,
  C: STANDS.C,
  D: STANDS.D,
};

/** Free-floor corridor edges. Every segment stays clear of all four bed rectangles. */
const EDGES: Array<[NavNode, NavNode]> = [
  ['H', 'R1'],
  ['R1', 'R2'],
  ['R1', 'V2'],
  ['R1', 'C'],
  ['R2', 'V3'],
  ['R2', 'D'],
  ['V2', 'V3'],
  ['V2', 'A'],
  ['V2', 'B'],
  ['V2', 'C'],
  ['V3', 'B'],
  ['V3', 'D'],
];

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const ADJ: Record<NavNode, Array<{ to: NavNode; len: number }>> = (() => {
  const adj = {} as Record<NavNode, Array<{ to: NavNode; len: number }>>;
  for (const key of Object.keys(NAV) as NavNode[]) adj[key] = [];
  for (const [a, b] of EDGES) {
    const len = dist(NAV[a], NAV[b]);
    adj[a].push({ to: b, len });
    adj[b].push({ to: a, len });
  }
  return adj;
})();

/** Dijkstra on the small corridor graph; returns the polyline of points. */
export function findPath(from: NavNode, to: NavNode): Point[] {
  if (from === to) return [{ ...NAV[to] }];
  const nodes = Object.keys(NAV) as NavNode[];
  const d = new Map<NavNode, number>();
  const prev = new Map<NavNode, NavNode>();
  const done = new Set<NavNode>();
  for (const n of nodes) d.set(n, Infinity);
  d.set(from, 0);
  while (true) {
    let cur: NavNode | null = null;
    let best = Infinity;
    for (const n of nodes) {
      if (!done.has(n) && (d.get(n) ?? Infinity) < best) {
        best = d.get(n) ?? Infinity;
        cur = n;
      }
    }
    if (cur === null) break;
    if (cur === to) break;
    done.add(cur);
    for (const edge of ADJ[cur]) {
      if (done.has(edge.to)) continue;
      const alt = (d.get(cur) ?? Infinity) + edge.len;
      if (alt < (d.get(edge.to) ?? Infinity) - 1e-9) {
        d.set(edge.to, alt);
        prev.set(edge.to, cur);
      }
    }
  }
  const out: NavNode[] = [];
  let cur: NavNode | null = to;
  while (cur) {
    out.unshift(cur);
    cur = prev.get(cur) ?? null;
  }
  if (out[0] !== from) throw new Error(`No path from ${from} to ${to}`);
  return simplify(out.map((n) => ({ ...NAV[n] })));
}

/** Remove collinear intermediate points. */
function simplify(points: Point[]): Point[] {
  if (points.length <= 2) return points;
  const out: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = out[out.length - 1];
    const b = points[i];
    const c = points[i + 1];
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(cross) > 0.5) out.push(b);
  }
  out.push(points[points.length - 1]);
  return out;
}

export function polylineLength(points: Point[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += dist(points[i - 1], points[i]);
  return len;
}

/** Interpolate a position along a polyline at distance `travelled`. */
export function pointAlong(points: Point[], travelled: number): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return { ...points[0] };
  let remain = Math.max(0, travelled);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const seg = dist(a, b);
    if (remain <= seg || i === points.length - 1) {
      const k = seg <= 0 ? 1 : Math.min(1, remain / seg);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
    remain -= seg;
  }
  return { ...points[points.length - 1] };
}

/** Segment/rect intersection used by tests to prove corridors stay clear of beds. */
export function segmentIntersectsRect(a: Point, b: Point, rect: { x: number; y: number; w: number; h: number }, pad = 0): boolean {
  const minX = rect.x - pad;
  const maxX = rect.x + rect.w + pad;
  const minY = rect.y - pad;
  const maxY = rect.y + rect.h + pad;
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - minX, maxX - a.x, a.y - minY, maxY - a.y];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-12) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

export function nearestNavNode(p: Point): NavNode {
  let best: NavNode = 'H';
  let bestD = Infinity;
  for (const n of Object.keys(NAV) as NavNode[]) {
    const d = dist(p, NAV[n]);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}
