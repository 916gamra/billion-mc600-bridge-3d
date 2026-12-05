/**
 * Pure closed-form kinematics & hydraulic fluid-chamber state solver for the
 * classic 5-Cylinder Star Radial-Piston Hydraulic Screw Motor
 * (`Moteur hydraulique à pistons radiaux en étoile — 5 cylindres`, INTERMOT / Staffa type)
 * used on BILLION H 485/140 thermoset Bakelite injection molding presses.
 *
 * Mechanical principle (matching French hydraulics reference diagrams):
 *  - 5 radial cylinders spaced evenly every 72° (0°, 72°, 144°, 216°, 288°) around the X axis.
 *  - Central eccentric crank cam (`Came excentrique`, offset `e`) rotates with the screw shaft.
 *  - High-pressure hydraulic oil (`Admission`, RED) enters through the rear rotary distributor
 *    (`Boisseau cylindrique`) into the cylinders currently moving INWARD (power stroke), pushing
 *    their pistons + hydrostatic shoes (`Bielles / Patins`) against the eccentric cam to produce
 *    massive low-speed torque (`Couple élevé`) for Bakelite plasticizing.
 *  - Opposing cylinders moving OUTWARD expel low-pressure return oil (`Refoulement`, BLUE) back
 *    to the tank via the distributor, while internal leakage drains from the yellow crankcase (`Carter`).
 */

export const RADIAL_MOTOR_CONSTANTS = {
  /** Number of star cylinders spaced at 72° intervals */
  cylinderCount: 5,
  /** Eccentric crank cam radial offset (3D world units) */
  eccentricity: 0.055,
  /** Connecting-rod / hydrostatic shoe effective radial length from cam center to piston crown base */
  conRodLength: 0.19,
  /** Cylinder outer head radial distance from shaft centerline */
  cylinderOuterRadius: 0.44,
  /** Cylinder inner bore ceiling radius (where hydraulic oil presses on piston crown) */
  cylinderCeilingRadius: 0.385,
  /** Piston height along its radial cylinder axis */
  pistonHeight: 0.115,
} as const;

export type CylinderOilPhase = 'HIGH_PRESSURE' | 'RETURN' | 'DEAD_CENTER';

export interface RadialCylinderKinematics {
  /** Cylinder index 0..4 */
  index: number;
  /** Fixed radial cylinder angle in YZ plane (radians; 0 = straight +Y vertical top cylinder) */
  cylinderAngleRad: number;
  /** Radial center position of piston crown along cylinder axis */
  pistonRadius: number;
  /** Connecting rod pivot radius at eccentric cam surface */
  camContactY: number;
  camContactZ: number;
  /** Small transverse swing angle (rad) of connecting rod relative to cylinder axis */
  rodSwingAngleRad: number;
  /** Live hydraulic oil chamber height between piston top and cylinder head ceiling */
  oilChamberHeight: number;
  /** Radial midpoint of oil chamber column along cylinder axis */
  oilChamberMidRadius: number;
  /** Real-time fluid pressure state (RED power stroke vs BLUE return stroke) */
  oilPhase: CylinderOilPhase;
  /** Normalized stroke position [0 = Bottom Dead Center / innermost, 1 = Top Dead Center / outermost] */
  strokeNorm01: number;
}

export interface RadialMotorKinematicsSolution {
  shaftAngleRad: number;
  /** Eccentric cam center offset in local YZ plane */
  eccentricY: number;
  eccentricZ: number;
  /** Per-cylinder exact crank-slider positions & hydraulic oil phases */
  cylinders: RadialCylinderKinematics[];
}

/**
 * Solves exact crank-slider radial piston kinematics and active hydraulic oil phases
 * for all 5 star cylinders given the live motor shaft rotation angle and charging direction.
 *
 * Coordinate convention (local to motor group, shaft along +X):
 *  - Cylinder `i` axis unit vector in YZ plane:
 *      u_y = cos(theta_i), u_z = sin(theta_i)
 *    so cylinder 0 points straight UP (+Y) matching the iconic 5-pointed star silhouette!
 */
