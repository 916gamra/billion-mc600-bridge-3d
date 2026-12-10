import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Image as ImageIcon, Wrench } from 'lucide-react';
import { InspectorSection } from './InspectorShell';
import type { AppLocale } from '../utils/workspaceLocales';

export interface StudioHoverPayload<TPartId extends string> {
  partId: TPartId;
  screenX: number;
  screenY: number;
}

export interface StudioControllerCallbacks<TState, TPartId extends string, THover> {
  onSelectPart: (partId: TPartId | null) => void;
  onHoverPart: (info: THover | null) => void;
  onStateUpdate: (state: TState) => void;
  onWebglError: (message: string) => void;
}

export interface StudioControllerInstance<TControls, TPreset extends string> {
  applyControls: (controls: TControls) => void;
  focusPreset: (preset: TPreset) => void;
  dispose: () => void;
}

export interface UseStudioSceneViewOptions<
  TState,
  TPartId extends string,
  THover,
  TControls,
  TPreset extends string,
  TController extends StudioControllerInstance<TApplyControls, TPreset>,
  TTab extends string = 'INSPECT' | 'PARTS' | 'PHOTOS',
  TApplyControls = TControls,
> {
  initialState: TState;
  initialPreset: TPreset;
  initialDrawerTab: TTab;
  inspectTab: TTab;
  initialSelectedPartId?: TPartId | null;
  webglErrorMessage: string;
  onInspectorOpenChange: (open: boolean) => void;
  onStateSync?: (state: TState) => void;
  createController: (
    mountEl: HTMLElement,
    initialState: TState,
    callbacks: StudioControllerCallbacks<TState, TPartId, THover>,
  ) => TController;
  controls: TControls;
  mapControls?: (controls: TControls, selectedPartId: TPartId | null) => TApplyControls;
}

export function useStudioSceneView<
  TState,
  TPartId extends string,
  THover,
  TControls,
  TPreset extends string,
  TController extends StudioControllerInstance<TApplyControls, TPreset>,
  TTab extends string = 'INSPECT' | 'PARTS' | 'PHOTOS',
  TApplyControls = TControls,
>({
  initialState,
  initialPreset,
  initialDrawerTab,
  inspectTab,
  initialSelectedPartId = null,
  webglErrorMessage,
  onInspectorOpenChange,
  onStateSync,
  createController,
  controls,
  mapControls,
}: UseStudioSceneViewOptions<
  TState,
  TPartId,
  THover,
  TControls,
  TPreset,
  TController,
  TTab,
  TApplyControls
>) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<TController | null>(null);

  const [telemetry, setTelemetry] = useState<TState>(initialState);
  const [selectedPartId, setSelectedPartId] = useState<TPartId | null>(initialSelectedPartId);
  const [hoverInfo, setHoverInfo] = useState<THover | null>(null);
  const [activePreset, setActivePreset] = useState<TPreset>(initialPreset);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerTab, setDrawerTab] = useState<TTab>(initialDrawerTab);
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: TPartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
        setDrawerTab(inspectTab);
        onInspectorOpenChange(true);
      }
    },
    [inspectTab, onInspectorOpenChange],
  );

  const handleStateUpdate = useCallback(
    (st: TState) => {
      setTelemetry(st);
      onStateSync?.(st);
    },
    [onStateSync],
  );

  const callbacksRef = useRef({
    onSelectPart: handleSelectPart,
    onHoverPart: (info: THover | null) => setHoverInfo(info),
    onStateUpdate: handleStateUpdate,
    onWebglError: (msg: string) => setWebglError(msg),
    createController,
    initialState,
    webglErrorMessage,
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onHoverPart: (info: THover | null) => setHoverInfo(info),
    onStateUpdate: handleStateUpdate,
    onWebglError: (msg: string) => setWebglError(msg),
    createController,
    initialState,
    webglErrorMessage,
  };

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;

    try {
      const controller = callbacksRef.current.createController(
        mountEl,
        callbacksRef.current.initialState,
        {
          onSelectPart: (pid) => callbacksRef.current.onSelectPart(pid),
          onHoverPart: (info) => callbacksRef.current.onHoverPart(info),
          onStateUpdate: (st) => callbacksRef.current.onStateUpdate(st),
          onWebglError: (msg) => callbacksRef.current.onWebglError(msg),
        },
      );
      controllerRef.current = controller;
      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglError(callbacksRef.current.webglErrorMessage);
      return undefined;
    }
  }, []);

  const mapControlsRef = useRef(mapControls);
  mapControlsRef.current = mapControls;

  useEffect(() => {
    const applied = mapControlsRef.current
      ? mapControlsRef.current(controls, selectedPartId)
      : (controls as unknown as TApplyControls);
    controllerRef.current?.applyControls(applied);
  }, [controls, selectedPartId]);

  const handleFocusPreset = useCallback((preset: TPreset) => {
    setActivePreset(preset);
    controllerRef.current?.focusPreset(preset);
  }, []);

  return {
    canvasMountRef,
    controllerRef,
    telemetry,
    selectedPartId,
    setSelectedPartId,
    hoverInfo,
    activePreset,
    setActivePreset,
    dockCollapsed,
    setDockCollapsed,
    drawerTab,
    setDrawerTab,
    modalAssetPath,
    setModalAssetPath,
    webglError,
    handleFocusPreset,
  };
}

