"use client";

import { ChevronDown, Compass, RotateCcw, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { EngineBadge } from "@/components/ui/Badges";
import { useToast } from "@/components/ui/Toast";
import { ROUTES } from "@/lib/routes";
import { PERSONAS } from "@/lib/seed";
import { useStore } from "@/lib/store";
import type { Role } from "@/types/domain";

const MAIN = ["/app", "/admin", "/data", "/audit", "/security"];

export function Navbar() {
  const pathname = usePathname();
  const { state, setRole, resetDemo } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [health, setHealth] = useState<"live" | "fallback" | null>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/health").then((r) => r.json()).then((h) => setHealth(h.engine)).catch(() => setHealth("fallback"));
  }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2 text-lg font-bold">
          <ShieldCheck className="size-5 text-teal" aria-hidden /> MedClear AI
        </Link>
        <nav aria-label="Main" className="hidden h-full items-stretch gap-6 lg:flex">
          {ROUTES.filter((r) => MAIN.includes(r.href)).map((r) => (
            <Link key={r.href} href={r.href} aria-current={pathname === r.href ? "page" : undefined}
              className={`flex items-center border-b-2 pt-0.5 text-sm font-medium transition-colors duration-150 ${pathname === r.href ? "border-teal text-ink" : "border-transparent text-ink-soft hover:border-line hover:text-ink"}`}>
              {r.label}
            </Link>
          ))}
        </nav>
        <div ref={menu} className="relative ml-auto">
          <button type="button" className="btn btn-secondary px-3 whitespace-nowrap" aria-expanded={open} aria-controls="quick-nav" onClick={() => setOpen(!open)}>
            <Compass className="size-4" aria-hidden /> Judge Quick-Nav <ChevronDown className={`size-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {open && (
            <div id="quick-nav" className="absolute right-0 mt-2 grid max-h-[75vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-line bg-white p-2 shadow-lg sm:grid-cols-2">
              {ROUTES.map((r) => (
                <Link key={r.href} href={r.href} onClick={() => setOpen(false)} aria-current={pathname === r.href ? "page" : undefined}
                  className={`block rounded-md px-3 py-2 hover:bg-canvas ${pathname === r.href ? "bg-teal-tint" : ""}`}>
                  <span className="block text-sm font-semibold">{r.label}</span>
                  <span className="block text-sm text-ink-soft">{r.description}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-line bg-canvas">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-1.5 sm:px-6 lg:px-8">
          <label htmlFor="role" className="flex shrink-0 items-center gap-2 text-sm text-ink-soft">
            <UserRound className="size-4" aria-hidden /><span className="sr-only sm:not-sr-only">Viewing as</span>
          </label>
          <select id="role" className="input min-h-9 min-w-0 flex-1 truncate py-1 sm:max-w-72" value={state.role} onChange={(e) => setRole(e.target.value as Role)}>
            {(Object.keys(PERSONAS) as Role[]).map((r) => <option key={r} value={r}>{PERSONAS[r].name} ({r})</option>)}
          </select>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span className="hidden sm:block"><EngineBadge engine={state.lastEngine?.engine ?? health} model={state.lastEngine?.modelUsed} /></span>
            <span className="sm:hidden"><EngineBadge engine={state.lastEngine?.engine ?? health} compact /></span>
            <button type="button" className="btn btn-quiet min-h-9 px-2" title="Reset Demo Data" onClick={() => { resetDemo(); toast("Demo data is back to its starting state."); }}>
              <RotateCcw className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Reset Demo Data</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
