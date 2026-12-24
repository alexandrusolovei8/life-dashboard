/**
 * The demo's "database": the sample data plus a short log of the visitor's
 * changes, behind the part of the Supabase query builder this app uses.
 * Nothing here talks to Supabase, so demo mode can't reach real data.
 */
import type { DemoData } from "./seed";
import { DEMO_USER_ID } from "./constants";

export type Table = keyof DemoData;
type Row = Record<string, unknown>;

export type Op =
  | { o: "i"; t: Table; r: Row }
  | { o: "u"; t: Table; id: string; v: Row }
  | { o: "d"; t: Table; id: string }
  /** A habit check-in, identified by habit and day */
  | { o: "l"; h: string; d: string; on: 0 | 1 };

const DEFAULTS: Partial<Record<Table, Row>> = {
  tasks: { due_date: null, priority: 2, done: false, completed_at: null },
  expenses: { category: "other", source: null, external_id: null },
  habits: { weekly_target: 7, archived: false },
  goals: { target_date: null },
  milestones: { done: false },
  events: { kind: "event", start_time: null, notes: null },
  api_tokens: { name: "Apple Pay", last_used_at: null },
};

/** Which rows go when their parent is deleted (the schema's "on delete cascade"). */
const CASCADES: Partial<Record<Table, { table: Table; column: string }>> = {
  habits: { table: "habit_logs", column: "habit_id" },
  goals: { table: "milestones", column: "goal_id" },
};

export function applyOps(base: DemoData, ops: Op[]): DemoData {
  const data = Object.fromEntries(Object.entries(base).map(([table, rows]) => [table, [...rows]])) as unknown as Record<Table, Row[]>;

  for (const op of ops) {
    if (op.o === "l") {
      data.habit_logs = data.habit_logs.filter((l) => !(l.habit_id === op.h && l.day === op.d));
      if (op.on && data.habits.some((h) => h.id === op.h)) data.habit_logs.push({ habit_id: op.h, day: op.d, user_id: DEMO_USER_ID });
    } else if (op.o === "i") {
      const row = { ...DEFAULTS[op.t], ...op.r, user_id: DEMO_USER_ID };
      data[op.t] = [...data[op.t].filter((r) => r.id !== op.r.id), row];
    } else if (op.o === "u") {
      data[op.t] = data[op.t].map((r) => (r.id === op.id ? { ...r, ...op.v } : r));
    } else {
      data[op.t] = data[op.t].filter((r) => r.id !== op.id);
      const child = CASCADES[op.t];
      if (child) data[child.table] = data[child.table].filter((r) => r[child.column] !== op.id);
    }
  }
  return data as unknown as DemoData;
}

/** Adds a change to the log, folding it into earlier ones so the log stays small. */
export function appendOp(ops: Op[], op: Op, base: DemoData): Op[] {
  if (op.o === "l") {
    const rest = ops.filter((o) => !(o.o === "l" && o.h === op.h && o.d === op.d));
    const inBase = base.habit_logs.some((l) => l.habit_id === op.h && l.day === op.d);
    return inBase === Boolean(op.on) ? rest : [...rest, op];
  }

  if (op.o === "i") {
    const rest = ops.filter((o) => !(o.o === "d" && o.t === op.t && o.id === op.r.id));
    return [...rest, op];
  }

  const isThis = (o: Op) => o.o !== "l" && o.t === op.t && (o.o === "i" ? o.r.id : o.id) === op.id;

  if (op.o === "u") {
    const index = ops.findIndex((o) => isThis(o) && o.o !== "d");
    if (index === -1) return [...ops, op];
    const previous = ops[index] as Extract<Op, { o: "i" | "u" }>;
    const merged: Op = previous.o === "i" ? { ...previous, r: { ...previous.r, ...op.v } } : { ...previous, v: { ...previous.v, ...op.v } };
    return ops.map((o, i) => (i === index ? merged : o));
  }

  const rest = ops.filter((o) => !isThis(o) && !(op.t === "habits" && o.o === "l" && o.h === op.id));
  const inBase = (base[op.t] as unknown as Row[]).some((r) => r.id === op.id);
  return inBase ? [...rest, op] : rest;
}

// ---------------------------------------------------------------------------
// Cookie encoding
// ---------------------------------------------------------------------------

export const CHUNK_SIZE = 3000;

