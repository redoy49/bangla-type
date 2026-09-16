import Link from "next/link";
import ThemeToggle from "@/components/ui/ThemeToggle";

export default function Header() {
  return (
    <header className="flex items-center justify-between px-6 py-4 border-b border-border">
      <Link href="/" className="text-lg font-bold tracking-tight">
        Bangla<span className="text-accent">Type</span>
      </Link>
      <nav className="flex items-center gap-1.5 text-sm text-text-dim">
        <Link
          href="/"
          className="px-3.5 py-1.5 rounded-full hover:bg-surface-2 hover:text-text transition-all duration-200 ease-out"
        >
          Test
        </Link>
        <Link
          href="/history"
          className="px-3.5 py-1.5 rounded-full hover:bg-surface-2 hover:text-text transition-all duration-200 ease-out"
        >
          History
        </Link>
        <span className="w-2" />
        <ThemeToggle />
      </nav>
    </header>
  );
}