export interface StudioCanvasStageProps<TPartId extends string> {
  canvasMountRef: React.RefObject<HTMLDivElement | null>;
  canvasTestId: string;
  canvasClassName?: string;
  webglError: string | null;
  webglFallbackBgClass?: string;
  hoverInfo: StudioHoverPayload<TPartId> | null;
  hoveredPart?: {
    arabicTitle: string;
    frenchName: string;
    accent: string;
  } | null;
  tooltipMaxWidthClass?: string;
  tooltipRightClamp?: number;
  locale?: AppLocale;
}

export function StudioCanvasStage<TPartId extends string>({
  canvasMountRef,
  canvasTestId,
  canvasClassName = 'absolute inset-0 w-full h-full',
  webglError,
  webglFallbackBgClass = 'bg-[#0d1219]',
  hoverInfo,
  hoveredPart,
  tooltipMaxWidthClass = 'max-w-[290px]',
  tooltipRightClamp = 300,
  locale = 'ar',
}: StudioCanvasStageProps<TPartId>) {
  return (
    <>
      <div ref={canvasMountRef} data-testid={canvasTestId} className={canvasClassName} />

      {webglError && (
        <div
          className={`absolute inset-0 z-30 flex items-center justify-center ${webglFallbackBgClass} p-6`}
        >
          <div className="max-w-md p-6 rounded-xl bg-[#131b26] border border-slate-700 text-center space-y-2">
            <h2 className="text-base font-bold text-amber-300">
              {locale === 'fr'
                ? 'Impossible d’initialiser la scène 3D'
                : 'تعذّر تشغيل المشهد ثلاثي الأبعاد'}
            </h2>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {hoverInfo && hoveredPart && (
        <div
          className={`fixed z-30 pointer-events-none px-3 py-1.5 rounded-xl oneui-floating-bar ${tooltipMaxWidthClass}`}
          style={{
            left: Math.min(hoverInfo.screenX + 14, window.innerWidth - tooltipRightClamp),
            top: Math.max(82, hoverInfo.screenY - 46),
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-xs shrink-0"
              style={{ backgroundColor: hoveredPart.accent }}
            />
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {locale === 'fr' ? hoveredPart.frenchName : hoveredPart.arabicTitle}
            </span>
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono truncate mt-0.5" dir="ltr">
            {locale === 'fr' ? hoveredPart.arabicTitle : hoveredPart.frenchName}
          </div>
        </div>
      )}
    </>
  );
}

export interface StudioPartInspectCardProps {
  title: string;
  frenchName: string;
  frenchNameClass?: string;
  bodyText: string;
  noteTitle?: string;
  noteText: string;
  onFocus: () => void;
  contextLabel?: string;
  contextValue?: string;
  contextValueClass?: string;
  contextLtr?: boolean;
  focusLabel?: string;
}

export const StudioPartInspectCard: React.FC<StudioPartInspectCardProps> = ({
  title,
  frenchName,
  frenchNameClass = 'text-amber-700 dark:text-amber-300',
  bodyText,
  noteTitle,
  noteText,
  onFocus,
  contextLabel,
  contextValue,
  contextValueClass = 'text-sky-700 dark:text-sky-300 font-medium',
  contextLtr = false,
  focusLabel = 'تركيز',
}) => (
  <InspectorSection
    title={title}
    action={
      <button
        type="button"
        onClick={onFocus}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] border border-slate-900/[0.1] text-[11px] font-semibold text-sky-700 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] dark:border-white/[0.1] dark:text-sky-300 shrink-0 cursor-pointer"
      >
        <Crosshair className="w-3.5 h-3.5" />
        <span>{focusLabel}</span>
      </button>
    }
  >
    <p className={`text-[11px] font-mono ${frenchNameClass}`} dir="ltr">
      {frenchName}
    </p>
    {contextLabel && contextValue && (
      <div className="px-3 py-2 rounded-2xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-black/25 dark:border-white/[0.07] text-[11px]">
        <span className="text-slate-500 dark:text-slate-400">{contextLabel}: </span>
        <span className={contextValueClass} dir={contextLtr ? 'ltr' : undefined}>
          {contextValue}
        </span>
      </div>
    )}
    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">{bodyText}</p>
    <div className="p-3 rounded-2xl bg-amber-50/90 border border-amber-500/30 text-xs text-amber-950 dark:bg-amber-500/[0.08] dark:border-amber-400/25 dark:text-amber-100/90 leading-relaxed">
      {noteTitle && (
        <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300 mb-1">
          <Wrench className="w-3.5 h-3.5" />
          <span>{noteTitle}</span>
        </div>
      )}
      {noteText}
    </div>
  </InspectorSection>
);

export interface StudioPartsListItem<TPartId extends string> {
  id: TPartId;
  arabicTitle: string;
  englishName?: string;
  frenchName?: string;
  accent: string;
}

export interface StudioPartsListProps<TPart extends StudioPartsListItem<string>> {
  parts: readonly TPart[];
  selectedPartId: string | null;
  onSelect: (part: TPart) => void;
  activeClassName: string;
  getTestId?: (part: TPart) => string | undefined;
  subtitleKey?: 'englishName' | 'frenchName' | 'none';
  locale?: AppLocale;
}

export function StudioPartsList<TPart extends StudioPartsListListItemConstraint>({
  parts,
  selectedPartId,
  onSelect,
  activeClassName,
  getTestId,
  subtitleKey = 'englishName',
  locale = 'ar',
}: StudioPartsListProps<TPart>) {
  const isFr = locale === 'fr';
  return (
    <div className="space-y-1.5">
      {parts.map((part) => {
        const active = selectedPartId === part.id;
        const displayTitle = isFr
          ? part.frenchName ?? part.englishName ?? part.arabicTitle
          : part.arabicTitle;
        const subtitle = isFr
          ? part.englishName && part.englishName !== displayTitle
            ? part.englishName
            : undefined
          : subtitleKey === 'englishName'
            ? part.englishName
            : subtitleKey === 'frenchName'
              ? part.frenchName
              : undefined;
        return (
          <button
            key={part.id}
            type="button"
            data-testid={getTestId?.(part)}
            onClick={() => onSelect(part)}
            className={`w-full px-3 py-2.5 rounded-2xl ${
              isFr ? 'text-left' : 'text-right'
            } flex items-center justify-between gap-2 cursor-pointer transition-colors ${
              active ? activeClassName : 'oneui-soft-row text-slate-800 dark:text-slate-200'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{displayTitle}</div>
              {subtitle && (
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5" dir="ltr">
                  {subtitle}
                </div>
              )}
            </div>
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: part.accent }}
            />
          </button>
        );
      })}
    </div>
  );
}

type StudioPartsListListItemConstraint = StudioPartsListItem<string>;

export interface StudioCapsuleOption<T extends string> {
  id: T;
  label: string;
  testId?: string;
}

export interface StudioSegmentedCapsulesProps<T extends string> {
  ariaLabel: string;
  options: readonly StudioCapsuleOption<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  dir?: 'ltr' | 'rtl';
  className?: string;
  itemClassName?: string;
  getActiveClass?: (id: T) => string;
}

export function StudioSegmentedCapsules<T extends string>({
  ariaLabel,
  options,
  activeId,
  onSelect,
  dir,
  className = 'oneui-capsule-track rounded-[18px] p-1 inline-flex items-center gap-0.5 flex-wrap max-w-full',
  itemClassName = 'h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0',
  getActiveClass,
}: StudioSegmentedCapsulesProps<T>) {
  return (
    <div role="group" aria-label={ariaLabel} className={className} dir={dir}>
      {options.map((opt) => {
        const active = activeId === opt.id;
        const activeStyle = getActiveClass ? getActiveClass(opt.id) : 'oneui-active-capsule';
        return (
          <button
            key={opt.id}
            type="button"
            data-testid={opt.testId}
            aria-pressed={active}
            onClick={() => onSelect(opt.id)}
            className={`${itemClassName} ${
              active
                ? activeStyle
                : 'text-slate-600 hover:text-slate-950 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.08]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export interface StudioReferencePhotoCardProps {
  src: string;
  alt: string;
  title: string;
  subtitle?: string;
  testId?: string;
  onClick: () => void;
  className?: string;
  imgClassName?: string;
}

export const StudioReferencePhotoCard: React.FC<StudioReferencePhotoCardProps> = ({
  src,
  alt,
  title,
  subtitle,
  testId,
  onClick,
  className = 'border-slate-900/[0.1] hover:border-sky-500/60 dark:border-white/[0.08] dark:hover:border-sky-400/50',
  imgClassName = 'w-full h-28 object-contain p-1 bg-white',
}) => (
  <button
    type="button"
    data-testid={testId}
    onClick={onClick}
    className={`group rounded-2xl bg-white/90 dark:bg-black/30 border overflow-hidden text-right cursor-pointer transition-colors ${className}`}
  >
    <img src={src} alt={alt} loading="lazy" decoding="async" className={imgClassName} />
    <div className="p-2">
      <div className="text-[11px] text-slate-900 dark:text-slate-200 font-medium leading-snug line-clamp-2">
        {title}
      </div>
      {subtitle && (
        <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight line-clamp-2 mt-0.5">
          {subtitle}
        </div>
      )}
    </div>
  </button>
);

export const StudioEmptyPhotoPlaceholder: React.FC<{
  cardTestId?: string;
  slotTestId?: string;
  title: string;
  subtitle?: string;
  emptySlotLabel?: string;
}> = ({ cardTestId, slotTestId, title, subtitle, emptySlotLabel = 'مكان فارغ للصورة' }) => (
  <button
    type="button"
    data-testid={cardTestId}
    disabled
    className="rounded-2xl bg-slate-900/[0.03] border border-dashed border-slate-400/70 dark:bg-black/30 dark:border-slate-700/90 cursor-default overflow-hidden text-right transition-colors"
  >
    <div
      data-testid={slotTestId}
      className="w-full h-24 bg-slate-100/80 border-b border-dashed border-slate-300 dark:bg-[#0b1119] dark:border-slate-800 flex flex-col items-center justify-center gap-1 text-slate-500"
    >
      <ImageIcon className="w-5 h-5 opacity-60" />
      <span className="text-[10px] font-medium">{emptySlotLabel}</span>
    </div>
    <div className="p-2 text-[10.5px] leading-snug">
      <div className="font-bold text-slate-900 dark:text-slate-100 truncate">{title}</div>
      {subtitle && <div className="text-slate-500 dark:text-slate-400 truncate mt-0.5">{subtitle}</div>}
    </div>
  </button>
);
