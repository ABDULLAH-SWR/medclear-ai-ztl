"use client";

import { useState, type FormEvent } from "react";
import { Section } from "@/components/ui/PageHeader";
import { useStore } from "@/lib/store";
import type { Memory } from "@/types/domain";

function Entry({ m }: { m: Memory }) {
  const { updateMemory, togglePin, deleteMemory } = useStore();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <li className="py-3">
      <p className="text-sm font-semibold">{m.id}, {m.kind === "WATCHLIST" ? "Watch note" : "Guidance"}, {m.pinned ? "Pinned" : "Not pinned"}</p>
      {draft === null ? <p className="text-sm break-words">{m.text}</p> : (
        <><label className="sr-only" htmlFor={`edit-${m.id}`}>Text of {m.id}</label><input id={`edit-${m.id}`} className="input mt-1" value={draft} onChange={(e) => setDraft(e.target.value)} /></>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {draft === null ? <button type="button" className="btn btn-secondary" onClick={() => setDraft(m.text)}>Edit</button> : (
          <>
            <button type="button" className="btn btn-primary" disabled={!draft.trim()} onClick={() => { updateMemory(m.id, draft); setDraft(null); }}>Save</button>
            <button type="button" className="btn btn-quiet" onClick={() => setDraft(null)}>Cancel</button>
          </>
        )}
        <button type="button" className="btn btn-secondary" onClick={() => togglePin(m.id)}>{m.pinned ? "Unpin" : "Pin"}</button>
        <button type="button" className="btn btn-quiet" onClick={() => deleteMemory(m.id)}>Delete</button>
      </div>
    </li>
  );
}

export function MemoryPanel() {
  const { state, hydrated, addMemory, clearSessionMemory } = useStore();
  const [text, setText] = useState("");
  const [kind, setKind] = useState<Memory["kind"]>("GUIDANCE");
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addMemory(text, kind);
    setText("");
  };
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="min-w-0">
        <Section title="Episodic memory" hint="Pinned entries are sent with each run. Memory adds caution or next steps and never loosens a gate.">
          <ul className="divide-y divide-line">{state.memories.map((m) => <Entry key={m.id} m={m} />)}</ul>
          {!state.memories.length && <p className="hint">No saved memories.</p>}
          <form onSubmit={add} className="mt-4 space-y-3 border-t border-line pt-4">
            <div><label className="label" htmlFor="mem-text">New memory</label><input id="mem-text" className="input" value={text} onChange={(e) => setText(e.target.value)} /></div>
            <div>
              <label className="label" htmlFor="mem-kind">Type</label>
              <select id="mem-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as Memory["kind"])}>
                <option value="GUIDANCE">Guidance</option><option value="WATCHLIST">Watch note</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary" disabled={!text.trim() || !hydrated}>Add and pin</button>
          </form>
        </Section>
      </div>
      <div className="min-w-0">
        <Section title="Session memory" hint="The most recent runs in this browser." actions={<button type="button" className="btn btn-secondary" disabled={!state.sessionMemory.length} onClick={clearSessionMemory}>Clear</button>}>
          {state.sessionMemory.length ? (
            <ul className="divide-y divide-line">
              {state.sessionMemory.map((s, i) => <li key={`${s.at}-${i}`} className="py-2 text-sm break-words">{hydrated && <span className="mr-2 text-ink-soft">{new Date(s.at).toLocaleTimeString()}</span>}{s.text}</li>)}
            </ul>
          ) : <p className="hint">Nothing yet. Run a case to fill this list.</p>}
        </Section>
      </div>
    </div>
  );
}
