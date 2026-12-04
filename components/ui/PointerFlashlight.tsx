"use client";

import { useCallback, useRef } from "react";

interface PointerFlashlightProps {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

export default function PointerFlashlight({
  children,
  className = "",
  disabled = false,
}: PointerFlashlightProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || !ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      ref.current.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      ref.current.style.setProperty("--my", `${e.clientY - rect.top}px`);
    },
    [disabled]
  );

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`tray-recessed ${disabled ? "" : "flashlight-tray"} ${className}`}
    >
      {children}
    </div>
  );
}
