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
}: SegmentedProps<T>) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="relative isolate flex gap-1 rounded-full bg-surface-2/50 p-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={`relative px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors duration-200 ${
              active ? "text-accent-contrast" : "text-text-dim hover:text-text"
            } ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
          >
            {active && (
              <motion.span
                layoutId={`segmented-${groupId}`}
                className="absolute inset-0 z-0 rounded-full bg-accent shadow-sm shadow-accent/25"
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.16, ease: [0.16, 1, 0.3, 1] }
                }
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
