/**
 * Pure positioning, filtering, and keyboard navigation logic for OneUiSelect.
 * Decoupled from DOM/React so every edge case (bottom-edge flip, RTL clamping,
 * narrow table cells, grouped option search) is deterministically unit-tested.
 */

export interface SelectOptionItem<T extends string = string> {
  value: T;
  label: string;
  /** Optional secondary technical code (e.g., pin code "X00", "24V_DC") */
  code?: string;
  /** Optional secondary description line shown in the menu */
  description?: string;
  /** Optional group header label (replaces native <optgroup>) */
  group?: string;
  /** Optional color indicator dot hex (e.g., voltage class semantic color) */
  dotColor?: string;
  /** Optional extra keywords for Arabic/Latin search */
  keywords?: string;
  disabled?: boolean;
}

export interface TriggerRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface ViewportMetrics {
  width: number;
  height: number;
}

export interface DropdownGeometryInput {
  trigger: TriggerRect;
  viewport: ViewportMetrics;
  minWidth?: number;
  maxWidth?: number;
  desiredMaxHeight?: number;
  gap?: number;
  edgeMargin?: number;
  isRtl?: boolean;
}

export interface DropdownGeometry {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
  transformOrigin: string;
}

export function computeDropdownGeometry(
  input: DropdownGeometryInput,
): DropdownGeometry {
  const {
    trigger,
    viewport,
    minWidth = 180,
    maxWidth = 360,
    desiredMaxHeight = 320,
    gap = 6,
    edgeMargin = 12,
    isRtl = true,
  } = input;

  const usableViewportWidth = Math.max(120, viewport.width - edgeMargin * 2);
  const clampedMaxWidth = Math.min(maxWidth, usableViewportWidth);
  const width = Math.min(
    clampedMaxWidth,
    Math.max(trigger.width, Math.min(minWidth, usableViewportWidth)),
  );

  // Horizontal alignment: align right edge in RTL, left edge in LTR, then clamp inside viewport
  let left = isRtl ? trigger.right - width : trigger.left;
  if (left + width > viewport.width - edgeMargin) {
    left = viewport.width - edgeMargin - width;
  }
  if (left < edgeMargin) {
    left = edgeMargin;
  }

  const spaceBelow = Math.max(0, viewport.height - trigger.bottom - gap - edgeMargin);
  const spaceAbove = Math.max(0, trigger.top - gap - edgeMargin);

  // Prefer opening downward unless space below is tight (< 180px) and above offers more space
  const openAbove = spaceBelow < Math.min(desiredMaxHeight, 200) && spaceAbove > spaceBelow;
  const placement: 'bottom' | 'top' = openAbove ? 'top' : 'bottom';
  const availableVertical = openAbove ? spaceAbove : spaceBelow;
  const maxHeight = Math.max(112, Math.min(desiredMaxHeight, availableVertical));

  const top = openAbove
    ? Math.max(edgeMargin, trigger.top - gap - maxHeight)
    : Math.min(viewport.height - edgeMargin - 64, trigger.bottom + gap);

  const horizontalOrigin = isRtl ? 'right' : 'left';
  const verticalOrigin = openAbove ? 'bottom' : 'top';

  return {
    top: Math.round(top),
    left: Math.round(left),
    width: Math.round(width),
    maxHeight: Math.round(maxHeight),
    placement,
    transformOrigin: `${verticalOrigin} ${horizontalOrigin}`,
  };
}

export interface OptionGroupBucket<T extends string = string> {
  group: string | null;
  items: SelectOptionItem<T>[];
}

/**
 * Filters options by query across label, code, description, group, and keywords
 * while preserving original group ordering and dropping empty groups.
 */
export function filterSelectOptions<T extends string>(
  options: readonly SelectOptionItem<T>[],
  rawQuery: string,
): SelectOptionItem<T>[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [...options];
  const tokens = q.split(/\s+/).filter(Boolean);
  return options.filter((opt) => {
    const haystack = [
      opt.label,
      opt.code ?? '',
      opt.description ?? '',
      opt.group ?? '',
      opt.keywords ?? '',
      opt.value,
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });
}

export function groupSelectOptions<T extends string>(
  options: readonly SelectOptionItem<T>[],
): OptionGroupBucket<T>[] {
  const buckets: OptionGroupBucket<T>[] = [];
  const indexByGroup = new Map<string, number>();

  for (const item of options) {
    const key = item.group ?? '__UNGROUPED__';
    const existingIdx = indexByGroup.get(key);
    if (existingIdx !== undefined) {
      buckets[existingIdx].items.push(item);
    } else {
      indexByGroup.set(key, buckets.length);
      buckets.push({
        group: item.group ?? null,
        items: [item],
      });
    }
  }
  return buckets;
}

/**
 * Moves active highlight index for keyboard navigation while skipping disabled items.
 */
export function getNextOptionIndex<T extends string>(
  options: readonly SelectOptionItem<T>[],
  currentIndex: number,
  direction: 'next' | 'prev' | 'first' | 'last',
): number {
  const len = options.length;
  if (len === 0) return -1;

  if (direction === 'first') {
    for (let i = 0; i < len; i++) {
      if (!options[i].disabled) return i;
    }
    return -1;
  }

  if (direction === 'last') {
    for (let i = len - 1; i >= 0; i--) {
      if (!options[i].disabled) return i;
    }
    return -1;
  }

  const delta = direction === 'next' ? 1 : -1;
  let idx = currentIndex;
  for (let step = 0; step < len; step++) {
    idx = (idx + delta + len) % len;
    if (!options[idx].disabled) return idx;
  }
  return -1;
}
