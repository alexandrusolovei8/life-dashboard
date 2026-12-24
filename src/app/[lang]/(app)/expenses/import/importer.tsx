"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { FileUp } from "lucide-react";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { formatMoney } from "@/lib/currency";
import { CATEGORIES } from "@/lib/expenses";
import { decodeCsv, parseBill, parseCsv, type Cell, type ImportedExpense } from "@/lib/import/parse";
import { importExpenses, type CancelledRef, type ImportOutcome } from "./actions";

type Row = ImportedExpense & { key: string; include: boolean };
type FileNote = { text: string; tone: "ok" | "error" };

async function readRows(file: File): Promise<Cell[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    // Loaded only when needed: the Excel reader is the heaviest part of this page
    const { readSheet } = await import("read-excel-file/browser");
    return readSheet(file);
  }
  return parseCsv(decodeCsv(await file.arrayBuffer()));
}

export function Importer({
  locale,
  intl,
  t,
  categories,
}: {
  locale: string;
  intl: string;
  t: Dictionary["importer"];
  categories: Record<string, string>;
}) {
  const inputId = useId();
  const [rows, setRows] = useState<Row[]>([]);
  const [notes, setNotes] = useState<FileNote[]>([]);
  const [cancelled, setCancelled] = useState<CancelledRef[]>([]);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const [saving, startSaving] = useTransition();

  const selected = rows.filter((r) => r.include);
  const total = selected.reduce((sum, r) => sum + r.amount, 0);

  async function handleFiles(files: FileList | File[]) {
    setReading(true);
    setOutcome(null);
    const found: Row[] = [];
    const foundCancelled: CancelledRef[] = [];
    const newNotes: FileNote[] = [];

    for (const file of Array.from(files)) {
      try {
        const result = parseBill(await readRows(file));
        if (!result) {
          newNotes.push({ text: fill(t.notABill, { file: file.name }), tone: "error" });
          continue;
        }
        newNotes.push({
          text: `${fill(t.found, { file: file.name, n: result.expenses.length })} · ${fill(t.ignored, { n: result.skipped })}`,
          tone: "ok",
        });
        for (const id of result.cancelled) foundCancelled.push({ source: result.source, externalId: id });
        for (const e of result.expenses) {
          found.push({ ...e, key: `${e.source}:${e.externalId}`, include: true });
        }
      } catch {
        newNotes.push({ text: fill(t.unreadable, { file: file.name }), tone: "error" });
      }
    }

    // Merge with what's already loaded, without repeating the same payment
    setRows((current) => {
      const byKey = new Map(current.map((r) => [r.key, r]));
      for (const r of found) if (!byKey.has(r.key)) byKey.set(r.key, r);
      return [...byKey.values()].sort((a, b) => b.spentOn.localeCompare(a.spentOn));
    });
    setCancelled((current) => [...current, ...foundCancelled]);
    setNotes(newNotes);
    setReading(false);
  }

  function update(key: string, patch: Partial<Row>) {
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function save() {
    startSaving(async () => {
      const result = await importExpenses(
        selected.map(({ source, externalId, spentOn, description, amount, category }) => ({
          source,
          externalId,
          spentOn,
          description,
          amount,
          category,
        })),
        cancelled,
      );
      setOutcome(result);
      if (result.ok) {
        setRows([]);
        setNotes([]);
        setCancelled([]);
      }
    });
  }

  if (outcome?.ok) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-2xl border border-hairline bg-sheet p-6" aria-live="polite">
        <p className="text-xl font-semibold">{fill(t.done, { n: outcome.inserted })}</p>
        {outcome.updated > 0 && <p className="text-ink-soft">{fill(t.updated, { n: outcome.updated })}</p>}
        {outcome.removed > 0 && <p className="text-ink-soft">{fill(t.removed, { n: outcome.removed })}</p>}
        {outcome.unchanged > 0 && <p className="text-ink-soft">{fill(t.duplicates, { n: outcome.unchanged })}</p>}
        <div className="flex flex-wrap gap-3">
          <Link href={`/${locale}/expenses`} className="btn">
            {t.seeExpenses}
          </Link>
          <button type="button" className="btn-quiet" onClick={() => setOutcome(null)}>
            {t.another}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging ? "border-jade bg-jade-soft" : "border-rule bg-sheet hover:border-jade"
        }`}
      >
        <FileUp aria-hidden size={28} className="text-jade" />
        <span className="btn">{reading ? t.reading : t.choose}</span>
        <span className="text-sm text-ink-soft">{t.drop}</span>
        <input
          id={inputId}
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          multiple
          className="sr-only"
          onChange={(e) => {
            if (e.target.files?.length) void handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </label>

      {notes.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm" aria-live="polite">
          {notes.map((n, i) => (
            <li key={i} className={n.tone === "error" ? "rounded-lg bg-cinnabar-soft px-3 py-2" : "text-ink-soft"}>
              {n.text}
            </li>
          ))}
        </ul>
      )}

      {rows.length > 0 && (
        <section className="rounded-2xl border border-hairline bg-sheet p-4 md:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="size-4 accent-[var(--jade)]"
                checked={selected.length === rows.length}
                onChange={(e) => setRows((current) => current.map((r) => ({ ...r, include: e.target.checked })))}
              />
              {t.selectAll}
            </label>
            <p className="num text-sm text-ink-soft">{formatMoney(total, "CNY", intl)}</p>
          </div>

          <ul className="max-h-[28rem] overflow-y-auto">
            {rows.map((r) => (
              <li key={r.key} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 border-b border-hairline py-2.5 last:border-b-0">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--jade)]"
                  checked={r.include}
                  aria-label={`${t.include}: ${r.description}`}
                  onChange={(e) => update(r.key, { include: e.target.checked })}
                />
                <div className={`min-w-0 ${r.include ? "" : "opacity-50"}`}>
                  <p className="truncate">{r.description}</p>
                  <p className="text-xs text-ink-soft">
                    {r.spentOn} · {r.source === "alipay" ? "Alipay" : "WeChat Pay"}
                  </p>
                </div>
                <p className={`num text-right font-semibold ${r.include ? "" : "opacity-50"}`}>{formatMoney(r.amount, "CNY", intl)}</p>
                <span />
                <select
                  value={r.category}
                  onChange={(e) => update(r.key, { category: e.target.value })}
                  aria-label={r.description}
                  disabled={!r.include}
                  className="field col-span-2 min-h-8 w-auto justify-self-start py-1 text-sm sm:col-span-1"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {categories[c]}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button type="button" className="btn" disabled={saving || (selected.length === 0 && cancelled.length === 0)} aria-busy={saving} onClick={save}>
              {saving ? t.importing : fill(t.importButton, { n: selected.length })}
            </button>
            <p className="text-xs text-ink-soft">{t.rateNote}</p>
          </div>
          {outcome && !outcome.ok && (
            <p className="mt-3 rounded-lg bg-cinnabar-soft px-3 py-2 text-sm" role="alert">
              {outcome.demo ? t.demoUnavailable : t.failed}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