/** The log as cookie-safe chunks; the oldest changes are dropped if it won't fit. */
export function encodeOps(ops: Op[], chunks = 2): string[] {
  let kept = ops;
  let text = "";
  while (kept.length) {
    text = Buffer.from(JSON.stringify(kept), "utf8").toString("base64url");
    if (text.length <= CHUNK_SIZE * chunks) break;
    kept = kept.slice(1);
    text = "";
  }
  return Array.from({ length: chunks }, (_, i) => text.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
}

/** Reads the log back. A damaged or hand-edited cookie just means "no changes". */
export function decodeOps(chunks: string[]): Op[] {
  const text = chunks.join("");
  if (!text) return [];
  try {
    const value: unknown = JSON.parse(Buffer.from(text, "base64url").toString("utf8"));
    if (!Array.isArray(value)) return [];
    return value.filter((op): op is Op => {
      if (!op || typeof op !== "object") return false;
      if (op.o === "l") return typeof op.h === "string" && typeof op.d === "string";
      if (!Object.hasOwn(DEFAULTS, op.t) && op.t !== "profiles") return false;
      if (op.o === "i") return typeof op.r?.id === "string";
      if (op.o === "u") return typeof op.id === "string" && typeof op.v === "object" && op.v !== null;
      return op.o === "d" && typeof op.id === "string";
    });
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Query builder
// ---------------------------------------------------------------------------

export type Storage = { load: () => Op[]; save: (ops: Op[]) => void };

type Result = { data: unknown; error: { message: string } | null };

class Query implements PromiseLike<Result> {
  private mode: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: Row[] = [];
  private filters: ((row: Row) => boolean)[] = [];
  private orders: { column: string; ascending: boolean; nullsFirst: boolean }[] = [];
  private window: [number, number] | null = null;
  private max: number | null = null;
  private one = false;
  private returning = false;

  constructor(
    private base: DemoData,
    private storage: Storage,
    private table: Table,
  ) {}

  /** Columns are ignored: whole rows are returned, a superset of what was asked. */
  select(...[]: [columns?: string]) {
    if (this.mode !== "select") this.returning = true;
    return this;
  }
  insert(rows: Row | Row[]) {
    this.mode = "insert";
    this.payload = [rows].flat();
    return this;
  }
  upsert(rows: Row | Row[], ...[]: [options?: unknown]) {
    this.mode = "upsert";
    this.payload = [rows].flat();
    return this;
  }
  update(values: Row) {
    this.mode = "update";
    this.payload = [values];
    return this;
  }
  delete() {
    this.mode = "delete";
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((r) => r[column] === value);
    return this;
  }
  in(column: string, values: unknown[]) {
    this.filters.push((r) => values.includes(r[column]));
    return this;
  }
  gte(column: string, value: string) {
    this.filters.push((r) => r[column] !== null && (r[column] as string) >= value);
    return this;
  }
  lte(column: string, value: string) {
    this.filters.push((r) => r[column] !== null && (r[column] as string) <= value);
    return this;
  }
  order(column: string, options: { ascending?: boolean; nullsFirst?: boolean } = {}) {
    const ascending = options.ascending ?? true;
    this.orders.push({ column, ascending, nullsFirst: options.nullsFirst ?? !ascending });
    return this;
  }
  limit(count: number) {
    this.max = count;
    return this;
  }
  range(from: number, to: number) {
    this.window = [from, to];
    return this;
  }
  maybeSingle() {
    this.one = true;
    return this;
  }
  single() {
    this.one = true;
    return this;
  }

  then<A = Result, B = never>(
    onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve()
      .then(() => this.run())
      .then(onFulfilled, onRejected);
  }

  private matching(data: DemoData): Row[] {
    return (data[this.table] as unknown as Row[]).filter((row) => this.filters.every((f) => f(row)));
  }

  private run(): Result {
    let ops = this.storage.load();
    const data = applyOps(this.base, ops);

    if (this.mode === "select") {
      let rows = this.matching(data).sort((a, b) => this.compare(a, b));
      if (this.window) rows = rows.slice(this.window[0], this.window[1] + 1);
      if (this.max !== null) rows = rows.slice(0, this.max);
      return { data: this.one ? (rows[0] ?? null) : rows, error: null };
    }

    const affected: Row[] = [];
    const add = (op: Op) => {
      ops = appendOp(ops, op, this.base);
    };

    if (this.mode === "insert" || this.mode === "upsert") {
      for (const values of this.payload) {
        if (this.table === "habit_logs") {
          add({ o: "l", h: String(values.habit_id), d: String(values.day), on: 1 });
          affected.push(values);
        } else {
          // The owner is always the demo visitor, applied on replay
          const row = {
            ...Object.fromEntries(Object.entries(values).filter(([column]) => column !== "user_id")),
            id: typeof values.id === "string" ? values.id : `d-${crypto.randomUUID().slice(0, 8)}`,
            created_at: values.created_at ?? new Date().toISOString(),
          };
          add({ o: "i", t: this.table, r: row });
          affected.push({ ...DEFAULTS[this.table], ...row, user_id: DEMO_USER_ID });
        }
      }
    } else {
      for (const row of this.matching(data)) {
        if (this.table === "habit_logs") {
          if (this.mode === "delete") add({ o: "l", h: String(row.habit_id), d: String(row.day), on: 0 });
        } else if (this.mode === "delete") {
          add({ o: "d", t: this.table, id: String(row.id) });
        } else {
          add({ o: "u", t: this.table, id: String(row.id), v: this.payload[0] });
        }
        affected.push(this.mode === "update" ? { ...row, ...this.payload[0] } : row);
      }
    }

    this.storage.save(ops);
    return { data: this.returning ? (this.one ? (affected[0] ?? null) : affected) : null, error: null };
  }

  private compare(a: Row, b: Row): number {
    for (const { column, ascending, nullsFirst } of this.orders) {
      const x = a[column] as string | number | null;
      const y = b[column] as string | number | null;
      if (x === y) continue;
      if (x === null) return nullsFirst ? -1 : 1;
      if (y === null) return nullsFirst ? 1 : -1;
      return (x < y ? -1 : 1) * (ascending ? 1 : -1);
    }
    return 0;
  }
}

export function createDemoClient(base: DemoData, storage: Storage) {
  return { from: (table: string) => new Query(base, storage, table as Table) };
}
