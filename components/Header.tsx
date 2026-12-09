"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LuChartColumn, LuGamepad2, LuKeyboard, LuTrophy } from "react-icons/lu";
import ThemeToggle from "@/components/ui/ThemeToggle";

function BanglaTypeLogo() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="25"
        height="25"
        rx="6"
        stroke="currentColor"
        strokeWidth="1.6"
        className="text-text"
      />
      <text
        x="7.5"
        y="19"
        fill="currentColor"
        fontSize="14"
        fontFamily="var(--font-bangla), sans-serif"
        fontWeight="700"
        className="text-text"
      >
        ব
      </text>
      <rect x="20" y="7.5" width="2" height="13" rx="1" className="fill-accent" />
    </svg>
  );
}

export default function Header() {
  const pathname = usePathname();
  const isTest = pathname === "/";
  const isLearn = pathname === "/learn";
  const isLeaderboard = pathname === "/leaderboard";
  const isHistory = pathname === "/history";

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-bg">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-3.5">
        <Link href="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight shrink-0">
          <BanglaTypeLogo />
          <span>
            Bangla<span className="text-accent">Type</span>
          </span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 sm:gap-1.5 text-xs sm:text-sm text-text-dim max-w-full">
          <Link
            href="/"
            className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full whitespace-nowrap transition-colors duration-150 ${
              isTest
                ? "bg-surface-2 text-text font-medium border border-border"
                : "hover:bg-surface-2 hover:text-text"
            }`}
          >
            <LuKeyboard size={15} />
            Test
          </Link>
          <Link
            href="/learn"
            className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full whitespace-nowrap transition-colors duration-150 ${
              isLearn
                ? "bg-surface-2 text-text font-medium border border-border"
                : "hover:bg-surface-2 hover:text-text"
            }`}
          >
            <LuGamepad2 size={15} />
            Learn
          </Link>
          <Link
            href="/leaderboard"
            className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full whitespace-nowrap transition-colors duration-150 ${
              isLeaderboard
                ? "bg-surface-2 text-text font-medium border border-border"
                : "hover:bg-surface-2 hover:text-text"
            }`}
          >
            <LuTrophy size={15} />
            Leaderboard
          </Link>
          <Link
            href="/history"
            className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full whitespace-nowrap transition-colors duration-150 ${
              isHistory
                ? "bg-surface-2 text-text font-medium border border-border"
                : "hover:bg-surface-2 hover:text-text"
            }`}
          >
            <LuChartColumn size={15} />
            History
          </Link>
          <span className="hidden sm:inline-block w-1.5" />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
