import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  computeDropdownGeometry,
  filterSelectOptions,
  getNextOptionIndex,
  groupSelectOptions,
  type DropdownGeometry,
  type SelectOptionItem,
} from '../utils/selectLayout';

export type { SelectOptionItem };

export type OneUiSelectVariant = 'field' | 'pill' | 'compact';

export interface OneUiSelectProps<T extends string = string> {
  id?: string;
  value: T;
  options: readonly SelectOptionItem<T>[];
  onChange: (nextValue: T) => void;
  ariaLabel?: string;
  placeholder?: string;
  variant?: OneUiSelectVariant;
  /** Enables live search bar inside the popover (auto-enabled when options.length >= 8) */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Visual accent color when open/focused */
  accent?: 'sky' | 'amber';
  /** Highlight trigger subtly when representing a non-default active filter */
  activeHighlight?: boolean;
  /** Minimum popover width in px (prevents narrow table cells from crushing option labels) */
  menuMinWidth?: number;
  menuMaxWidth?: number;
  /** Text direction for trigger value (e.g. 'ltr' for wire section or voltage codes) */
  dir?: 'rtl' | 'ltr';
  /** Optional explicit text direction for the floating dropdown menu */
  menuDir?: 'rtl' | 'ltr';
  emptyLabel?: string;
  mono?: boolean;
  disabled?: boolean;
  className?: string;
  'data-testid'?: string;
}

