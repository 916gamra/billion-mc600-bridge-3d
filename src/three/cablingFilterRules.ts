import { SignalCategory } from '../data/cabinetSchema';

export interface WireVisibilityContext {
  categoryFilter: SignalCategory | 'ALL';
  componentFilter: string | null;
  hasTrace: boolean;
  hasSimulation: boolean;
  showReferenceCabling: boolean;
  requireVerificationForSimulation?: boolean;
}

export interface WireRuntimeFlags {
  wireCategory: SignalCategory;
  fromComponentId: string;
  toComponentId: string;
  isSelected: boolean;
  isHovered: boolean;
  isTraced: boolean;
  isActiveInStep: boolean;
  isPrimaryInStep: boolean;
  isReferenceWire: boolean;
  isLinkActive: boolean;
  isVerified?: boolean;
}

export interface WireVisibilityDecision {
  matchesCategory: boolean;
  matchesComponent: boolean;
  isVisibleByFilter: boolean;
  isDimmed: boolean;
  isHiddenCompletely: boolean;
  allowPulses: boolean;
}

/**
 * Single pure source of truth deciding both wire mesh visibility and animated
 * current-pulse eligibility. Eliminates ghost pulses on filtered-out wires,
 * idle custom links, or unverified links when verification-gated simulation is active.
 */
export function evaluateWireVisibilityAndPulse(
  wire: WireRuntimeFlags,
  ctx: WireVisibilityContext,
): WireVisibilityDecision {
  // Inactive editable links or suppressed reference layer never render wires or pulses
  if (!wire.isLinkActive) {
    return {
      matchesCategory: false,
      matchesComponent: false,
      isVisibleByFilter: false,
      isDimmed: true,
      isHiddenCompletely: true,
      allowPulses: false,
    };
  }

  if (wire.isReferenceWire && !ctx.showReferenceCabling) {
    return {
      matchesCategory: false,
      matchesComponent: false,
      isVisibleByFilter: false,
      isDimmed: true,
      isHiddenCompletely: true,
      allowPulses: false,
    };
  }

  const matchesCategory =
    ctx.categoryFilter === 'ALL' || wire.wireCategory === ctx.categoryFilter;

  const matchesComponent =
    ctx.componentFilter === null ||
    wire.fromComponentId === ctx.componentFilter ||
    wire.toComponentId === ctx.componentFilter;

  const isVisibleByFilter = matchesCategory && matchesComponent;
  const isHighlighted = wire.isSelected || wire.isTraced || wire.isHovered;

  // Hard filter exclusion: when a wire does not match the active category or component filter,
  // it is dimmed/isolated and MUST NEVER emit simulation pulses (unless explicitly selected or traced).
  if (!isVisibleByFilter && !wire.isSelected && !wire.isTraced) {
    return {
      matchesCategory,
      matchesComponent,
      isVisibleByFilter: false,
      isDimmed: true,
      isHiddenCompletely: false,
      allowPulses: false,
    };
  }

  // Diagnostic trace / fault isolation: only traced or selected wires carry pulses
  if (ctx.hasTrace && !wire.isTraced && !wire.isSelected) {
    return {
      matchesCategory,
      matchesComponent,
      isVisibleByFilter,
      isDimmed: true,
      isHiddenCompletely: false,
      allowPulses: false,
    };
  }

  const verificationBlocked =
    !wire.isReferenceWire &&
    Boolean(ctx.requireVerificationForSimulation) &&
    wire.isVerified === false;

  // Simulation active without trace: pulses appear only on matching visible wires
  // that belong to the current cycle step (never when idle, and never if blocked by verification policy)
  const isEnergizedForStep =
    ctx.hasSimulation &&
    !verificationBlocked &&
    (wire.isPrimaryInStep ||
      (wire.isActiveInStep && wire.wireCategory !== 'POWER'));

  const isDimmed =
    !isHighlighted &&
    ctx.hasSimulation &&
    (verificationBlocked || (!wire.isActiveInStep && !wire.isPrimaryInStep));

  const allowPulses = isHighlighted || isEnergizedForStep;

  return {
    matchesCategory,
    matchesComponent,
    isVisibleByFilter,
    isDimmed,
    isHiddenCompletely: false,
    allowPulses,
  };
}

export interface NodeVisibilityDecision {
  isVisible: boolean;
  isDimmed: boolean;
  allowPulses: boolean;
}

/**
 * Pure filter/pulse evaluator for 3D Gathering Node (CablingNode) junction markers.
 * A node marker is visible and emits synchronized junction pulses ONLY if the node is
 * active AND at least one of its active member wires passes the active visibility/pulse rules.
 * Eliminates orphan glowing nodes when category/component/trace filters hide its branches.
 */
export function evaluateNodeVisibilityAndPulse(
  memberDecisions: readonly WireVisibilityDecision[],
  nodeActive: boolean,
  isNodeHighlighted = false,
): NodeVisibilityDecision {
  if (!nodeActive || memberDecisions.length === 0) {
    return { isVisible: false, isDimmed: true, allowPulses: false };
  }

  const hasNonHiddenMember = memberDecisions.some((d) => !d.isHiddenCompletely);
  if (!hasNonHiddenMember) {
    return { isVisible: false, isDimmed: true, allowPulses: false };
  }

  const hasVisibleMember = memberDecisions.some(
    (d) => !d.isHiddenCompletely && !d.isDimmed,
  );
  const hasPulsingMember = memberDecisions.some(
    (d) => !d.isHiddenCompletely && d.allowPulses,
  );

  return {
    isVisible: true,
    isDimmed: !hasVisibleMember && !isNodeHighlighted,
    allowPulses: hasPulsingMember || (isNodeHighlighted && hasNonHiddenMember),
  };
}

