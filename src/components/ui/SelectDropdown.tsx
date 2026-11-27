"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

interface SelectDropdownProps {
  id: string;
  value: string | number;
  onChange?: (event: { target: { value: string } }) => void;
  onValueChange?: (value: string) => void;
  options: SelectOption[];
  label?: string;
  srOnlyLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  tabular?: boolean;
  className?: string;
  wrapperClassName?: string;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxHeight: number;
}

export function SelectDropdown({
  id,
  value,
  onChange,
  onValueChange,
  options,
  label,
  srOnlyLabel,
  placeholder = "Pilih...",
  disabled = false,
  size = "md",
  tabular = false,
  className = "",
  wrapperClassName = "",
}: SelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const stringValue = String(value);
  const selectedOption = options.find((opt) => String(opt.value) === stringValue);

  function computeCoords() {
    const el = triggerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpwards = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(260, openUpwards ? spaceAbove : spaceBelow));
    const menuWidth = Math.max(rect.width, 160);
    const maxLeft = Math.max(8, window.innerWidth - menuWidth - 8);

    return {
      top: openUpwards ? undefined : rect.bottom + 6,
      bottom: openUpwards ? window.innerHeight - rect.top + 6 : undefined,
      left: Math.min(rect.left, maxLeft),
      minWidth: rect.width,
      maxHeight,
    };
  }

  function openMenu() {
    if (disabled) return;
    const currentIdx = options.findIndex((opt) => String(opt.value) === stringValue && !opt.disabled);
    const fallbackIdx = options.findIndex((opt) => !opt.disabled);
    setActiveIndex(currentIdx >= 0 ? currentIdx : fallbackIdx);
    setCoords(computeCoords());
    setOpen(true);
  }

  function selectOption(opt: SelectOption) {
    if (opt.disabled) return;
    const nextVal = String(opt.value);
    onChange?.({ target: { value: nextVal } });
    onValueChange?.(nextVal);
    setOpen(false);
    triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleWindowResizeOrScroll() {
      setCoords(computeCoords());
    }

    function handleEscape(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("resize", handleWindowResizeOrScroll);
    window.addEventListener("scroll", handleWindowResizeOrScroll, true);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("resize", handleWindowResizeOrScroll);
      window.removeEventListener("scroll", handleWindowResizeOrScroll, true);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  function findNextEnabledIndex(start: number, step: 1 | -1): number {
    if (options.length === 0) return -1;
    let idx = start;
    for (let i = 0; i < options.length; i += 1) {
      idx = (idx + step + options.length) % options.length;
      if (!options[idx]?.disabled) return idx;
    }
    return -1;
  }

  function handleTriggerKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => findNextEnabledIndex(prev < 0 ? -1 : prev, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => findNextEnabledIndex(prev < 0 ? 0 : prev, -1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const target = options[activeIndex];
      if (target) selectOption(target);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  const sizeClasses =
    size === "sm"
      ? "py-1.5 pl-3 pr-2.5 text-xs sm:text-sm"
      : "py-2 pl-3 pr-3 text-sm";

  const accessibleLabel = label || srOnlyLabel;

  const menuContent =
    open && typeof document !== "undefined"
      ? createPortal(
          <>
            {/* Mobile backdrop */}
            <div
              className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] dark:bg-slate-950/70 sm:hidden"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />

            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              aria-label={accessibleLabel}
              style={
                coords
                  ? ({
                      "--menu-top": coords.top !== undefined ? `${coords.top}px` : "auto",
                      "--menu-bottom": coords.bottom !== undefined ? `${coords.bottom}px` : "auto",
                      "--menu-left": `${coords.left}px`,
                      "--menu-min-w": `${coords.minWidth}px`,
                      "--menu-max-h": `${coords.maxHeight}px`,
                    } as React.CSSProperties)
                  : undefined
              }
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-[70vh] flex-col rounded-t-2xl border border-slate-200 bg-white p-2 shadow-xl ring-1 ring-slate-900/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/10 sm:inset-x-auto sm:bottom-[var(--menu-bottom)] sm:left-[var(--menu-left)] sm:top-[var(--menu-top)] sm:min-w-[var(--menu-min-w)] sm:max-w-[calc(100vw-1rem)] sm:max-h-[var(--menu-max-h)] sm:rounded-xl sm:p-1.5"
            >
              {accessibleLabel && (
                <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 px-2 pb-2 dark:border-slate-800 sm:hidden">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {accessibleLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    Tutup
                  </button>
                </div>
              )}

              <div className="overflow-y-auto overscroll-contain space-y-0.5">
                {options.map((opt, idx) => {
                  const isSelected = String(opt.value) === stringValue;
                  const isActive = idx === activeIndex;

                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => selectOption(opt)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors sm:py-1.5 ${
                        tabular ? "tabular-nums" : ""
                      } ${
                        opt.disabled
                          ? "cursor-not-allowed text-slate-400 dark:text-slate-600"
                          : isSelected
                            ? "bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                            : isActive
                              ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                              : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && (
                        <Check
                          className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>,
          document.body,
        )
      : null;

  return (
    <div className={wrapperClassName}>
      {label && (
        <label
          htmlFor={id}
          className={`mb-1.5 block font-medium text-slate-700 dark:text-slate-300 ${
            size === "sm" ? "text-xs" : "text-sm"
          }`}
        >
          {label}
        </label>
      )}
      {!label && srOnlyLabel && (
        <label htmlFor={id} className="sr-only">
          {srOnlyLabel}
        </label>
      )}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white text-left font-medium text-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-500 ${
          open
            ? "border-teal-600 ring-2 ring-teal-600/20 dark:border-teal-500"
            : "border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600"
        } ${sizeClasses} ${tabular ? "tabular-nums" : ""} ${className}`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 dark:text-slate-400 ${
            open ? "rotate-180 text-teal-600 dark:text-teal-400" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {menuContent}
    </div>
  );
}
