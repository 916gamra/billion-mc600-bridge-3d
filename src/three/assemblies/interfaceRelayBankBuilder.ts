import * as THREE from 'three';
import { CabinetComponent } from '../../data/cabinetSchema';

export interface RelayBankBuildContext {
  comp: CabinetComponent;
  group: THREE.Group;
  maxAniso: number;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
  relayCoilMaterials: Map<string, THREE.MeshStandardMaterial>;
  ledMeshes: Map<string, THREE.MeshStandardMaterial>;
  interactables: THREE.Object3D[];
}

function createRelayFaceplateTexture(
  relayLabel: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 384);

  // Crisp white top marker tag (like Schneider / ABB / MY4N-J DIN relays)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(28, 22, 200, 74);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 22, 200, 74);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 46px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(relayLabel, 128, 60);

  // Coil & contact schematic legend etched on the transparent blue hood
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 24px "IBM Plex Mono", monospace';
  ctx.fillText('MY4N-J · 24VDC', 128, 134);

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.lineWidth = 3;
  // Mini coil symbol + flyback diode line
  ctx.strokeRect(86, 166, 84, 34);
  ctx.font = 'bold 19px "IBM Plex Mono", monospace';
  ctx.fillText('A1+  A2-', 128, 184);

  ctx.font = 'bold 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('12/22 NC · 14/24 NO', 128, 240);
  ctx.fillText('11/21 COM · 5A 250V~', 128, 272);

  // "SANS CÂBLAGE" ready badge at bottom of hood
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(30, 314, 196, 42);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 314, 196, 42);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 18px "IBM Plex Mono", monospace';
  ctx.fillText('LIBRE · DIN 35mm', 128, 336);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBankHeaderTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 1016, 120);

  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(14, 14, 24, 100);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 38px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('RELAIS D’INTERFACE K1–K6 · 24V DC (PYF14A)', 56, 46);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 24px "IBM Plex Mono", monospace';
  ctx.fillText('A1/A2 COIL · 11/21 COM · 14/24 NO · 12/22 NC · PRÊT POUR CÂBLAGE', 56, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSocketLegendTexture(
  topLeft: string,
  topRight: string,
  botLeft: string,
  botRight: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topLeft, 64, 34);
  ctx.fillText(topRight, 192, 34);

  ctx.fillStyle = '#fbbf24';
  ctx.fillText(botLeft, 64, 96);
  ctx.fillText(botRight, 192, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds 6 authentic 14-pin DIN-rail plug-in interface relays (K1–K6: MY4N-J / CZY14A / PYF14A)
 * with stepped black phenolic screw sockets, barrier fins, recessed brass Phillips screws,
 * orange DIN-rail snap clips, clear blue-tinted polycarbonate hoods exposing copper coils,
 * iron yokes, brass moving/fixed contacts, flyback diode & LEDs — mounted cleanly with ZERO initial wiring.
 */
export function buildInterfaceRelayBankMesh(ctx: RelayBankBuildContext): void {
  const {
    comp,
    group,
    maxAniso,
    trackGeo,
    trackMat,
    trackTex,
    relayCoilMaterials,
    ledMeshes,
    interactables,
  } = ctx;

  // Shared industrial PBR materials
  const socketBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c2028,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const socketRibMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x11141a,
      roughness: 0.8,
      metalness: 0.05,
    }),
  );
  const orangeClipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.42,
      metalness: 0.05,
    }),
  );
  const screwMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4d8e0,
      roughness: 0.25,
      metalness: 0.88,
    }),
  );
  const brassContactMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a348,
      roughness: 0.24,
      metalness: 0.9,
    }),
  );
  const steelYokeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.3,
      metalness: 0.85,
    }),
  );
  const whiteBobbinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.52,
      metalness: 0.05,
    }),
  );
  const greenTestLeverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.38,
      metalness: 0.08,
    }),
  );
  const diodeBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.48,
      metalness: 0.25,
    }),
  );
  const clearBlueHoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x60a5fa,
      roughness: 0.14,
      metalness: 0.05,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    }),
  );
  const hoodEdgeMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    }),
  );
  const dinRailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.26,
      metalness: 0.86,
    }),
  );

  // Dedicated local 35mm DIN rail + mounting end-stops for the 6-relay row
  const dinRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.86, 0.22, 0.07)),
    dinRailMat,
  );
  dinRail.position.set(0, -0.02, -0.18);
  group.add(dinRail);

  for (const endX of [-1.37, 1.37]) {
    const endStop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.24)),
      socketRibMat,
    );
    endStop.position.set(endX, -0.02, -0.09);
    group.add(endStop);
  }

  // Bank top identification nameplate
  const headerTex = trackTex(createBankHeaderTexture(maxAniso));
  const headerMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.74, 0.26)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: headerTex,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    ),
  );
  headerMesh.position.set(0, 1.16, 0.12);
  group.add(headerMesh);

  // Invisible hit-plane for easy bank component selection
  const hitPlane = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.86, 2.18, 0.18)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitPlane.position.set(0, -0.02, -0.06);
  hitPlane.userData = { pickKind: 'component', componentId: comp.id };
  group.add(hitPlane);
  interactables.push(hitPlane);

  // Shared geometries across all 6 relays
  const basePlateGeo = trackGeo(new THREE.BoxGeometry(0.38, 1.92, 0.22));
  const upperStepGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.46, 0.24));
  const lowerStepGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.46, 0.24));
  const midCradleGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.94, 0.34));
  const barrierFinGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.26, 0.18));
  const screwGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.032, 12));
  const orangeClipGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.11, 0.09));
  const hoodGeo = trackGeo(new THREE.BoxGeometry(0.33, 0.86, 0.44));
  const hoodEdgesGeo = trackGeo(new THREE.EdgesGeometry(hoodGeo));
  const coilGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.32, 16));
  const bobbinFlangeGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.028, 16));
  const yokeBackGeo = trackGeo(new THREE.BoxGeometry(0.03, 0.42, 0.18));
  const armatureGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.032, 0.14));
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.02, 0.32, 0.08));
  const diodeGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.12, 10));
  const ledGeo = trackGeo(new THREE.SphereGeometry(0.032, 10, 8));
  const testLeverGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.14, 0.045));
  const faceplateGeo = trackGeo(new THREE.PlaneGeometry(0.31, 0.82));
  const legendStripGeo = trackGeo(new THREE.PlaneGeometry(0.34, 0.15));

  const topLegendTex = trackTex(
    createSocketLegendTexture('12', '22', '14', '24', maxAniso),
  );
  const botLegendTex = trackTex(
    createSocketLegendTexture('11', '21', 'A1', 'A2', maxAniso),
  );
  const topLegendMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: topLegendTex,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const botLegendMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: botLegendTex,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );

  for (let i = 0; i < 6; i++) {
    const num = i + 1;
    const rx = Number((-1.1 + i * 0.44).toFixed(3));
    const relayLabel = `K${num}`;
    const kl = `k${num}`;
    const unitGroup = new THREE.Group();
    unitGroup.position.set(rx, 0, 0);

    // 1. Stepped black phenolic PYF14A / CZY14A screw socket
    const basePlate = new THREE.Mesh(basePlateGeo, socketBlackMat);
    basePlate.position.set(0, -0.02, -0.02);
    unitGroup.add(basePlate);

    // Upper terraced terminal block (12/22 NC back, 14/24 NO front)
    const upperStep = new THREE.Mesh(upperStepGeo, socketBlackMat);
    upperStep.position.set(0, 0.68, 0.14);
    unitGroup.add(upperStep);

    // Lower terraced terminal block (11/21 COM front, A1/A2 coil back)
    const lowerStep = new THREE.Mesh(lowerStepGeo, socketBlackMat);
    lowerStep.position.set(0, -0.7, 0.14);
    unitGroup.add(lowerStep);

    // Central raised 14-pin socket cradle
    const midCradle = new THREE.Mesh(midCradleGeo, socketRibMat);
    midCradle.position.set(0, -0.02, 0.12);
    unitGroup.add(midCradle);

    // Insulating vertical barrier fins between terminal screws
    for (const fy of [0.85, 0.62, -0.64, -0.87]) {
      const fz = Math.abs(fy) > 0.74 ? 0.18 : 0.28;
      for (const fx of [-0.175, 0, 0.175]) {
        const fin = new THREE.Mesh(barrierFinGeo, socketRibMat);
        fin.position.set(fx, fy, fz);
        unitGroup.add(fin);
      }
    }

    // Visual brass/nickel screw heads right behind each interactive pin node
    const screwCoords: [number, number, number][] = [
      [-0.085, 0.86, 0.15],
      [0.085, 0.86, 0.15],
      [-0.085, 0.62, 0.28],
      [0.085, 0.62, 0.28],
      [-0.085, -0.64, 0.28],
      [0.085, -0.64, 0.28],
      [-0.085, -0.88, 0.15],
      [0.085, -0.88, 0.15],
    ];
    for (const [sx, sy, sz] of screwCoords) {
      const screw = new THREE.Mesh(screwGeo, screwMetalMat);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(sx, sy, sz);
      unitGroup.add(screw);
    }

    // Crisp terminal number legends on top and bottom terraces
    const topLegend = new THREE.Mesh(legendStripGeo, topLegendMat);
    topLegend.position.set(0, 0.49, 0.305);
    unitGroup.add(topLegend);

    const botLegend = new THREE.Mesh(legendStripGeo, botLegendMat);
    botLegend.position.set(0, -0.51, 0.305);
    unitGroup.add(botLegend);

    // Signature bright orange DIN-rail locking tab protruding from bottom of socket
    const clip = new THREE.Mesh(orangeClipGeo, orangeClipMat);
    clip.position.set(0, -1.01, -0.02);
    unitGroup.add(clip);

    // 2. Internal Electromagnetic Mechanism (visible through crystal-blue polycarbonate hood!)
    const coilMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc87236,
        roughness: 0.28,
        metalness: 0.78,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      }),
    );
    relayCoilMaterials.set(`${kl}_a1`, coilMat);
    relayCoilMaterials.set(`${kl}_a2`, coilMat);

    // Wound copper coil cylinder + upper/lower white nylon bobbin flanges
    const coil = new THREE.Mesh(coilGeo, coilMat);
    coil.position.set(0.055, -0.1, 0.46);
    unitGroup.add(coil);

    for (const by of [-0.26, 0.06]) {
      const flange = new THREE.Mesh(bobbinFlangeGeo, whiteBobbinMat);
      flange.position.set(0.055, by, 0.46);
      unitGroup.add(flange);
    }

    // Steel L-yoke & pivoted armature
    const yoke = new THREE.Mesh(yokeBackGeo, steelYokeMat);
    yoke.position.set(0.135, -0.06, 0.46);
    unitGroup.add(yoke);

    const armature = new THREE.Mesh(armatureGeo, steelYokeMat);
    armature.position.set(0.055, 0.14, 0.46);
    unitGroup.add(armature);

    // Fixed & moving brass changeover contact blades (NO / NC / COM)
    for (const bx of [-0.11, -0.065, -0.025]) {
      const blade = new THREE.Mesh(bladeGeo, brassContactMat);
      blade.position.set(bx, 0.04, 0.47);
      unitGroup.add(blade);
    }

    // Integrated flyback diode cylinder across A1/A2 inside top-right of relay
    const diode = new THREE.Mesh(diodeGeo, diodeBodyMat);
    diode.rotation.z = Math.PI / 2;
    diode.position.set(0.04, -0.34, 0.56);
    unitGroup.add(diode);

    // Live coil status LED inside the transparent hood
    const ledMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.2,
        metalness: 0.1,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      }),
    );
    ledMeshes.set(`${kl}_a1`, ledMat);
    ledMeshes.set(`${kl}_a2`, ledMat);
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(-0.08, 0.28, 0.62);
    unitGroup.add(led);

    // Green manual test push-button on the front face (Schneider/ABB industrial style)
    const testLever = new THREE.Mesh(testLeverGeo, greenTestLeverMat);
    testLever.position.set(0.08, 0.28, 0.685);
    unitGroup.add(testLever);

    // 3. Crystal-blue transparent polycarbonate plug-in hood + crisp edges + etched faceplate
    const hood = new THREE.Mesh(hoodGeo, clearBlueHoodMat);
    hood.position.set(0, -0.02, 0.48);
    hood.renderOrder = 4;
    hood.userData = { pickKind: 'component', componentId: comp.id };
    unitGroup.add(hood);
    interactables.push(hood);

    const hoodEdges = new THREE.LineSegments(hoodEdgesGeo, hoodEdgeMat);
    hoodEdges.position.copy(hood.position);
    unitGroup.add(hoodEdges);

    const faceTex = trackTex(createRelayFaceplateTexture(relayLabel, maxAniso));
    const faceMesh = new THREE.Mesh(
      faceplateGeo,
      trackMat(
        new THREE.MeshBasicMaterial({
          map: faceTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      ),
    );
    faceMesh.position.set(0, -0.02, 0.706);
    faceMesh.renderOrder = 5;
    unitGroup.add(faceMesh);

    group.add(unitGroup);
  }
}
