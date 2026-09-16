import Link from "next/link";
import ThemeToggle from "@/components/ui/ThemeToggle";

export default function Header() {
  return (
    <header className="flex items-center justify-between px-6 py-4 border-b border-border">
      <Link href="/" className="text-lg font-bold tracking-tight">
        Bangla<span className="text-accent">Type</span>
      </Link>
      <nav className="flex items-center gap-4 text-sm text-text-dim">
        <Link href="/" className="hover:text-text transition-colors">
          Test
        </Link>
        <Link href="/history" className="hover:text-text transition-colors">
          History
        </Link>
        <ThemeToggle />
      </nav>
    </header>
  );
}
