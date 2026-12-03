import {
  CabinetSchema,
  CabinetWire,
  Vec3Tuple,
  getPinWorldPosition,
} from '../data/cabinetSchema';

export interface RoutePoint {
  x: number;
  y: number;
  z: number;
}

export interface OrthogonalRoute {
  wireId: string;
  points: RoutePoint[];
  totalLength: number;
  segmentLengths: number[];
}

const EPS = 1e-6;

function dist3(a: RoutePoint, b: RoutePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Push a waypoint while guaranteeing strict axis-aligned (90-degree) orthogonal segments
 * and eliminating redundant collinear or zero-length points.
 */
function pushOrthogonal(points: RoutePoint[], next: RoutePoint): void {
  if (points.length === 0) {
    points.push(next);
    return;
  }
  const prev = points[points.length - 1];
  const dx = Math.abs(next.x - prev.x);
  const dy = Math.abs(next.y - prev.y);
  const dz = Math.abs(next.z - prev.z);

  if (dx < EPS && dy < EPS && dz < EPS) {
    return;
  }

  let cur = prev;
  if (dz >= EPS && (dx >= EPS || dy >= EPS)) {
    const midZ = { x: cur.x, y: cur.y, z: next.z };
    pushOrthogonal(points, midZ);
    cur = points[points.length - 1];
  }
  if (Math.abs(next.x - cur.x) >= EPS && Math.abs(next.y - cur.y) >= EPS) {
    const midX = { x: next.x, y: cur.y, z: cur.z };
    pushOrthogonal(points, midX);
    cur = points[points.length - 1];
  }

  const last = points[points.length - 1];
  if (dist3(last, next) < EPS) return;

  if (points.length >= 2) {
    const p0 = points[points.length - 2];
    const p1 = points[points.length - 1];
    const sameX = Math.abs(p0.x - p1.x) < EPS && Math.abs(p1.x - next.x) < EPS;
    const sameY = Math.abs(p0.y - p1.y) < EPS && Math.abs(p1.y - next.y) < EPS;
    const sameZ = Math.abs(p0.z - p1.z) < EPS && Math.abs(p1.z - next.z) < EPS;
    if ((sameX && sameY) || (sameX && sameZ) || (sameY && sameZ)) {
      points[points.length - 1] = next;
      return;
    }
  }

  points.push(next);
}

/**
 * Computes a deterministic, strictly 90-degree orthogonal 3D cable path through
 * dedicated DIN trunking corridors and staggered Z depth layers to eliminate visual overlap.
 */
export function computeOrthogonalRoute(
  schema: CabinetSchema,
  wire: CabinetWire,
): OrthogonalRoute {
  const fromComp = schema.components.find((c) => c.id === wire.from[0]);
  const toComp = schema.components.find((c) => c.id === wire.to[0]);
  if (!fromComp || !toComp) {
    throw new Error(`Invalid component reference in wire ${wire.id}`);
  }
  const fromPin = fromComp.pins.find((p) => p.id === wire.from[1]);
  const toPin = toComp.pins.find((p) => p.id === wire.to[1]);
  if (!fromPin || !toPin) {
    throw new Error(`Invalid pin reference in wire ${wire.id}`);
  }

  const startTuple: Vec3Tuple = getPinWorldPosition(fromComp, fromPin);
  const endTuple: Vec3Tuple = getPinWorldPosition(toComp, toPin);

  const start: RoutePoint = { x: startTuple[0], y: startTuple[1], z: startTuple[2] };
  const end: RoutePoint = { x: endTuple[0], y: endTuple[1], z: endTuple[2] };

  // Staggered Z plane separated by zLayer + laneOffset
  const zPlane = 0.62 + wire.zLayer * 0.052 + wire.laneOffset * 0.06;
  const { trunkY, trunkX } = schema.channels;

  const exitXFrom =
    fromPin.side === 'right'
      ? start.x + 0.16
      : fromPin.side === 'left'
        ? start.x - 0.16
        : start.x;
  const exitYFrom =
    fromPin.side === 'bottom'
      ? start.y - 0.16
      : fromPin.side === 'top'
        ? start.y + 0.16
        : start.y;

  const entryXTo =
    toPin.side === 'right'
      ? end.x + 0.16
      : toPin.side === 'left'
        ? end.x - 0.16
        : end.x;
  const entryYTo =
    toPin.side === 'bottom'
      ? end.y - 0.16
      : toPin.side === 'top'
        ? end.y + 0.16
        : end.y;

  const pts: RoutePoint[] = [];
  pushOrthogonal(pts, start);
  pushOrthogonal(pts, { x: start.x, y: start.y, z: zPlane });
  pushOrthogonal(pts, { x: exitXFrom, y: exitYFrom, z: zPlane });

  switch (wire.corridor) {
    case 'UPPER_POWER_TRUNK': {
      const busX = trunkX.leftFieldBus + wire.laneOffset * 0.5;
      const busY = trunkY.upperPower + wire.laneOffset * 0.55;
      pushOrthogonal(pts, { x: busX, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'UPPER_RULER_TRUNK': {
      const busX = trunkX.leftFieldBus + 0.12 + wire.laneOffset * 0.45;
      const busY = trunkY.upperRuler + wire.laneOffset * 0.45;
      pushOrthogonal(pts, { x: busX, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'DIRECT_LEFT_CHANNEL': {
      const busX = trunkX.leftFieldBus + wire.laneOffset * 0.65;
      pushOrthogonal(pts, { x: busX, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: entryYTo, z: zPlane });
      break;
    }

    case 'MID_CONTROL_TRUNK': {
      const busXLeft = trunkX.leftFieldBus + 0.16 + wire.laneOffset * 0.55;
      const busYMid = trunkY.midControl + wire.laneOffset * 0.55;
      const busXRight = trunkX.midSplitChannel + wire.laneOffset * 0.55;
      pushOrthogonal(pts, { x: busXLeft, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: busYMid, z: zPlane });
      pushOrthogonal(pts, { x: busXRight, y: busYMid, z: zPlane });
      pushOrthogonal(pts, { x: busXRight, y: entryYTo, z: zPlane });
      break;
    }

    case 'RIGHT_ACTUATOR_TRUNK': {
      const busXRight = trunkX.rightOutputChannel + wire.laneOffset * 0.9;
      pushOrthogonal(pts, { x: busXRight, y: exitYFrom, z: zPlane });
      if (toPin.side === 'bottom') {
        const busYBottom = trunkY.bottomBus + wire.laneOffset * 0.45;
        pushOrthogonal(pts, { x: busXRight, y: busYBottom, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: busYBottom, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      } else {
        pushOrthogonal(pts, { x: busXRight, y: entryYTo, z: zPlane });
      }
      break;
    }

    case 'LOWER_ACTUATOR_TRUNK': {
      const busXSource =
        fromPin.side === 'right'
          ? fromComp.id === 'pw350'
            ? trunkX.leftFieldBus + 0.22
            : trunkX.rightOutputChannel + 0.2 + wire.laneOffset * 0.45
          : trunkX.midSplitChannel;
      if (toPin.side === 'bottom') {
        const busYBottom = trunkY.bottomBus + wire.laneOffset * 0.45;
        pushOrthogonal(pts, { x: busXSource, y: exitYFrom, z: zPlane });
        pushOrthogonal(pts, { x: busXSource, y: busYBottom, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: busYBottom, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      } else {
        const busYLower = trunkY.lowerActuator + wire.laneOffset * 0.55;
        const busXDest =
          toPin.side === 'top'
            ? entryXTo
            : trunkX.midSplitChannel + 0.08 + wire.laneOffset * 0.45;
        pushOrthogonal(pts, { x: busXSource, y: exitYFrom, z: zPlane });
        pushOrthogonal(pts, { x: busXSource, y: busYLower, z: zPlane });
        pushOrthogonal(pts, { x: busXDest, y: busYLower, z: zPlane });
        pushOrthogonal(pts, { x: busXDest, y: entryYTo, z: zPlane });
      }
      break;
    }

    case 'CENTER_DROP_TRUNK': {
      const midY = (exitYFrom + entryYTo) * 0.5;
      pushOrthogonal(pts, { x: exitXFrom, y: midY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: midY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'BOTTOM_TEMP_TRUNK': {
      const busXLeft = trunkX.leftFieldBus + 0.2;
      const busYBottom = trunkY.bottomBus + wire.laneOffset * 0.4;
      const busXUp = trunkX.midSplitChannel - 0.06;
      const busYClear = trunkY.lowerActuator + 0.18;
      pushOrthogonal(pts, { x: busXLeft, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: busYBottom, z: zPlane });
      pushOrthogonal(pts, { x: busXUp, y: busYBottom, z: zPlane });
      pushOrthogonal(pts, { x: busXUp, y: busYClear, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYClear, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'STRONG_PROP_BRIDGE': {
      // Crosses cleanly across the EMC bridge channel into the Right Proportional Valve bay
      const busXBridge = trunkX.emcBridgeChannel + wire.laneOffset * 0.85;
      pushOrthogonal(pts, { x: busXBridge, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busXBridge, y: entryYTo, z: zPlane });
      break;
    }

    case 'STRONG_POWER_BRIDGE': {
      // Routes AC contactor command out of EK112T top HV port into Strong Power section
      const busY = trunkY.lowerActuator - 0.16;
      const busXBridge = trunkX.emcBridgeChannel + 0.16;
      pushOrthogonal(pts, { x: exitXFrom, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: busXBridge, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: busXBridge, y: entryYTo, z: zPlane });
      break;
    }

    case 'OVERLOAD_RETURN_TRUNK': {
      // Routes thermal overload feedback O.L. cleanly over upper trunk back to MC600AM X27
      const busXRight = trunkX.emcBridgeChannel - 0.16;
      const busYTop = trunkY.upperRuler - 0.12;
      const busXLeft = trunkX.midSplitChannel - 0.14;
      pushOrthogonal(pts, { x: busXRight, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busXRight, y: busYTop, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: busYTop, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: entryYTo, z: zPlane });
      break;
    }
  }

  pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
  pushOrthogonal(pts, { x: end.x, y: end.y, z: zPlane });
  pushOrthogonal(pts, end);

  const segmentLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = dist3(pts[i], pts[i + 1]);
    segmentLengths.push(len);
    totalLength += len;
  }

  return {
    wireId: wire.id,
    points: pts,
    totalLength,
    segmentLengths,
  };
}

/**
 * Samples a 3D position along an orthogonal route for normalized progress t in [0, 1].
 */
export function sampleRouteAt(route: OrthogonalRoute, t: number): RoutePoint {
  const clamped = Math.max(0, Math.min(1, t));
  if (route.points.length === 0) return { x: 0, y: 0, z: 0 };
  if (route.points.length === 1 || route.totalLength <= EPS || clamped <= 0) {
    return { ...route.points[0] };
  }
  if (clamped >= 1) {
    return { ...route.points[route.points.length - 1] };
  }

  const targetDist = clamped * route.totalLength;
  let accum = 0;
  for (let i = 0; i < route.segmentLengths.length; i++) {
    const segLen = route.segmentLengths[i];
    if (accum + segLen >= targetDist || i === route.segmentLengths.length - 1) {
      const localT = segLen > EPS ? (targetDist - accum) / segLen : 0;
      const a = route.points[i];
      const b = route.points[i + 1];
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
        z: a.z + (b.z - a.z) * localT,
      };
    }
    accum += segLen;
  }
  return { ...route.points[route.points.length - 1] };
}

/**
 * Pure validator verifying that every segment in a route changes at most ONE coordinate axis (strict 90° orthogonality).
 */
export function isStrictlyOrthogonal(route: OrthogonalRoute): boolean {
  if (route.points.length < 2) return false;
  for (let i = 0; i < route.points.length - 1; i++) {
    const a = route.points[i];
    const b = route.points[i + 1];
    if (
      !Number.isFinite(a.x) ||
      !Number.isFinite(a.y) ||
      !Number.isFinite(a.z) ||
      !Number.isFinite(b.x) ||
      !Number.isFinite(b.y) ||
      !Number.isFinite(b.z)
    ) {
      return false;
    }
    let changedAxes = 0;
    if (Math.abs(b.x - a.x) > 1e-4) changedAxes++;
    if (Math.abs(b.y - a.y) > 1e-4) changedAxes++;
    if (Math.abs(b.z - a.z) > 1e-4) changedAxes++;
    if (changedAxes !== 1) {
      return false;
    }
  }
  return true;
}
