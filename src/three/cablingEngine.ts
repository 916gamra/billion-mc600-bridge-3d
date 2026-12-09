import * as THREE from 'three';
import {
  CabinetSchema,
  CabinetWire,
  SignalCategory,
  getPinWorldPosition,
} from '../data/cabinetSchema';
import {
  CablingNode,
  VOLTAGE_CLASS_DOT_COLORS,
} from '../data/cablingDocument';
import {
  OrthogonalRoute,
  computeOrthogonalRoute,
  sampleRouteAt,
} from './routingMath';
import {
  WireVisibilityDecision,
  evaluateNodeVisibilityAndPulse,
  evaluateWireVisibilityAndPulse,
} from './cablingFilterRules';

export interface WireVisualRecord {
  wire: CabinetWire;
  route: OrthogonalRoute;
  group: THREE.Group;
  material: THREE.MeshStandardMaterial;
  hitMeshes: THREE.Mesh[];
  pulseMeshes: THREE.Mesh[];
  pulseMaterial: THREE.MeshBasicMaterial;
  baseColor: THREE.Color;
  isReferenceWire: boolean;
  isActive: boolean;
  isPrimary: boolean;
  isHighlighted: boolean;
  isVisibleByFilter: boolean;
  allowPulses: boolean;
  lastDecision?: WireVisibilityDecision;
}

export interface NodeVisualRecord {
  node: CablingNode;
  group: THREE.Group;
  coreMaterial: THREE.MeshStandardMaterial;
  ringMaterial: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  baseColor: THREE.Color;
  memberWireIds: string[];
  allowPulses: boolean;
  isHighlighted: boolean;
}

export interface CablingEngineState {
  selectedWireId: string | null;
  hoveredWireId: string | null;
  selectedNodeId?: string | null;
  hoveredNodeId?: string | null;
  tracedWireIds: Set<string>;
  activeStepWireIds: Set<string>;
  primaryStepWireIds: Set<string>;
  categoryFilter: SignalCategory | 'ALL';
  componentFilter: string | null;
  showReferenceCabling: boolean;
  verifiedCustomWireIds?: Set<string>;
  requireVerificationForSimulation?: boolean;
}

const PULSES_PER_WIRE = 3;
const WIRE_RADIUS = 0.022;
const CUSTOM_WIRE_RADIUS = 0.027;
const HIT_RADIUS = 0.068;

// Reusable scratch math objects — zero per-frame allocations
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

/**
 * Orthogonal 90-degree cabling engine for Three.js.
 * Renders both the immutable initial Reference Cabling layer and the parallel
 * editable Custom Cabling layer + Gathering Node 3D Junction Markers, with unified
 * filter/isolation gating for wire meshes, node markers, and synchronized signal pulses.
 */
export class CablingEngine {
  public readonly rootGroup = new THREE.Group();
  public readonly referenceHitTargets: THREE.Mesh[] = [];
  public readonly customHitTargets: THREE.Mesh[] = [];
  public readonly customNodeHitTargets: THREE.Mesh[] = [];

  private readonly schema: CabinetSchema;
  private readonly referenceGroup = new THREE.Group();
  private readonly customGroup = new THREE.Group();
  private readonly customNodesGroup = new THREE.Group();
  private readonly records = new Map<string, WireVisualRecord>();
  private readonly nodeRecords = new Map<string, NodeVisualRecord>();
  private readonly customRecordIds = new Set<string>();

  // Shared geometries & sleeve materials disposed cleanly on unmount
  private readonly unitCylinderGeo: THREE.CylinderGeometry;
  private readonly customCylinderGeo: THREE.CylinderGeometry;
  private readonly hitCylinderGeo: THREE.CylinderGeometry;
  private readonly sleeveCylinderGeo: THREE.CylinderGeometry;
  private readonly elbowSphereGeo: THREE.SphereGeometry;
  private readonly pulseSphereGeo: THREE.SphereGeometry;
  private readonly nodeCollarGeo: THREE.CylinderGeometry;
  private readonly nodeCoreGeo: THREE.SphereGeometry;
  private readonly nodeRingGeo: THREE.TorusGeometry;
  private readonly nodeHitGeo: THREE.SphereGeometry;
  private readonly hitMaterial: THREE.MeshBasicMaterial;
  private readonly peGreenMat: THREE.MeshStandardMaterial;
  private readonly shieldBraidMat: THREE.MeshStandardMaterial;
  private readonly nodeHousingMat: THREE.MeshStandardMaterial;

