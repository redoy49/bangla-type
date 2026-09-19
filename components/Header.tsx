import Link from "next/link";
import { LuChartColumn, LuKeyboard } from "react-icons/lu";
import ThemeToggle from "@/components/ui/ThemeToggle";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 border-b border-border/60 bg-bg/70 backdrop-blur-md backdrop-saturate-150">
      <Link href="/" className="text-lg font-bold tracking-tight">
        Bangla<span className="text-accent">Type</span>
      </Link>
      <nav className="flex items-center gap-1.5 text-sm text-text-dim">
        <Link
          href="/"
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full hover:bg-surface-2 hover:text-text transition-all duration-200 ease-out"
        >
          <LuKeyboard size={15} />
          Test
        </Link>
        <Link
          href="/history"
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full hover:bg-surface-2 hover:text-text transition-all duration-200 ease-out"
        >
          <LuChartColumn size={15} />
          History
        </Link>
        <span className="w-2" />
        <ThemeToggle />
      </nav>
    </header>
  );
}
