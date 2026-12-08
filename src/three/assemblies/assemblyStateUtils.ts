export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function moveToward(cur: number, target: number, step: number): number {
  if (Math.abs(target - cur) <= step) return target;
  return cur + Math.sign(target - cur) * step;
}

export function rampToward(
  cur: number,
  target: number,
  riseRate: number,
  fallRate: number,
  dt: number,
): number {
  if (cur < target) return Math.min(target, cur + dt * riseRate);
  if (cur > target) return Math.max(target, cur - dt * fallRate);
  return cur;
}

export function wrapAngleRad(rad: number): number {
  const twoPi = Math.PI * 2;
  return ((rad % twoPi) + twoPi) % twoPi;
}

export function createPartFinder<T extends { id: string }>(
  parts: readonly T[],
): (id: T['id'] | null | undefined) => T | undefined {
  const byId = new Map<string, T>(parts.map((p) => [p.id, p]));
  return (id) => (id ? byId.get(id) : undefined);
}
