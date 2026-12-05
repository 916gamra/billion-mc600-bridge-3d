export interface PipePoint3 {
  x: number;
  y: number;
  z: number;
}

const EPS = 1e-5;

function dist3(a: PipePoint3, b: PipePoint3): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Guarantees every segment between successive waypoints is strictly axis-aligned (90° bends only),
 * matching industrial steel & copper hydraulic pipe bending standards.
 */
export function buildStrict90PipeWaypoints(rawWaypoints: readonly PipePoint3[]): PipePoint3[] {
  const pts: PipePoint3[] = [];
  const push = (next: PipePoint3) => {
    if (pts.length === 0) {
      pts.push({ ...next });
      return;
    }
    const prev = pts[pts.length - 1];
    const dx = Math.abs(next.x - prev.x);
    const dy = Math.abs(next.y - prev.y);
    const dz = Math.abs(next.z - prev.z);
    if (dx < EPS && dy < EPS && dz < EPS) return;

    // Split diagonal jumps deterministically into orthogonal 90° steps (X -> Y -> Z)
    let cur = prev;
    if (dx >= EPS && (dy >= EPS || dz >= EPS)) {
      push({ x: next.x, y: cur.y, z: cur.z });
      cur = pts[pts.length - 1];
    }
    if (Math.abs(next.y - cur.y) >= EPS && Math.abs(next.z - cur.z) >= EPS) {
      push({ x: cur.x, y: next.y, z: cur.z });
    }

    const last = pts[pts.length - 1];
    if (dist3(last, next) < EPS) return;

    // Collapse collinear intermediate waypoints
    if (pts.length >= 2) {
      const p0 = pts[pts.length - 2];
      const p1 = pts[pts.length - 1];
      const sameX = Math.abs(p0.x - p1.x) < EPS && Math.abs(p1.x - next.x) < EPS;
      const sameY = Math.abs(p0.y - p1.y) < EPS && Math.abs(p1.y - next.y) < EPS;
      const sameZ = Math.abs(p0.z - p1.z) < EPS && Math.abs(p1.z - next.z) < EPS;
      if ((sameX && sameY) || (sameX && sameZ) || (sameY && sameZ)) {
        pts[pts.length - 1] = { ...next };
        return;
      }
    }

    pts.push({ ...next });
  };

  for (const wp of rawWaypoints) {
    push(wp);
  }
  return pts;
}

/**
 * Verifies that every consecutive segment in a rigid pipe polyline changes strictly ONE coordinate axis.
 */
export function isPipeStrictly90Orthogonal(points: readonly PipePoint3[]): boolean {
  if (points.length < 2) return false;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    let axes = 0;
    if (Math.abs(b.x - a.x) > 1e-4) axes++;
    if (Math.abs(b.y - a.y) > 1e-4) axes++;
    if (Math.abs(b.z - a.z) > 1e-4) axes++;
    if (axes !== 1) return false;
  }
  return true;
}

/**
 * Generates an industrial filleted 90° bend polyline (tight realistic bend radius at every 90° elbow)
 * for smooth Three.js TubeGeometry extrusion without jagged miters.
 */