  private pulsePhase = 0;
  private lastAnimatedPulseWireCount = 0;
  private lastVisibleNodeCount = 0;
  private lastAppliedState: CablingEngineState | null = null;

  constructor(schema: CabinetSchema) {
    this.schema = schema;
    this.rootGroup.name = 'CablingEngineRoot';
    this.referenceGroup.name = 'ReferenceCablingLayer';
    this.customGroup.name = 'CustomEditableCablingLayer';
    this.customNodesGroup.name = 'CustomGatheringNodesLayer';
    this.rootGroup.add(this.referenceGroup);
    this.rootGroup.add(this.customGroup);
    this.rootGroup.add(this.customNodesGroup);

    this.unitCylinderGeo = new THREE.CylinderGeometry(
      WIRE_RADIUS,
      WIRE_RADIUS,
      1,
      10,
      1,
      false,
    );
    this.customCylinderGeo = new THREE.CylinderGeometry(
      CUSTOM_WIRE_RADIUS,
      CUSTOM_WIRE_RADIUS,
      1,
      10,
      1,
      false,
    );
    this.hitCylinderGeo = new THREE.CylinderGeometry(
      HIT_RADIUS,
      HIT_RADIUS,
      1,
      6,
      1,
      false,
    );
    this.elbowSphereGeo = new THREE.SphereGeometry(WIRE_RADIUS * 1.15, 10, 8);
    this.pulseSphereGeo = new THREE.SphereGeometry(WIRE_RADIUS * 1.95, 12, 10);
    this.sleeveCylinderGeo = new THREE.CylinderGeometry(
      WIRE_RADIUS * 1.24,
      WIRE_RADIUS * 1.24,
      1,
      8,
      1,
      false,
    );

    // Industrial Gathering Node 3D junction geometries
    this.nodeCollarGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8);
    this.nodeCollarGeo.rotateX(Math.PI / 2);
    this.nodeCoreGeo = new THREE.SphereGeometry(0.072, 14, 12);
    this.nodeRingGeo = new THREE.TorusGeometry(0.138, 0.018, 10, 24);
    this.nodeHitGeo = new THREE.SphereGeometry(0.18, 8, 8);

