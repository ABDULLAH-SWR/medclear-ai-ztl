"use client";

import { CircleAlert, CircleCheck, Download, FlaskConical, ShieldCheck, Undo2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/Badges";
import { Drawer } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { downloadText } from "@/lib/download";
import type { ChainReport } from "@/lib/hash";
import { useStore } from "@/lib/store";
import type { AuditEntry } from "@/types/domain";

const PAGE_SIZE = 25;
const COLUMNS = ["seq", "at", "actor", "role", "action", "caseId", "summary", "details", "prevHash", "hash"] as const;

/** Quotes every cell and defuses values a spreadsheet would run as a formula. */
function csvCell(value: unknown): string {
  let text = value === null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
const toCsv = (rows: AuditEntry[]) => [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(","))].join("\r\n");

export function AuditLedger() {
  const { state, hydrated, verify, tamper, restoreTamper, logExport } = useStore();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("");
  const [role, setRole] = useState("");
  const [caseId, setCaseId] = useState("");
  const [shown, setShown] = useState(PAGE_SIZE);
  const [report, setReport] = useState<ChainReport | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const unique = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => Boolean(v)))].sort();
  const q = query.trim().toLowerCase();
  const rows = [...state.audit].reverse().filter((e) =>
    (!action || e.action === action) && (!role || e.role === role) && (!caseId || e.caseId === caseId) &&
    (!q || `${e.seq} ${e.actor} ${e.role} ${e.action} ${e.caseId ?? ""} ${e.summary} ${e.hash} ${JSON.stringify(e.details)}`.toLowerCase().includes(q)));
  const broken = report && !report.valid ? report.brokenSeq : null;
  const limit = Math.max(shown, rows.findIndex((r) => r.seq === broken) + 1);
  const entry = state.audit.find((e) => e.seq === open);

  const clear = () => { setQuery(""); setAction(""); setRole(""); setCaseId(""); setShown(PAGE_SIZE); };
  const exportRows = (format: "csv" | "json") => {
    if (format === "csv") downloadText("medclear-ledger.csv", toCsv(rows), "text/csv");
    else downloadText("medclear-ledger.json", JSON.stringify(rows, null, 2));
    logExport(`Audit ledger (${rows.length} rows)`, format);
    toast(`${rows.length} rows exported as ${format.toUpperCase()}.`);
  };

  const filter = (id: string, label: string, value: string, set: (v: string) => void, options: string[]) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} className="input" value={value} onChange={(e) => { set(e.target.value); setShown(PAGE_SIZE); }}>
        <option value="">All</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );

  return (
    <div className="page">
      <PageHeader
        title="Audit ledger"
        actions={<>
          <button type="button" className="btn btn-secondary" disabled={!hydrated || !rows.length} onClick={() => exportRows("csv")}><Download className="size-4" aria-hidden />Export CSV</button>
          <button type="button" className="btn btn-secondary" disabled={!hydrated || !rows.length} onClick={() => exportRows("json")}><Download className="size-4" aria-hidden />Export JSON</button>
        </>}
      >
        Every step is recorded without patient details. Each entry carries the hash of the one before it, so an edit can be detected. This demo keeps the ledger in your browser.
      </PageHeader>

      <div className="panel mb-6 p-5">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" data-testid="verify-chain" disabled={!hydrated} onClick={() => setReport(verify())}><ShieldCheck className="size-4" aria-hidden />Verify Chain</button>
          <button type="button" className="btn btn-secondary" data-testid="simulate-tamper" disabled={!hydrated || Boolean(state.tampered)} onClick={() => {
            if (tamper() === null) return toast("The ledger is too short to tamper with.", "error");
            clear();
            setReport(verify());
          }}><FlaskConical className="size-4" aria-hidden />Simulate Tamper</button>
          <button type="button" className="btn btn-secondary" disabled={!state.tampered} onClick={() => { restoreTamper(); setReport(null); toast("The original entry is back. Verify the chain to confirm."); }}><Undo2 className="size-4" aria-hidden />Restore</button>
        </div>
        <div role="status" data-testid="chain-result" className="mt-3 text-sm">
          {!report ? <p className="hint">{state.tampered ? `Entry ${state.tampered.seq} has a simulated edit. Verify the chain to flag it, or restore it.` : "The chain has not been checked on this visit."}</p>
            : report.valid ? <p className="flex items-start gap-2 rounded-md bg-teal-tint px-3 py-2 text-teal"><CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />Chain valid. {report.checked} entries checked. {report.reason}</p>
              : <p className="flex items-start gap-2 rounded-md bg-red-tint px-3 py-2 text-red"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />Chain broken at entry {report.brokenSeq}. {report.reason}</p>}
        </div>
      </div>

      <div className="panel p-5">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label" htmlFor="audit-search">Search</label>
            <input id="audit-search" type="search" className="input" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE_SIZE); }} />
          </div>
          {filter("audit-action", "Action", action, setAction, unique(state.audit.map((e) => e.action)))}
          {filter("audit-role", "Role", role, setRole, unique(state.audit.map((e) => e.role)))}
          {filter("audit-case", "Case", caseId, setCaseId, unique(state.audit.map((e) => e.caseId)))}
        </div>
        <p className="hint mb-2">{rows.length} of {state.audit.length} entries, newest first.</p>
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr>{["Seq", "Time", "Actor and role", "Action", "Case", "Summary", "Hash"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>
              {rows.slice(0, limit).map((e) => (
                <tr key={e.seq} data-testid="audit-row" data-seq={e.seq} onClick={() => setOpen(e.seq)} className={`cursor-pointer ${e.seq === broken ? "bg-red-tint" : "hover:bg-canvas"}`}>
                  <td><button type="button" className="link" aria-label={`Open entry ${e.seq}`}>{e.seq}</button></td>
                  <td className="whitespace-nowrap">{hydrated ? new Date(e.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Loading"}</td>
                  <td className="whitespace-nowrap">{e.actor}<span className="block text-ink-soft">{e.role}</span></td>
                  <td className="whitespace-nowrap">{e.action}</td>
                  <td className="whitespace-nowrap">{e.caseId ?? "None"}</td>
                  <td className="min-w-64">{e.summary}{e.seq === broken && <span className="mt-1 block"><Badge icon={CircleAlert} tone="red">Broken entry</Badge></span>}</td>
                  <td className="font-mono">{e.hash.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="hint mt-3">No entries match these filters. <button type="button" className="link" onClick={clear}>Clear filters</button></p>}
        {rows.length > limit && <button type="button" className="btn btn-secondary mt-4" onClick={() => setShown(limit + PAGE_SIZE)}>Show more ({rows.length - limit} left)</button>}
      </div>

      <Drawer open={Boolean(entry)} onClose={() => setOpen(null)} title={entry ? `Entry ${entry.seq}` : "Entry"}>
        {entry && (
          <div className="space-y-4 text-sm">
            <div><h3 className="font-semibold">Previous hash</h3><p className="font-mono break-all">{entry.prevHash}</p></div>
            <div><h3 className="font-semibold">Hash</h3><p className="font-mono break-all">{entry.hash}</p></div>
            <div><h3 className="font-semibold">Full record</h3><pre className="mt-1 overflow-x-auto rounded-md bg-canvas p-3 font-mono whitespace-pre-wrap break-all">{JSON.stringify(entry, null, 2)}</pre></div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