export function buildFilleted90PipePolyline(
  orthogonalWaypoints: readonly PipePoint3[],
  bendRadius = 0.065,
  arcSegments = 5,
): PipePoint3[] {
  const clean = buildStrict90PipeWaypoints(orthogonalWaypoints);
  if (clean.length <= 2) return clean;

  const out: PipePoint3[] = [clean[0]];

  for (let i = 1; i < clean.length - 1; i++) {
    const prev = clean[i - 1];
    const curr = clean[i];
    const next = clean[i + 1];

    const dIn = dist3(prev, curr);
    const dOut = dist3(curr, next);
    const r = Math.min(bendRadius, dIn * 0.42, dOut * 0.42);

    if (r < 1e-4) {
      out.push(curr);
      continue;
    }

    const uIn = {
      x: (prev.x - curr.x) / dIn,
      y: (prev.y - curr.y) / dIn,
      z: (prev.z - curr.z) / dIn,
    };
    const uOut = {
      x: (next.x - curr.x) / dOut,
      y: (next.y - curr.y) / dOut,
      z: (next.z - curr.z) / dOut,
    };

    const pStart = {
      x: curr.x + uIn.x * r,
      y: curr.y + uIn.y * r,
      z: curr.z + uIn.z * r,
    };
    const pEnd = {
      x: curr.x + uOut.x * r,
      y: curr.y + uOut.y * r,
      z: curr.z + uOut.z * r,
    };

    // Quadratic Bezier fillet tangent to both orthogonal legs at exactly `r` from the 90° corner
    for (let s = 0; s <= arcSegments; s++) {
      const t = s / arcSegments;
      const mt = 1 - t;
      out.push({
        x: mt * mt * pStart.x + 2 * mt * t * curr.x + t * t * pEnd.x,
        y: mt * mt * pStart.y + 2 * mt * t * curr.y + t * t * pEnd.y,
        z: mt * mt * pStart.z + 2 * mt * t * curr.z + t * t * pEnd.z,
      });
    }
  }

  out.push(clean[clean.length - 1]);
  return out;
}

/**
 * Computes a realistic sagging braided flexible hydraulic hose curve (`Flexible hydraulique`)
 * between two crimped steel ferrule endpoints, with natural gravity drape & clearance bulge.
 */
export function buildFlexibleHosePoints(
  start: PipePoint3,
  end: PipePoint3,
  startDir: PipePoint3,
  endDir: PipePoint3,
  sagY = 0.22,
  bulgeZ = 0,
  samples = 18,
): PipePoint3[] {
  const span = dist3(start, end);
  const handle = Math.max(0.18, Math.min(0.75, span * 0.34));
  const c1: PipePoint3 = {
    x: start.x + startDir.x * handle,
    y: start.y + startDir.y * handle - sagY,
    z: start.z + startDir.z * handle + bulgeZ,
  };
  const c2: PipePoint3 = {
    x: end.x + endDir.x * handle,
    y: end.y + endDir.y * handle - sagY,
    z: end.z + endDir.z * handle + bulgeZ,
  };

  const pts: PipePoint3[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const mt = 1 - t;
    pts.push({
      x:
        mt * mt * mt * start.x +
        3 * mt * mt * t * c1.x +
        3 * mt * t * t * c2.x +
        t * t * t * end.x,
      y:
        mt * mt * mt * start.y +
        3 * mt * mt * t * c1.y +
        3 * mt * t * t * c2.y +
        t * t * t * end.y,
      z:
        mt * mt * mt * start.z +
        3 * mt * mt * t * c1.z +
        3 * mt * t * t * c2.z +
        t * t * t * end.z,
    });
  }
  return pts;
}

/**
 * Transforms a local 3D attachment point (e.g. a hydraulic cylinder port) inside a group
 * positioned at `(originX, originY, 0)` with Z-rotation `angleZ` into world coordinates.
 */
export function transformLocalPointXY(
  originX: number,
  originY: number,
  angleZ: number,
  localX: number,
  localY: number,
  localZ = 0,
): PipePoint3 {
  const c = Math.cos(angleZ);
  const s = Math.sin(angleZ);
  return {
    x: originX + localX * c - localY * s,
    y: originY + localX * s + localY * c,
    z: localZ,
  };
}

/**
 * Rotates a local 3D port outward direction vector around Z by `angleZ` into world coordinates.
 */
export function transformLocalDirXY(
  angleZ: number,
  dirX: number,
  dirY: number,
  dirZ = 0,
): PipePoint3 {
  const c = Math.cos(angleZ);
  const s = Math.sin(angleZ);
  return {
    x: dirX * c - dirY * s,
    y: dirX * s + dirY * c,
    z: dirZ,
  };
}

