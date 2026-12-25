"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

export interface Slide { title: string; body: ReactNode }

export function SlideDeck({ slides, label }: { slides: Slide[]; label: string }) {
  const [i, setI] = useState(0);
  const last = slides.length - 1;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, select, textarea, a, dialog")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") setI((x) => Math.min(last, x + 1));
      if (e.key === "ArrowLeft" || e.key === "PageUp") setI((x) => Math.max(0, x - 1));
      if (e.key === "Home") setI(0);
      if (e.key === "End") setI(last);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);
  return (
    <section aria-roledescription="carousel" aria-label={label} className="page">
      <div className="panel flex min-h-[32rem] flex-col p-6 sm:p-12" aria-live="polite">
        <h1 className="max-w-4xl text-3xl font-semibold sm:text-5xl">{slides[i].title}</h1>
        <div className="mt-8 flex-1 text-lg sm:text-xl">{slides[i].body}</div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="btn btn-secondary" disabled={i === 0} onClick={() => setI(i - 1)}><ArrowLeft className="size-4" aria-hidden />Back</button>
        <div className="order-first flex w-full justify-center sm:order-none sm:w-auto">
          {slides.map((s, n) => (
            <button key={s.title} type="button" aria-label={`Slide ${n + 1}: ${s.title}`} aria-current={n === i} onClick={() => setI(n)} className={`min-h-9 min-w-8 rounded text-sm font-medium ${n === i ? "bg-teal text-white" : "text-ink-soft hover:bg-white"}`}>{n + 1}</button>
          ))}
        </div>
        <button type="button" className="btn btn-primary" disabled={i === last} onClick={() => setI(i + 1)}>Next<ArrowRight className="size-4" aria-hidden /></button>
      </div>
    </section>
  );
}