export function solveRadialPistonMotor(
  shaftAngleRad: number,
  isDrivingReverse: boolean,
): RadialMotorKinematicsSolution {
  const C = RADIAL_MOTOR_CONSTANTS;
  const e = C.eccentricity;
  const L = C.conRodLength;

  // Eccentric cam center orbits shaft axis at radius `e`
  const eccentricY = Math.cos(shaftAngleRad) * e;
  const eccentricZ = Math.sin(shaftAngleRad) * e;

  const cylinders: RadialCylinderKinematics[] = [];

  for (let i = 0; i < C.cylinderCount; i++) {
    const theta = (i * Math.PI * 2) / C.cylinderCount;
    // Relative angle between eccentric crank pin and this cylinder's radial axis
    const relAngle = shaftAngleRad - theta;

    // Exact closed-form radial crank-slider projection:
    //   r_pin_along_axis = e * cos(relAngle)
    //   r_pin_perp       = e * sin(relAngle)
    //   pistonBaseRadius = e * cos(relAngle) + sqrt(L^2 - (e * sin(relAngle))^2)
    const perp = e * Math.sin(relAngle);
    const along = e * Math.cos(relAngle);
    const rodAxialProj = Math.sqrt(Math.max(1e-6, L * L - perp * perp));
    const pistonBaseRadius = along + rodAxialProj;
    const pistonRadius = pistonBaseRadius + C.pistonHeight * 0.5;
    const pistonTopRadius = pistonBaseRadius + C.pistonHeight;

    // Connecting rod slight lateral tilt angle relative to cylinder radial axis
    const rodSwingAngleRad = Math.asin(Math.max(-0.95, Math.min(0.95, -perp / L)));

    // Live hydraulic oil chamber between piston crown top and cylinder head bore ceiling
    const oilChamberHeight = Math.max(0.015, C.cylinderCeilingRadius - pistonTopRadius);
    const oilChamberMidRadius = pistonTopRadius + oilChamberHeight * 0.5;

    // Radial velocity sign d(r)/d(shaftAngle):
    //   dr/d(angle) ≈ -e * sin(relAngle)
    // When motor turns in REVERSE (d(angle)/dt < 0, Bakelite charging):
    //   dr/dt = dr/d(angle) * (d(angle)/dt) has sign of +sin(relAngle)!
    //   Power stroke (high-pressure RED oil pushing piston INWARD toward cam) -> dr/dt < 0 -> sin(relAngle) < 0!
    // When idle or forward: use standard +rotation convention or idle pressure split.
    const radialVelSign = isDrivingReverse
      ? Math.sin(relAngle)
      : -Math.sin(relAngle);

    let oilPhase: CylinderOilPhase;
    if (Math.abs(radialVelSign) < 0.08) {
      oilPhase = 'DEAD_CENTER';
    } else if (radialVelSign < 0) {
      // Piston moving INWARD -> High-Pressure RED oil pushing piston onto eccentric cam!
      oilPhase = 'HIGH_PRESSURE';
    } else {
      // Piston moving OUTWARD -> Low-Pressure BLUE oil expelled to return manifold!
      oilPhase = 'RETURN';
    }

    const rMin = L - e + C.pistonHeight * 0.5;
    const rMax = L + e + C.pistonHeight * 0.5;
    const strokeNorm01 = Math.max(0, Math.min(1, (pistonRadius - rMin) / (rMax - rMin)));

    cylinders.push({
      index: i,
      cylinderAngleRad: theta,
      pistonRadius,
      camContactY: eccentricY,
      camContactZ: eccentricZ,
      rodSwingAngleRad,
      oilChamberHeight,
      oilChamberMidRadius,
      oilPhase,
      strokeNorm01,
    });
  }

  return {
    shaftAngleRad,
    eccentricY,
    eccentricZ,
    cylinders,
  };
}
