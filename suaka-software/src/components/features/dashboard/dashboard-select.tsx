"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface DashboardSelectOption {
  value: string;
  label: string;
}

interface DashboardSelectProps {
  ariaLabel: string;
  value: string;
  options: DashboardSelectOption[];
  onChange: (value: string) => void;
  className?: string;
  hasValue?: boolean;
}

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

/** A compact listbox used only by the dashboard's operational filters. */
export function DashboardSelect({
  ariaLabel,
  value,
  options,
  onChange,
  className,
  hasValue,
}: DashboardSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(
    Math.max(
      0,
      options.findIndex((option) => option.value === value),
    ),
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const selectedOption =
    options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    setActiveIndex(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    );
  }, [options, value]);

  useEffect(() => {
    const closeOnOutsidePointer = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", closeOnOutsidePointer);
    return () =>
      document.removeEventListener("mousedown", closeOnOutsidePointer);
  }, []);

  const selectOption = (nextValue: string) => {
    onChange(nextValue);
    setIsOpen(false);
  };

  const moveActiveOption = (offset: number) => {
    setActiveIndex(
      (index) => (index + offset + options.length) % options.length,
    );
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={
          isOpen ? `${listboxId}-${activeIndex}` : undefined
        }
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setIsOpen(true);
            moveActiveOption(1);
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setIsOpen(true);
            moveActiveOption(-1);
          }
          if (event.key === "Home") {
            event.preventDefault();
            setIsOpen(true);
            setActiveIndex(0);
          }
          if (event.key === "End") {
            event.preventDefault();
            setIsOpen(true);
            setActiveIndex(options.length - 1);
          }
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (isOpen) selectOption(options[activeIndex].value);
            else setIsOpen(true);
          }
          if (event.key === "Escape") {
            setIsOpen(false);
          }
        }}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-3 rounded-lg border border-suaka-border bg-suaka-surface px-3 text-left text-sm text-suaka-text-main shadow-[0_1px_2px_rgba(16,24,40,0.02)] transition-colors hover:border-[#D0D5DD] focus:outline-none focus:ring-2 focus:ring-suaka-primary/25",
          hasValue
            ? "border-suaka-primary text-suaka-text-main"
            : "border-suaka-border text-suaka-text-main",
          "hover:border-suaka-primary",
          className,
        )}
      >
        <span className="truncate">{selectedOption.label}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0 text-suaka-text-muted transition-transform",
            isOpen && "rotate-180",
          )}
        />
      </button>

      {isOpen ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 z-30 mt-2 min-w-full overflow-hidden rounded-lg border border-suaka-border bg-white p-1 shadow-[0_12px_24px_rgba(29,41,57,0.12)]"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;
            return (
              <button
                key={option.value}
                id={`${listboxId}-${index}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectOption(option.value)}
                className={cn(
                  "flex w-full items-center justify-between gap-4 rounded-md px-3 py-2.5 text-left text-sm transition-colors",
                  isActive || isSelected
                    ? "bg-[#F1F8F2] text-suaka-text-main"
                    : "text-suaka-text-main hover:bg-slate-50",
                )}
              >
                <span className="whitespace-nowrap">{option.label}</span>
                {isSelected ? (
                  <Check
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-suaka-primary"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default DashboardSelect;
