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
          ? trunkX.rightOutputChannel + 0.2 + wire.laneOffset * 0.45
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
      const midY = (exitYFrom + entryYTo) * 0.5 + wire.laneOffset * 0.5;
      pushOrthogonal(pts, { x: exitXFrom, y: midY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: midY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'BOTTOM_TEMP_TRUNK': {
      const busXLeft = trunkX.leftFieldBus + 0.2 + wire.laneOffset * 0.35;
      const busYBottom = trunkY.bottomBus + wire.laneOffset * 0.45;
      const busXUp = trunkX.midSplitChannel - 0.06 + wire.laneOffset * 0.35;
      const busYClear = trunkY.lowerActuator + 0.18 + wire.laneOffset * 0.35;
      pushOrthogonal(pts, { x: busXLeft, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: busYBottom, z: zPlane });
      pushOrthogonal(pts, { x: busXUp, y: busYBottom, z: zPlane });
      pushOrthogonal(pts, { x: busXUp, y: busYClear, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYClear, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'STRONG_PROP_BRIDGE': {
      // Routes ±P1, ±F1, ±P2 cleanly across EMC bridge into VFD-VJ lower grommet tray (below closed cover rim y=-1.35)
      const busXBridge = trunkX.emcBridgeChannel + wire.laneOffset * 0.85;
      const trayY = -1.44 + wire.laneOffset * 0.35;
      pushOrthogonal(pts, { x: busXBridge, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busXBridge, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'STRONG_POWER_BRIDGE': {
      // Routes EK112T R0 (220V AC) & T06 (24V MI1/RUN) across lower EMC bridge into VFD-VJ lower-center green PCB row
      const busY = -1.58 + wire.laneOffset * 0.45;
      const busXBridge = trunkX.emcBridgeChannel + 0.16 + wire.laneOffset * 0.4;
      pushOrthogonal(pts, { x: exitXFrom, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: busXBridge, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'OVERLOAD_RETURN_TRUNK': {
      // Exits VFD-VJ lower-right 3-pin RA/RB/RC relay block downward below cover rim, left to EMC bridge, up to MC600AM X27
      const trayY = -1.5;
      const busXRight = trunkX.emcBridgeChannel - 0.18;
      const busYTop = trunkY.upperRuler - 0.12;
      const busXLeft = trunkX.midSplitChannel - 0.14;
      pushOrthogonal(pts, { x: exitXFrom, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: busXRight, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: busXRight, y: busYTop, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: busYTop, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: entryYTo, z: zPlane });
      break;
    }

    case 'CAN_SERVO_BRIDGE': {
      // Routes CAN CAH/CAL across top bridge, down EMC vertical channel into VFD-VJ lower-center T+/T- green terminal
      const busYTop = trunkY.upperRuler + 0.1 + wire.laneOffset * 0.5;
      const busXBridge = trunkX.emcBridgeChannel - 0.09 + wire.laneOffset * 0.45;
      const trayY = -1.54 + wire.laneOffset * 0.3;
      pushOrthogonal(pts, { x: exitXFrom, y: busYTop, z: zPlane });
      pushOrthogonal(pts, { x: busXBridge, y: busYTop, z: zPlane });
      pushOrthogonal(pts, { x: busXBridge, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'AC_SUPPLY_TRUNK': {
      const outerLeftX = -5.78 + wire.laneOffset * 0.7;
      const gapY = 0.62 + wire.laneOffset * 0.6;
      const busXLeft = trunkX.leftFieldBus - 0.16 + wire.laneOffset * 0.5;
      const busYLower = trunkY.lowerActuator - 0.08 + wire.laneOffset * 0.5;
      pushOrthogonal(pts, { x: outerLeftX, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: outerLeftX, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: busYLower, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYLower, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'LRS_TO_UPPER_TRUNK': {
      // Exits bottom of MEAN WELL LRS-350-24 into LRS–KM gap, rises up left vertical duct to upper power trunk
      const gapY = 0.34 + wire.laneOffset * 0.55;
      const busX = trunkX.leftFieldBus + wire.laneOffset * 0.45;
      const busY = trunkY.upperPower + wire.laneOffset * 0.5;
      pushOrthogonal(pts, { x: exitXFrom, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'LRS_TO_LEFT_BARRIER': {
      // Exits bottom of LRS-350-24 (+V2 / -V2) cleanly across gap to MC600AM left +24V / XCOM barrier rails
      const gapY = 0.14 + wire.laneOffset * 0.65;
      const busX = trunkX.midSplitChannel + wire.laneOffset * 0.5;
      pushOrthogonal(pts, { x: exitXFrom, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: entryYTo, z: zPlane });
      break;
    }

    case 'LRS_TO_EK_TRUNK': {
      // Exits bottom of LRS-350-24 (+V3/-V3/AC L/AC N) into gap, down left duct to lower actuator trunk into EK112T top
      const gapY = -0.1 + wire.laneOffset * 0.7;
      const busX = trunkX.leftFieldBus + 0.14 + wire.laneOffset * 0.55;
      const busY = trunkY.lowerActuator + wire.laneOffset * 0.55;
      pushOrthogonal(pts, { x: exitXFrom, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'LRS_TO_CONTACTOR_DIRECT': {
      // Direct 220V AC Neutral drop inside the clean gap from LRS-350-24 bottom AC N to KM1/KM2 A2 top coil screws
      const midY = -0.34 + wire.laneOffset * 0.6;
      pushOrthogonal(pts, { x: exitXFrom, y: midY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: midY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'EK_TO_CONTACTOR_TRUNK': {
      // Routes isolated 220V AC R1/R2 commands from EK112T top HV header left through gap into KM1/KM2 A1 top coil screws
      const busYLow = trunkY.lowerActuator - 0.12 + wire.laneOffset * 0.45;
      const busX = trunkX.leftFieldBus - 0.18 + wire.laneOffset * 0.45;
      const gapY = -0.5 + wire.laneOffset * 0.5;
      pushOrthogonal(pts, { x: exitXFrom, y: busYLow, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busYLow, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: gapY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'MACHINE_TO_LEFT_X': {
      // Direct machine field harness (LS1–LS4 & B5 RPM) entering through bottom gland up left split channel to MC600AM X00–X15
      const busYBot = trunkY.bottomBus + 0.08 + wire.laneOffset * 0.45;
      const busX = trunkX.midSplitChannel + 0.04 + wire.laneOffset * 0.55;
      pushOrthogonal(pts, { x: exitXFrom, y: busYBot, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busYBot, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: entryYTo, z: zPlane });
      break;
    }

    case 'MACHINE_TO_UPPER_RULER': {
      // Direct linear ruler harness (REF+, 动模 AD1, 螺杆 AD2, ADG) up shielded left vertical duct to MC600AM top-left header
      const busYBot = trunkY.bottomBus - 0.14 + wire.laneOffset * 0.4;
      const busX = trunkX.leftFieldBus - 0.06 + wire.laneOffset * 0.45;
      const busYTop = trunkY.upperRuler + wire.laneOffset * 0.45;
      pushOrthogonal(pts, { x: exitXFrom, y: busYBot, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busYBot, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busYTop, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYTop, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'MACHINE_TO_BOTTOM_TC': {
      // Direct thermocouple K0+/K0- pair from bottom harness cleanly around EK112T left side into MC600AM bottom-left K0±
      const busYBot = trunkY.bottomBus + 0.18 + wire.laneOffset * 0.45;
      const busX = trunkX.midSplitChannel - 0.14 + wire.laneOffset * 0.4;
      const busYClear = trunkY.lowerActuator + 0.2 + wire.laneOffset * 0.35;
      pushOrthogonal(pts, { x: exitXFrom, y: busYBot, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busYBot, z: zPlane });
      pushOrthogonal(pts, { x: busX, y: busYClear, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYClear, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'EK_TO_MACHINE_YV': {
      // Isolated 24V DC hydraulic solenoid coil outputs from EK112T bottom straight down to BILLION machine YV harness
      const busYOut = -3.82 + wire.laneOffset * 0.5;
      pushOrthogonal(pts, { x: exitXFrom, y: busYOut, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYOut, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'MACHINE_TO_VFD_PRS': {
      // Shielded 0-10V oil pressure sensor feedback routed cleanly up the EMC shielded channel (avoiding 380V U/V/W bar!) into VFD-VJ PS/PRS IN
      const busYBot = -3.68;
      const busXShield = trunkX.emcBridgeChannel + 0.24;
      const trayY = -1.42;
      pushOrthogonal(pts, { x: exitXFrom, y: busYBot, z: zPlane });
      pushOrthogonal(pts, { x: busXShield, y: busYBot, z: zPlane });
      pushOrthogonal(pts, { x: busXShield, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'MC_MOTOR_TO_VFD_MI1': {
      // Legacy fallback corridor kept orthogonal
      const dropY = trunkY.lowerActuator + 0.06;
      const busXBridge = trunkX.emcBridgeChannel + 0.06;
      const trayY = -1.62;
      pushOrthogonal(pts, { x: exitXFrom, y: dropY, z: zPlane });
      pushOrthogonal(pts, { x: busXBridge, y: dropY, z: zPlane });
      pushOrthogonal(pts, { x: busXBridge, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: trayY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'MC_BOTTOM_TO_EK_X': {
      // Exact workshop routing: MC600AM bottom-right (T0..T5, M, OIL, Δ, Y, NC) down the right vertical duct and cleanly under EK112T into X00..X10
      const dropY = trunkY.lowerActuator + 0.14 + wire.laneOffset * 0.28;
      const busXRight = trunkX.rightOutputChannel - 0.14 + wire.laneOffset * 0.44;
      const busYUnderEk = -3.38 + wire.laneOffset * 0.26;
      pushOrthogonal(pts, { x: exitXFrom, y: dropY, z: zPlane });
      pushOrthogonal(pts, { x: busXRight, y: dropY, z: zPlane });
      pushOrthogonal(pts, { x: busXRight, y: busYUnderEk, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYUnderEk, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'MC_Y_TO_MACHINE_YV': {
      // Direct MC600AM right barrier outputs (Y00..Y17) down outer right output duct to BILLION hydraulic solenoids (YV3..YV18)
      const busXRight = trunkX.rightOutputChannel + 0.28 + wire.laneOffset * 0.45;
      const busYOut = -3.86 + wire.laneOffset * 0.36;
      pushOrthogonal(pts, { x: busXRight, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: busXRight, y: busYOut, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYOut, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'EK_R3_TO_LUBE_220V': {
      // Isolated 220V AC lubrication pump command from EK112T R3 (driven by OIL → X07) left around EK112T and along bottom channel to Pompe de Graissage
      const busYClear = trunkY.lowerActuator - 0.18;
      const busXLeft = trunkX.midSplitChannel - 0.24;
      const busYLow = -4.08;
      pushOrthogonal(pts, { x: exitXFrom, y: busYClear, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: busYClear, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: busYLow, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYLow, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'DPX_TO_REPARTITEUR': {
      // Routes 4 main 63A feeders (N, L1, L2, L3) cleanly from DPX3 160 bottom poles into Répartiteur 4P incomer bolts without crossing bars
      const gapY = -0.22 + wire.laneOffset * 0.42;
      pushOrthogonal(pts, { x: exitXFrom, y: gapY, z: zPlane });
      if (wire.to[1] === 'rep_l3_in') {
        // Skirt left outside Répartiteur bars into left-side L3 incomer bolt
        const sideX = 6.26;
        pushOrthogonal(pts, { x: sideX, y: gapY, z: zPlane });
        pushOrthogonal(pts, { x: sideX, y: entryYTo, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      } else if (wire.to[1] === 'rep_n_in') {
        // Skirt right outside Répartiteur bars down to bottom N incomer bolt
        const sideX = 9.5;
        pushOrthogonal(pts, { x: sideX, y: gapY, z: zPlane });
        pushOrthogonal(pts, { x: sideX, y: entryYTo - 0.1, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo - 0.1, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      } else {
        // L1 and L2 enter top-side incomer bolts cleanly from the DPX–Répartiteur gap
        pushOrthogonal(pts, { x: entryXTo, y: gapY, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      }
      break;
    }

    case 'REP_TO_VFD_380V': {
      // Routes 380V 3Ph (L1, L2, L3) from Répartiteur 4P through the VFD–Répartiteur vertical channel cleanly beneath VFD into R/L1, S/L2, T/L3
      const midX = 6.06 + wire.laneOffset * 0.55;
      const underVfdY = -2.82 - wire.laneOffset * 0.55;
      pushOrthogonal(pts, { x: midX, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: midX, y: underVfdY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: underVfdY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'REP_TO_KM_380V': {
      // Routes 380V 3Ph heater power around the clean outer perimeter power duct (right wall -> top perimeter -> left wall -> KM1 1/L1, 3/L2, 5/L3)
      const rightOuterX = 9.76 + wire.laneOffset * 0.5;
      const topPerimeterY = 3.75 + wire.laneOffset * 0.28;
      const leftOuterX = -6.04 - wire.laneOffset * 0.45;
      const kmDropY = -0.82 - wire.laneOffset * 0.35;
      pushOrthogonal(pts, { x: rightOuterX, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: rightOuterX, y: topPerimeterY, z: zPlane });
      pushOrthogonal(pts, { x: leftOuterX, y: topPerimeterY, z: zPlane });
      pushOrthogonal(pts, { x: leftOuterX, y: kmDropY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: kmDropY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'KM1_TO_KM2_JUMPER': {
      // Factory-style phase bridge (Pontage) between KM1 and KM2 power inputs, kept strictly below A1/A2 blue coil plates
      const bridgeY = -1.04 - wire.laneOffset * 0.32;
      pushOrthogonal(pts, { x: exitXFrom, y: bridgeY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: bridgeY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'REP_TO_LRS_220V': {
      // Routes 220V AC Live (L1) & Neutral (N) from Répartiteur 4P up right outer duct, across top perimeter, and down beside LRS-350-24 into AC L / AC N
      const rightOuterX = 10.06 + wire.laneOffset * 0.45;
      const topPerimeterY = 3.88 + wire.laneOffset * 0.24;
      const lrsRightX = -3.48 + wire.laneOffset * 0.35;
      const lrsGapY = 0.46 + wire.laneOffset * 0.35;
      pushOrthogonal(pts, { x: rightOuterX, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: rightOuterX, y: topPerimeterY, z: zPlane });
      pushOrthogonal(pts, { x: lrsRightX, y: topPerimeterY, z: zPlane });
      pushOrthogonal(pts, { x: lrsRightX, y: lrsGapY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: lrsGapY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'REP_TO_EK_220V': {
      // Routes 220V AC Live (L1→CTRL 6A) & Neutral (N→CTRL) from Répartiteur 4P cleanly to EK112T HV L / N without tapping LRS-350-24
      const rightOuterX = 9.94 + wire.laneOffset * 0.35;
      const topPerimeterY = 3.82 + wire.laneOffset * 0.2;
      const busXLeft = trunkX.leftFieldBus - 0.14 + wire.laneOffset * 0.35;
      const busYLower = trunkY.lowerActuator - 0.04 + wire.laneOffset * 0.3;
      pushOrthogonal(pts, { x: rightOuterX, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: rightOuterX, y: topPerimeterY, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: topPerimeterY, z: zPlane });
      pushOrthogonal(pts, { x: busXLeft, y: busYLower, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: busYLower, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'REP_TO_KM_NEUTRAL': {
      // Routes 220V AC Neutral directly from Répartiteur N→KM around outer perimeter into KM1 A2 coil terminal
      const rightOuterX = 10.22;
      const topPerimeterY = 3.98;
      const leftOuterX = -6.26;
      const kmNeutralY = -0.42;
      pushOrthogonal(pts, { x: rightOuterX, y: exitYFrom, z: zPlane });
      pushOrthogonal(pts, { x: rightOuterX, y: topPerimeterY, z: zPlane });
      pushOrthogonal(pts, { x: leftOuterX, y: topPerimeterY, z: zPlane });
      pushOrthogonal(pts, { x: leftOuterX, y: kmNeutralY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: kmNeutralY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'KM_NEUTRAL_JUMPER': {
      // Short factory neutral bridge (Pontage) directly between KM1 A2 and KM2 A2 inside the LRS–KM gap
      const bridgeY = -0.58 + wire.laneOffset * 0.25;
      pushOrthogonal(pts, { x: exitXFrom, y: bridgeY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: bridgeY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'PE_EARTH_TRUNK': {
      // Dedicated Yellow/Green Protective Earth (PE ⏚) & Single-Ended CAN Shield routing into the main PE busbar
      if (wire.from[0] === 'lrs350_24') {
        const gapY = -0.18;
        const busXLeft = trunkX.leftFieldBus - 0.28;
        const busYPe = -4.16;
        pushOrthogonal(pts, { x: exitXFrom, y: gapY, z: zPlane });
        pushOrthogonal(pts, { x: busXLeft, y: gapY, z: zPlane });
        pushOrthogonal(pts, { x: busXLeft, y: busYPe, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: busYPe, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      } else if (wire.from[0] === 'mc600am') {
        // Single-ended CAN shield drain from MC600AM CGND across top bridge and down EMC channel to PE busbar
        const busYTop = trunkY.upperRuler + 0.18;
        const busXBridge = trunkX.emcBridgeChannel + 0.34;
        const busYPe = -4.0;
        pushOrthogonal(pts, { x: exitXFrom, y: busYTop, z: zPlane });
        pushOrthogonal(pts, { x: busXBridge, y: busYTop, z: zPlane });
        pushOrthogonal(pts, { x: busXBridge, y: busYPe, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: busYPe, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      } else {
        // DELTA VFD-VJ PE chassis earth straight down to bottom PE busbar
        const busYPe = -4.08;
        pushOrthogonal(pts, { x: exitXFrom, y: busYPe, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: busYPe, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      }
      break;
    }

    case 'KM_TO_MOLD_STAR': {
      // Direct 380V 3-phase vertical drop from KM1/KM2 bottom outputs (2/T1, 4/T2, 6/T3) straight down into the two 3-resistor Star (Étoile) Mold Heating Banks
      const midY = -3.72 + wire.laneOffset * 0.35;
      pushOrthogonal(pts, { x: exitXFrom, y: midY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: midY, z: zPlane });
      pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      break;
    }

    case 'CUSTOM_DYNAMIC_AUTO': {
      // Clean 90° orthogonal routing for user-created Cabling Editor links via dedicated PVC ducts
      const involvesRelays =
        wire.from[0] === 'relays_k_bank' || wire.to[0] === 'relays_k_bank';
      const relayCorridorX = -6.34 + wire.laneOffset * 0.45;

      if (involvesRelays) {
        // Choose clear horizontal exit corridor that never crosses KM1/KM2 or MC600AM faces
        let sourceBusY: number;
        if (wire.from[0] === 'lrs350_24') {
          // Clear horizontal duct gap directly below LRS-350-24 and above KM1/KM2
          sourceBusY = 0.28 + wire.laneOffset * 0.35;
        } else if (wire.from[0] === 'ek112t' && fromPin.side === 'bottom') {
          // Lower horizontal bus below EK112T and KM1/KM2
          sourceBusY = -3.72 + wire.laneOffset * 0.35;
        } else if (wire.from[0] === 'relays_k_bank') {
          sourceBusY =
            fromPin.side === 'top'
              ? 1.38 + wire.laneOffset * 0.35
              : -1.86 + wire.laneOffset * 0.35;
        } else {
          sourceBusY =
            exitYFrom >= 0
              ? 1.38 + wire.laneOffset * 0.35
              : -3.72 + wire.laneOffset * 0.35;
        }

        let targetBusY: number;
        if (wire.to[0] === 'relays_k_bank') {
          targetBusY =
            toPin.side === 'top'
              ? 1.38 + wire.laneOffset * 0.35
              : -1.86 + wire.laneOffset * 0.35;
        } else if (wire.to[0] === 'lrs350_24') {
          targetBusY = 0.28 + wire.laneOffset * 0.35;
        } else if (wire.to[0] === 'heater_contactors' && toPin.side === 'top') {
          targetBusY = 0.28 + wire.laneOffset * 0.35;
        } else if (toPin.side === 'bottom') {
          targetBusY = -3.72 + wire.laneOffset * 0.35;
        } else {
          targetBusY =
            entryYTo >= 0
              ? 1.38 + wire.laneOffset * 0.35
              : -1.86 + wire.laneOffset * 0.35;
        }

        pushOrthogonal(pts, { x: exitXFrom, y: sourceBusY, z: zPlane });
        pushOrthogonal(pts, { x: relayCorridorX, y: sourceBusY, z: zPlane });
        pushOrthogonal(pts, { x: relayCorridorX, y: targetBusY, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: targetBusY, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      } else {
        const busY =
          start.y >= 0 && end.y >= 0
            ? trunkY.upperRuler + wire.laneOffset * 0.45
            : trunkY.lowerActuator + wire.laneOffset * 0.55;
        const midX =
          start.x < 2.5 && end.x < 2.5
            ? trunkX.midSplitChannel + wire.laneOffset * 0.5
            : trunkX.emcBridgeChannel + wire.laneOffset * 0.5;
        pushOrthogonal(pts, { x: exitXFrom, y: busY, z: zPlane });
        pushOrthogonal(pts, { x: midX, y: busY, z: zPlane });
        pushOrthogonal(pts, { x: midX, y: entryYTo, z: zPlane });
        pushOrthogonal(pts, { x: entryXTo, y: entryYTo, z: zPlane });
      }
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