    this.hitMaterial = new THREE.MeshBasicMaterial({
      visible: false,
    });
    this.peGreenMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.36,
      metalness: 0.12,
    });
    this.shieldBraidMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.82,
    });
    this.nodeHousingMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.32,
      metalness: 0.68,
    });

    for (const wire of schema.wires) {
      this.buildWire(schema, wire, true);
    }
  }

  public get hitTargets(): THREE.Mesh[] {
    return [
      ...this.referenceHitTargets,
      ...this.customHitTargets,
      ...this.customNodeHitTargets,
    ];
  }

  public getAnimatedPulseWireCount(): number {
    return this.lastAnimatedPulseWireCount;
  }

  public getVisibleNodeCount(): number {
    return this.lastVisibleNodeCount;
  }

  /**
   * Rebuilds the parallel live editable Cabling Layer (user-defined active links)
   * and Gathering Node 3D Junction Markers without touching the immutable Reference layer.
   */
  public setCustomWires(
    customWires: readonly CabinetWire[],
    customNodes: readonly CablingNode[] = [],
  ): void {
    // Dispose & clear previous custom wire records cleanly
    for (const id of this.customRecordIds) {
      const rec = this.records.get(id);
      if (rec) {
        this.customGroup.remove(rec.group);
        rec.material.dispose();
        rec.pulseMaterial.dispose();
        this.records.delete(id);
      }
    }
    this.customRecordIds.clear();
    this.customHitTargets.length = 0;

    // Dispose & clear previous node junction records cleanly
    for (const nRec of this.nodeRecords.values()) {
      this.customNodesGroup.remove(nRec.group);
      nRec.coreMaterial.dispose();
      nRec.ringMaterial.dispose();
    }
    this.nodeRecords.clear();
    this.customNodeHitTargets.length = 0;

    for (const wire of customWires) {
      try {
        this.buildWire(this.schema, wire, false);
        this.customRecordIds.add(wire.id);
      } catch {
        // Skip unroutable virtual endpoints safely
      }
    }

    // Build 3D Gathering Node Junction Markers for active nodes with routable anchor & member wires
    for (const node of customNodes) {
      if (!node.active) continue;
      const memberWires = customWires.filter(
        (w) => w.nodeId === node.nodeId && this.records.has(w.id),
      );
      if (memberWires.length === 0) continue;
      this.buildNodeMarker(node, memberWires);
    }

    if (this.lastAppliedState) {
      this.applyState(this.lastAppliedState);
    }
  }

  private buildNodeMarker(
    node: CablingNode,
    memberWires: readonly CabinetWire[],
  ): void {
    const anchorComp = this.schema.components.find(
      (c) => c.id === node.anchor.component,
    );
    const anchorPin = anchorComp?.pins.find((p) => p.id === node.anchor.pin);
    if (!anchorComp || !anchorPin) return;

    const pos = getPinWorldPosition(anchorComp, anchorPin);
    const offsetX =
      anchorPin.side === 'right'
        ? 0.2
        : anchorPin.side === 'left'
          ? -0.2
          : 0;
    const offsetY =
      anchorPin.side === 'top'
        ? 0.2
        : anchorPin.side === 'bottom'
          ? -0.2
          : 0;
    // Sit proudly on the custom cabling Z plane so all member wires visually fan out from the node
    const junctionPos = new THREE.Vector3(
      pos[0] + offsetX,
      pos[1] + offsetY,
      Math.max(pos[2] + 0.42, 0.86),
    );

    const group = new THREE.Group();
    group.name = `node_${node.nodeId}`;
    group.position.copy(junctionPos);

    const hexColor =
      node.kind === 'POWER_BUS'
        ? VOLTAGE_CLASS_DOT_COLORS[node.voltageClass]
        : '#8b5cf6';
    const baseColor = new THREE.Color(hexColor);

    const collar = new THREE.Mesh(this.nodeCollarGeo, this.nodeHousingMat);
    collar.renderOrder = 4;
    group.add(collar);

    const coreMaterial = new THREE.MeshStandardMaterial({
      color: baseColor.clone(),
      emissive: baseColor.clone(),
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.35,
      transparent: true,
      opacity: 0.98,
    });
    const coreMesh = new THREE.Mesh(this.nodeCoreGeo, coreMaterial);
    coreMesh.position.z = 0.04;
    coreMesh.renderOrder = 6;
    group.add(coreMesh);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: baseColor.clone().lerp(new THREE.Color(0xffffff), 0.35),
      transparent: true,
      opacity: 0.85,
    });
    const ringMesh = new THREE.Mesh(this.nodeRingGeo, ringMaterial);
    ringMesh.position.z = 0.045;
    ringMesh.renderOrder = 6;
    group.add(ringMesh);

    const hitMesh = new THREE.Mesh(this.nodeHitGeo, this.hitMaterial);
    hitMesh.userData = {
      pickKind: 'node',
      nodeId: node.nodeId,
    };
    group.add(hitMesh);
    this.customNodeHitTargets.push(hitMesh);

    this.customNodesGroup.add(group);
    this.nodeRecords.set(node.nodeId, {
      node,
      group,
      coreMaterial,
      ringMaterial,
      ringMesh,
      hitMesh,
      baseColor,
      memberWireIds: memberWires.map((w) => w.id),
      allowPulses: false,
      isHighlighted: false,
    });
  }

  private buildWire(
    schema: CabinetSchema,
    wire: CabinetWire,
    isReferenceWire: boolean,
  ): void {
    const route = computeOrthogonalRoute(schema, wire);
    const group = new THREE.Group();
    group.name = `wire_${wire.id}`;

    const baseColor = new THREE.Color(wire.color);
    const material = new THREE.MeshStandardMaterial({
      color: baseColor.clone(),
      roughness: isReferenceWire ? 0.42 : 0.3,
      metalness: isReferenceWire ? 0.14 : 0.22,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0.96,
    });

    const cylGeo = isReferenceWire
      ? this.unitCylinderGeo
      : this.customCylinderGeo;
    const hitMeshes: THREE.Mesh[] = [];
    const targetHitList = isReferenceWire
      ? this.referenceHitTargets
      : this.customHitTargets;

    for (let i = 0; i < route.points.length - 1; i++) {
      const p0 = route.points[i];
      const p1 = route.points[i + 1];
      _vecA.set(p0.x, p0.y, p0.z);
      _vecB.set(p1.x, p1.y, p1.z);
      _dir.subVectors(_vecB, _vecA);
      const segLen = _dir.length();
      if (segLen < 1e-5) continue;

      _mid.addVectors(_vecA, _vecB).multiplyScalar(0.5);
      _dir.normalize();
      _quat.setFromUnitVectors(_up, _dir);

      const segMesh = new THREE.Mesh(cylGeo, material);
      segMesh.position.copy(_mid);
      segMesh.quaternion.copy(_quat);
      segMesh.scale.set(1, segLen, 1);
      segMesh.castShadow = false;
      segMesh.receiveShadow = true;
      group.add(segMesh);

      const hitMesh = new THREE.Mesh(this.hitCylinderGeo, this.hitMaterial);
      hitMesh.position.copy(_mid);
      hitMesh.quaternion.copy(_quat);
      hitMesh.scale.set(1, segLen, 1);
      hitMesh.userData = {
        pickKind: 'wire',
        wireId: wire.id,
        isCustomLink: !isReferenceWire,
        ...(wire.nodeId ? { nodeId: wire.nodeId } : {}),
      };
      group.add(hitMesh);
      hitMeshes.push(hitMesh);
      targetHitList.push(hitMesh);

      if (wire.conductorType === 'PE_EARTH' && segLen >= 0.35) {
        const bandLen = 0.22;
        const bandStep = 0.44;
        const count = Math.min(28, Math.floor(segLen / bandStep));
        for (let b = 0; b < count; b++) {
          const offsetAlong = -segLen * 0.5 + (b + 0.5) * bandStep;
          const band = new THREE.Mesh(this.sleeveCylinderGeo, this.peGreenMat);
          band.position.copy(_mid).addScaledVector(_dir, offsetAlong);
          band.quaternion.copy(_quat);
          band.scale.set(1, bandLen, 1);
          group.add(band);
        }
      } else if (
        (wire.conductorType === 'SHIELDED' ||
          wire.conductorType === 'TWISTED_PAIR') &&
        segLen >= 0.9
      ) {
        const collarStep = 1.65;
        const count = Math.min(6, Math.floor(segLen / collarStep));
        for (let c = 0; c < count; c++) {
          const offsetAlong =
            -segLen * 0.5 + ((c + 1) * segLen) / (count + 1);
          const collar = new THREE.Mesh(
            this.sleeveCylinderGeo,
            this.shieldBraidMat,
          );
          collar.position.copy(_mid).addScaledVector(_dir, offsetAlong);
          collar.quaternion.copy(_quat);
          collar.scale.set(1.06, 0.12, 1.06);
          group.add(collar);
        }
      }

      if (i > 0) {
        const elbow = new THREE.Mesh(this.elbowSphereGeo, material);
        elbow.position.copy(_vecA);
        group.add(elbow);
      }
    }

    const pulseMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color(wire.color).lerp(new THREE.Color(0xffffff), 0.55),
    });
    const pulseMeshes: THREE.Mesh[] = [];
    for (let k = 0; k < PULSES_PER_WIRE; k++) {
      const bead = new THREE.Mesh(this.pulseSphereGeo, pulseMaterial);
      bead.visible = false;
      bead.renderOrder = 5;
      group.add(bead);
      pulseMeshes.push(bead);
    }

    if (isReferenceWire) {
      this.referenceGroup.add(group);
    } else {
      this.customGroup.add(group);
    }

    this.records.set(wire.id, {
      wire,
      route,
      group,
      material,
      hitMeshes,
      pulseMeshes,
      pulseMaterial,
      baseColor,
      isReferenceWire,
      isActive: false,
      isPrimary: false,
      isHighlighted: false,
      isVisibleByFilter: true,
      allowPulses: false,
    });
  }

  public applyState(state: CablingEngineState): void {
    this.lastAppliedState = state;
    const hasTrace = state.tracedWireIds.size > 0;
    const hasSimulation = state.activeStepWireIds.size > 0;

    let pulseEligibleCount = 0;

    for (const rec of this.records.values()) {
      const { wire, material } = rec;
      const isNodeSelected =
        Boolean(wire.nodeId) &&
        (state.selectedNodeId === wire.nodeId ||
          state.hoveredNodeId === wire.nodeId);
      const isSelected = state.selectedWireId === wire.id || isNodeSelected;
      const isHovered = state.hoveredWireId === wire.id;
      const isTraced = state.tracedWireIds.has(wire.id);
      const isVerified = rec.isReferenceWire
        ? true
        : (state.verifiedCustomWireIds?.has(wire.id) ?? true);
      const isActive = rec.isReferenceWire
        ? state.activeStepWireIds.has(wire.id)
        : hasSimulation &&
          (!state.requireVerificationForSimulation || isVerified);
      const isPrimary = rec.isReferenceWire
        ? state.primaryStepWireIds.has(wire.id)
        : isSelected;

      const decision = evaluateWireVisibilityAndPulse(
        {
          wireCategory: wire.category,
          fromComponentId: wire.from[0],
          toComponentId: wire.to[0],
          isSelected,
          isHovered,
          isTraced,
          isActiveInStep: isActive,
          isPrimaryInStep: isPrimary,
          isReferenceWire: rec.isReferenceWire,
          isLinkActive: true,
          isVerified,
        },
        {
          categoryFilter: state.categoryFilter,
          componentFilter: state.componentFilter,
          hasTrace,
          hasSimulation,
          showReferenceCabling: state.showReferenceCabling,
          requireVerificationForSimulation:
            state.requireVerificationForSimulation,
        },
      );

      rec.lastDecision = decision;
      rec.isVisibleByFilter = decision.isVisibleByFilter;
      rec.isActive = isActive;
      rec.isPrimary = isPrimary;
      rec.isHighlighted = isSelected || isTraced || isHovered;
      rec.allowPulses = decision.allowPulses;

      if (decision.isHiddenCompletely) {
        rec.group.visible = false;
        for (const p of rec.pulseMeshes) p.visible = false;
        continue;
      }

      rec.group.visible = true;

      if (decision.isDimmed) {
        material.color.setHex(0x64748b);
        material.opacity = !decision.isVisibleByFilter ? 0.08 : 0.16;
        material.depthWrite = false;
        material.emissive.setHex(0x000000);
        material.emissiveIntensity = 0;
        for (const p of rec.pulseMeshes) p.visible = false;
        continue;
      }

      material.color.copy(rec.baseColor);
      material.depthWrite = true;

      if (isSelected || isTraced) {
        material.opacity = 1.0;
        material.emissive.copy(rec.baseColor);
        material.emissiveIntensity = isSelected ? 0.95 : 0.72;
      } else if (isHovered) {
        material.opacity = 1.0;
        material.emissive.copy(rec.baseColor);
        material.emissiveIntensity = 0.65;
      } else if (!rec.isReferenceWire) {
        material.opacity = 1.0;
        material.emissive.copy(rec.baseColor);
        material.emissiveIntensity = wire.nodeId ? 0.44 : 0.34;
      } else if (hasSimulation) {
        if (isPrimary) {
          material.opacity = 1.0;
          material.emissive.copy(rec.baseColor);
          material.emissiveIntensity = 0.8;
        } else if (isActive) {
          material.opacity = 0.88;
          material.emissive.copy(rec.baseColor);
          material.emissiveIntensity = 0.3;
        } else {
          material.opacity = 0.18;
          material.depthWrite = false;
          material.emissive.setHex(0x000000);
          material.emissiveIntensity = 0;
        }
      } else {
        material.opacity = 0.94;
        material.emissive.copy(rec.baseColor);
        material.emissiveIntensity = 0.08;
      }

      if (decision.allowPulses) {
        pulseEligibleCount++;
      } else {
        for (const p of rec.pulseMeshes) p.visible = false;
      }
    }

    // Apply unified filter/pulse gating to all 3D Gathering Node Junction Markers
    let visibleNodes = 0;
    for (const nRec of this.nodeRecords.values()) {
      const memberDecisions: WireVisibilityDecision[] = [];
      for (const wid of nRec.memberWireIds) {
        const wRec = this.records.get(wid);
        if (wRec?.lastDecision) memberDecisions.push(wRec.lastDecision);
      }

      const isNodeHighlighted =
        state.selectedNodeId === nRec.node.nodeId ||
        state.hoveredNodeId === nRec.node.nodeId;

      const nodeDecision = evaluateNodeVisibilityAndPulse(
        memberDecisions,
        nRec.node.active,
        isNodeHighlighted,
      );

      nRec.group.visible = nodeDecision.isVisible;
      nRec.allowPulses = nodeDecision.allowPulses;
      nRec.isHighlighted = isNodeHighlighted;

      if (!nodeDecision.isVisible) continue;
      visibleNodes++;

      if (nodeDecision.isDimmed) {
        nRec.coreMaterial.opacity = 0.22;
        nRec.coreMaterial.emissiveIntensity = 0.05;
        nRec.ringMaterial.opacity = 0.16;
        nRec.ringMesh.scale.setScalar(0.95);
      } else if (isNodeHighlighted) {
        nRec.coreMaterial.opacity = 1.0;
        nRec.coreMaterial.emissiveIntensity = 1.25;
        nRec.ringMaterial.opacity = 1.0;
        nRec.ringMesh.scale.setScalar(1.18);
      } else {
        nRec.coreMaterial.opacity = 0.98;
        nRec.coreMaterial.emissiveIntensity = 0.55;
        nRec.ringMaterial.opacity = 0.82;
        nRec.ringMesh.scale.setScalar(1.0);
      }
    }

    this.lastVisibleNodeCount = visibleNodes;
    this.lastAnimatedPulseWireCount = pulseEligibleCount;
  }

  /**
   * Advances signal pulses strictly on wires & Gathering Nodes approved by
   * evaluateWireVisibilityAndPulse / evaluateNodeVisibilityAndPulse.
   * All branches belonging to the same CablingNode share a synchronized pulse cadence
   * coupled to their 3D Node Junction Marker glow!
   */
  public updatePulses(dt: number): boolean {
    let animatedCount = 0;
    this.pulsePhase = (this.pulsePhase + dt * 0.42) % 1;

    for (const rec of this.records.values()) {
      if (!rec.group.visible || !rec.allowPulses) {
        for (const p of rec.pulseMeshes) p.visible = false;
        continue;
      }

      animatedCount++;
      const speedMult = rec.wire.id === 'w_x05' ? 1.85 : 1.0;
      const baseT = (this.pulsePhase * speedMult) % 1;

      for (let k = 0; k < rec.pulseMeshes.length; k++) {
        const t = (baseT + k / rec.pulseMeshes.length) % 1;
        const pos = sampleRouteAt(rec.route, t);
        const bead = rec.pulseMeshes[k];
        bead.visible = true;
        bead.position.set(pos.x, pos.y, pos.z);
        const scale =
          rec.isPrimary || rec.isHighlighted
            ? 1.18
            : rec.wire.nodeId
              ? 1.02
              : 0.85;
        bead.scale.setScalar(scale);
      }
    }

    // Synchronized Node Junction Marker pulse heartbeat (feeder -> node -> branches)
    const nodeBeat = 0.5 + 0.5 * Math.sin(this.pulsePhase * Math.PI * 2);
    for (const nRec of this.nodeRecords.values()) {
      if (!nRec.group.visible || !nRec.allowPulses) continue;
      animatedCount++;
      nRec.coreMaterial.emissiveIntensity =
        (nRec.isHighlighted ? 0.95 : 0.55) + nodeBeat * 0.75;
      nRec.ringMesh.scale.setScalar(1.0 + nodeBeat * 0.24);
      nRec.ringMaterial.opacity = 0.55 + nodeBeat * 0.45;
    }

    this.lastAnimatedPulseWireCount = animatedCount;
    return animatedCount > 0;
  }

  public getRoute(wireId: string): OrthogonalRoute | undefined {
    return this.records.get(wireId)?.route;
  }

  public dispose(): void {
    for (const rec of this.records.values()) {
      rec.material.dispose();
      rec.pulseMaterial.dispose();
    }
    for (const nRec of this.nodeRecords.values()) {
      nRec.coreMaterial.dispose();
      nRec.ringMaterial.dispose();
    }
    this.unitCylinderGeo.dispose();
    this.customCylinderGeo.dispose();
    this.hitCylinderGeo.dispose();
    this.sleeveCylinderGeo.dispose();
    this.elbowSphereGeo.dispose();
    this.pulseSphereGeo.dispose();
    this.nodeCollarGeo.dispose();
    this.nodeCoreGeo.dispose();
    this.nodeRingGeo.dispose();
    this.nodeHitGeo.dispose();
    this.hitMaterial.dispose();
    this.peGreenMat.dispose();
    this.shieldBraidMat.dispose();
    this.nodeHousingMat.dispose();
    this.records.clear();
    this.nodeRecords.clear();
    this.customRecordIds.clear();
    this.referenceHitTargets.length = 0;
    this.customHitTargets.length = 0;
    this.customNodeHitTargets.length = 0;
  }
}