export function OneUiSelect<T extends string = string>({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  placeholder = 'اختر...',
  variant = 'field',
  searchable,
  searchPlaceholder = 'بحث سريع...',
  accent = 'sky',
  activeHighlight = false,
  menuMinWidth,
  menuMaxWidth = 360,
  dir,
  menuDir,
  emptyLabel,
  mono = false,
  disabled = false,
  className = '',
  'data-testid': testId,
}: OneUiSelectProps<T>) {
  const reactId = useId();
  const listboxId = `oneui-listbox-${reactId}`;

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [geometry, setGeometry] = useState<DropdownGeometry | null>(null);
  const [triggerBottomOffset, setTriggerBottomOffset] = useState<number>(0);
  const [resolvedMenuRtl, setResolvedMenuRtl] = useState<boolean>(true);

  const showSearch = searchable ?? options.length >= 8;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filteredOptions = useMemo(
    () => (showSearch ? filterSelectOptions(options, query) : [...options]),
    [options, query, showSearch],
  );

  const groupedBuckets = useMemo(
    () => groupSelectOptions(filteredOptions),
    [filteredOptions],
  );

  const optionIndexByValue = useMemo(() => {
    const map = new Map<T, number>();
    filteredOptions.forEach((item, idx) => {
      map.set(item.value, idx);
    });
    return map;
  }, [filteredOptions]);

  const resolvedMinWidth =
    menuMinWidth ??
    (variant === 'compact' ? 148 : variant === 'pill' ? 196 : 210);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // Close cleanly if trigger scrolled completely outside the viewport
    if (
      rect.bottom < 0 ||
      rect.top > window.innerHeight ||
      rect.right < 0 ||
      rect.left > window.innerWidth
    ) {
      setIsOpen(false);
      return;
    }
    const ancestorDir =
      menuDir ??
      (el.closest('[dir]')?.getAttribute('dir') as 'rtl' | 'ltr' | null) ??
      (typeof document !== 'undefined'
        ? ((document.documentElement.dir || 'rtl') as 'rtl' | 'ltr')
        : 'rtl');
    const isRtl = ancestorDir.toLowerCase() !== 'ltr';
    setResolvedMenuRtl(isRtl);

    const geom = computeDropdownGeometry({
      trigger: {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height,
      },
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
      },
      minWidth: resolvedMinWidth,
      maxWidth: menuMaxWidth,
      desiredMaxHeight: showSearch ? 336 : 292,
      gap: 6,
      edgeMargin: 12,
      isRtl,
    });
    setGeometry(geom);
    setTriggerBottomOffset(Math.max(12, Math.round(window.innerHeight - rect.top + 6)));
  }, [menuDir, menuMaxWidth, resolvedMinWidth, showSearch]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    setQuery('');
    const currentIdx = options.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(
      currentIdx >= 0 ? currentIdx : getNextOptionIndex(options, -1, 'first'),
    );
    setIsOpen(true);
  }, [disabled, options, value]);

  const closeMenu = useCallback((returnFocus = false) => {
    setIsOpen(false);
    setQuery('');
    if (returnFocus) {
      requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  const commitSelection = useCallback(
    (opt: SelectOptionItem<T>) => {
      if (opt.disabled) return;
      onChange(opt.value);
      closeMenu(true);
    },
    [closeMenu, onChange],
  );

  // Measure immediately upon opening and track scroll/resize
  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (ev: PointerEvent) => {
      const target = ev.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      closeMenu(false);
    };

    const handleScroll = (ev: Event) => {
      const target = ev.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      updatePosition();
    };

    const handleResize = () => updatePosition();

    const handleGlobalKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeMenu(true);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleGlobalKey);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleGlobalKey);
    };
  }, [closeMenu, isOpen, updatePosition]);

  // Focus search input or scroll selected option into view when menu opens
  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => {
      if (showSearch) {
        searchInputRef.current?.focus();
      }
      const activeEl = listRef.current?.querySelector<HTMLElement>(
        '[data-selected="true"]',
      );
      activeEl?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, showSearch]);

  // Keep activeIndex valid whenever filtered options change
  useEffect(() => {
    if (!isOpen) return;
    if (filteredOptions.length === 0) {
      setActiveIndex(-1);
      return;
    }
    const selIdx = filteredOptions.findIndex((o) => o.value === value && !o.disabled);
    if (selIdx >= 0 && query === '') {
      setActiveIndex(selIdx);
    } else if (activeIndex < 0 || activeIndex >= filteredOptions.length) {
      setActiveIndex(getNextOptionIndex(filteredOptions, -1, 'first'));
    }
  }, [activeIndex, filteredOptions, isOpen, query, value]);

  const handleKeyboardNavigation = (ev: React.KeyboardEvent) => {
    if (!isOpen) {
      if (
        ev.key === 'Enter' ||
        ev.key === ' ' ||
        ev.key === 'ArrowDown' ||
        ev.key === 'ArrowUp'
      ) {
        ev.preventDefault();
        openMenu();
      }
      return;
    }

    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      setActiveIndex((prev) => getNextOptionIndex(filteredOptions, prev, 'next'));
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      setActiveIndex((prev) => getNextOptionIndex(filteredOptions, prev, 'prev'));
    } else if (ev.key === 'Home') {
      ev.preventDefault();
      setActiveIndex(getNextOptionIndex(filteredOptions, -1, 'first'));
    } else if (ev.key === 'End') {
      ev.preventDefault();
      setActiveIndex(getNextOptionIndex(filteredOptions, -1, 'last'));
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      const target = filteredOptions[activeIndex];
      if (target && !target.disabled) {
        commitSelection(target);
      }
    } else if (ev.key === 'Tab') {
      closeMenu(false);
    }
  };

  // Scroll highlighted option into view on keyboard move
  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-option-idx="${activeIndex}"]`,
    );
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  const openRingClass =
    accent === 'amber'
      ? 'border-amber-500 ring-2 ring-amber-500/20 dark:border-amber-400 dark:ring-amber-400/20'
      : 'border-sky-500 ring-2 ring-sky-500/20 dark:border-sky-400 dark:ring-sky-400/20';

  const variantClasses: Record<OneUiSelectVariant, string> = {
    field: `h-8 px-2.5 rounded-xl bg-white/95 hover:bg-white dark:bg-[#0d1522] dark:hover:bg-[#121d2f] border ${
      isOpen
        ? openRingClass
        : 'border-slate-900/[0.13] hover:border-slate-900/[0.24] dark:border-white/[0.13] dark:hover:border-white/[0.24]'
    } text-xs text-slate-900 dark:text-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.04)]`,
    pill: `h-8 px-3 rounded-full border text-xs font-semibold ${
      isOpen
        ? `${openRingClass} bg-white dark:bg-[#141f30] text-slate-950 dark:text-white`
        : activeHighlight
          ? 'bg-sky-500/12 border-sky-500/35 text-sky-900 dark:bg-sky-400/16 dark:border-sky-400/35 dark:text-sky-100'
          : 'bg-white/90 hover:bg-white border-slate-900/[0.12] hover:border-slate-900/[0.22] text-slate-800 dark:bg-[#121a26] dark:hover:bg-[#172234] dark:border-white/[0.12] dark:text-slate-100'
    }`,
    compact: `h-7 px-2 rounded-lg border text-[11px] font-semibold ${
      isOpen
        ? `${openRingClass} bg-white dark:bg-[#0f1726] text-slate-950 dark:text-white`
        : 'bg-transparent hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] border-slate-900/[0.1] hover:border-slate-900/[0.2] dark:border-white/[0.1] dark:hover:border-white/[0.2] text-slate-800 dark:text-slate-200'
    }`,
  };

  const displayText = selectedOption?.label ?? placeholder;

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        data-testid={testId}
        data-value={value}
        disabled={disabled}
        onClick={() => (isOpen ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyboardNavigation}
        className={`inline-flex items-center justify-between gap-1.5 transition-all duration-150 outline-none select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-w-0 ${variantClasses[variant]} ${className}`}
      >
        <span
          className={`flex items-center gap-1.5 min-w-0 truncate ${
            mono ? 'font-mono' : ''
          }`}
          dir={dir}
        >
          {selectedOption?.dotColor && (
            <span
              className="w-2 h-2 rounded-full shrink-0 ring-1 ring-black/15 dark:ring-white/25"
              style={{ backgroundColor: selectedOption.dotColor }}
              aria-hidden="true"
            />
          )}
          <span className="truncate">{displayText}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-sky-600 dark:text-sky-300' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen &&
        geometry &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            dir={resolvedMenuRtl ? 'rtl' : 'ltr'}
            aria-label={ariaLabel}
            data-testid={testId ? `${testId}-menu` : undefined}
            data-placement={geometry.placement}
            style={{
              position: 'fixed',
              left: `${geometry.left}px`,
              width: `${geometry.width}px`,
              ...(geometry.placement === 'top'
                ? { bottom: `${triggerBottomOffset}px` }
                : { top: `${geometry.top}px` }),
              maxHeight: `${geometry.maxHeight}px`,
              transformOrigin: geometry.transformOrigin,
              zIndex: 9999,
            }}
            className="oneui-select-menu rounded-[20px] flex flex-col overflow-hidden p-1.5"
          >
            {showSearch && (
              <div className="px-1 pt-0.5 pb-1.5 border-b border-slate-900/[0.07] dark:border-white/[0.08] shrink-0">
                <div className="relative">
                  <Search
                    className={`w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                      resolvedMenuRtl ? 'right-2.5' : 'left-2.5'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyboardNavigation}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className={`w-full h-8 rounded-full bg-slate-900/[0.045] dark:bg-white/[0.06] border border-slate-900/[0.08] dark:border-white/[0.1] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 ${
                      resolvedMenuRtl ? 'pr-8 pl-7' : 'pl-8 pr-7'
                    }`}
                  />
                  {query && (
                    <button
                      type="button"
                      aria-label={resolvedMenuRtl ? 'مسح البحث' : 'Effacer'}
                      onClick={() => {
                        setQuery('');
                        searchInputRef.current?.focus();
                      }}
                      className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer ${
                        resolvedMenuRtl ? 'left-2' : 'right-2'
                      }`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div
              ref={listRef}
              className="flex-1 overflow-y-auto tech-scroll py-0.5 space-y-0.5"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  {emptyLabel ??
                    (resolvedMenuRtl ? 'لا توجد خيارات مطابقة' : 'Aucune option correspondante')}
                </div>
              ) : (
                groupedBuckets.map((bucket, bucketIdx) => (
                  <div
                    key={bucket.group ?? `grp-${bucketIdx}`}
                    className={
                      bucketIdx > 0 && bucket.group
                        ? 'pt-1 mt-1 border-t border-slate-900/[0.07] dark:border-white/[0.08]'
                        : ''
                    }
                  >
                    {bucket.group && (
                      <div className="px-2.5 pt-1 pb-1 text-[10.5px] font-bold text-slate-500 dark:text-slate-400 select-none">
                        {bucket.group}
                      </div>
                    )}
                    {bucket.items.map((opt) => {
                      const idx = optionIndexByValue.get(opt.value) ?? -1;
                      const isSelected = opt.value === value;
                      const isHighlighted = idx === activeIndex;
                      return (
                        <button
                          key={opt.value || '__empty__'}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          data-selected={isSelected ? 'true' : 'false'}
                          data-option-value={opt.value}
                          data-option-idx={idx}
                          disabled={opt.disabled}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => commitSelection(opt)}
                          className={`w-full min-h-[34px] px-2.5 py-1.5 rounded-[13px] flex items-center justify-between gap-2 transition-colors duration-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            resolvedMenuRtl ? 'text-right' : 'text-left'
                          } ${
                            isSelected
                              ? 'bg-sky-500/[0.13] text-sky-950 dark:bg-sky-400/[0.18] dark:text-sky-50 font-semibold'
                              : isHighlighted
                                ? 'bg-slate-900/[0.06] text-slate-950 dark:bg-white/[0.09] dark:text-white'
                                : 'text-slate-800 dark:text-slate-200 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0 flex-1">
                            {opt.dotColor && (
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/15 dark:ring-white/25"
                                style={{ backgroundColor: opt.dotColor }}
                                aria-hidden="true"
                              />
                            )}
                            {opt.code ? (
                              <span className="flex items-center gap-2 min-w-0 flex-1">
                                <span
                                  className="font-mono text-[11px] font-bold text-sky-700 dark:text-sky-300 shrink-0"
                                  dir="ltr"
                                >
                                  {opt.code}
                                </span>
                                {opt.description && (
                                  <span className="text-xs truncate text-slate-700 dark:text-slate-200">
                                    {opt.description}
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span
                                className={`text-xs truncate ${
                                  mono ? 'font-mono' : ''
                                }`}
                                dir={dir}
                              >
                                {opt.label}
                              </span>
                            )}
                          </span>
                          {isSelected && (
                            <Check
                              className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-300"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
