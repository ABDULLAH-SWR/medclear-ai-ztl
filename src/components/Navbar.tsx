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
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-h-10 items-center gap-2 text-base font-bold">
          <ShieldCheck className="size-5 text-teal" aria-hidden /> MedClear AI
        </Link>
        <nav aria-label="Main" className="hidden items-center lg:flex">
          {ROUTES.filter((r) => MAIN.includes(r.href)).map((r) => (
            <Link key={r.href} href={r.href} aria-current={pathname === r.href ? "page" : undefined}
              className={`rounded-md px-3 py-2 text-sm font-medium hover:bg-canvas ${pathname === r.href ? "text-teal" : "text-ink-soft"}`}>
              {r.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden sm:block"><EngineBadge engine={state.lastEngine?.engine ?? health} model={state.lastEngine?.modelUsed} /></span>
          <div ref={menu} className="relative">
            <button type="button" className="btn btn-secondary px-3" aria-expanded={open} aria-controls="quick-nav" onClick={() => setOpen(!open)}>
              <Compass className="size-4" aria-hidden /> <span>Judge Quick-Nav</span> <ChevronDown className="size-4" aria-hidden />
            </button>
            {open && (
              <div id="quick-nav" className="absolute right-0 mt-2 max-h-[75vh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-line bg-white p-2 shadow-lg">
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
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <UserRound className="size-4 shrink-0 text-ink-soft" aria-hidden />
          <label htmlFor="role" className="sr-only">Current role</label>
          <select id="role" className="input min-w-0 flex-1 sm:w-60" value={state.role} onChange={(e) => setRole(e.target.value as Role)}>
            {(Object.keys(PERSONAS) as Role[]).map((r) => <option key={r} value={r}>{PERSONAS[r].name} ({r})</option>)}
          </select>
          <button type="button" className="btn btn-secondary px-3" title="Reset Demo Data" onClick={() => { resetDemo(); toast("Demo data is back to its starting state."); }}>
            <RotateCcw className="size-4" aria-hidden /> <span className="sr-only xl:not-sr-only">Reset Demo Data</span>
          </button>
        </div>
      </div>
    </header>
  );
}
