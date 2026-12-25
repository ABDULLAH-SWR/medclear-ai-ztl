"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

interface Props { open: boolean; onClose: () => void; title: string; children: ReactNode }

function Dialog({ open, onClose, title, children, className }: Props & { className: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className={`bg-white p-0 text-ink backdrop:bg-ink/50 ${className}`}>
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
            <h2 id={id} className="text-lg font-semibold">{title}</h2>
            <button type="button" className="btn btn-quiet px-2" aria-label="Close" onClick={onClose}><X className="size-5" aria-hidden /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export const Modal = (p: Props) => <Dialog {...p} className="m-auto max-h-[85vh] w-[min(36rem,calc(100vw-2rem))] rounded-lg" />;
export const Drawer = (p: Props) => <Dialog {...p} className="mt-0 mr-0 mb-0 ml-auto h-dvh max-h-none w-[min(34rem,100vw)] max-w-none" />;
