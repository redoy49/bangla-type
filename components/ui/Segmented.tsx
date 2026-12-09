"use client";

import { motion, useReducedMotion } from "motion/react";

interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
}

interface SegmentedProps<T extends string> {
  groupId: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  divided?: boolean;
}

/**
 * A pill-track segmented control: one shared highlight glides between
 * options via Motion's `layoutId` shared-layout animation, rather than each
 * button independently swapping background color. The highlight element is
 * remounted into whichever button is active; Motion detects the matching
 * `layoutId` across that move and animates the position/size delta (a FLIP
 * transition) instead of popping.
 */
export default function Segmented<T extends string>({
  groupId,
  options,
  value,
  onChange,
  disabled,
  divided = false,
}: SegmentedProps<T>) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="relative isolate flex flex-wrap items-center gap-0.5 rounded-2xl sm:rounded-full bg-bg border border-border p-0.5 max-w-full">
      {options.map((opt, idx) => {
        const active = opt.value === value;
        const prevActive = idx > 0 && options[idx - 1].value === value;
        const showDivider = divided && idx > 0 && !active && !prevActive;

        return (
          <div key={opt.value} className="flex items-center">
            {showDivider && <span aria-hidden className="hidden sm:inline-block h-3.5 w-px bg-border mx-0.5" />}
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              className={`relative px-2.5 sm:px-3.5 py-1 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition-colors duration-200 ${
                active ? "text-accent-contrast" : "text-text-dim hover:text-text"
              } ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
            >
              {active && (
                <motion.span
                  layoutId={`segmented-${groupId}`}
                  className="absolute inset-0 z-0 rounded-full bg-accent"
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { duration: 0.16, ease: [0.16, 1, 0.3, 1] }
                  }
                />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
