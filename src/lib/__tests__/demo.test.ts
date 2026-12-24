import { describe, expect, it } from "vitest";
import { addDays, isValidDay } from "../dates";
import { demoData } from "../demo/seed";
import { appendOp, applyOps, CHUNK_SIZE, createDemoClient, decodeOps, encodeOps, type Op } from "../demo/store";
import { CATEGORIES } from "../expenses";
import { CURRENCIES } from "../currency";
import { habitStats } from "../habit-stats";

const today = "2026-12-24";
const base = demoData(today, "en");

/** A client over an in-memory log, standing in for the cookies. */
function demo() {
  let chunks: string[] = [];
  const client = createDemoClient(base, {
    load: () => decodeOps(chunks),
    save: (ops) => {
      chunks = encodeOps(ops);
    },
  });
  return { client, ops: () => decodeOps(chunks), data: () => applyOps(base, decodeOps(chunks)) };
}

describe("demo dataset", () => {
  it("is deterministic and follows the date", () => {
    expect(demoData(today, "en")).toEqual(base);
    const later = demoData("2027-03-05", "en");
    expect(later.tasks.some((t) => t.due_date === "2027-03-05" && !t.done)).toBe(true);
    expect(later.events.some((e) => e.date > "2027-03-05")).toBe(true);
    expect(later.expenses.every((e) => e.spent_on <= "2027-03-05")).toBe(true);
  });

  it("has valid rows in several currencies", () => {
    const currencies = new Set(base.expenses.map((e) => e.currency));
    for (const code of ["CNY", "EUR", "USD"]) expect(currencies).toContain(code);
    for (const e of base.expenses) {
      expect(CURRENCIES).toContain(e.currency);
      expect(CATEGORIES).toContain(e.category);
      expect(e.amount).toBeGreaterThan(0);
      expect(isValidDay(e.spent_on)).toBe(true);
    }
    expect(new Set(base.expenses.map((e) => e.id)).size).toBe(base.expenses.length);
    expect(new Set(base.habit_logs.map((l) => `${l.habit_id}|${l.day}`)).size).toBe(base.habit_logs.length);
  });

  it("shows streaks, including one longer than the old 120-day window", () => {
    const logged = new Set(base.habit_logs.filter((l) => l.habit_id === "demo-habit-1").map((l) => l.day));
    const stats = habitStats(logged, today, 7);
    expect(stats.streak).toBe(23);
    expect(stats.best).toBeGreaterThan(120);
    expect(logged.has(today)).toBe(false); // left for the visitor to stamp
  });

  it("has something due, something coming up, goals and budgets", () => {
    expect(base.tasks.some((t) => !t.done && t.due_date === today)).toBe(true);
    expect(base.tasks.some((t) => !t.done && t.due_date === addDays(today, -1))).toBe(true);
    expect(base.events.filter((e) => e.date >= today).length).toBeGreaterThan(3);
    expect(base.goals.length).toBeGreaterThan(1);
    expect(base.profiles[0].budgets?.limits.food).toBeGreaterThan(0);
  });

  it("is translated", () => {
    expect(demoData(today, "es").tasks[0].title).not.toBe(base.tasks[0].title);
  });
});

describe("demo query builder", () => {
  it("filters, orders, ranges and limits like the real client", async () => {
    const { client } = demo();
    const { data } = await client.from("expenses").select("*").gte("spent_on", addDays(today, -7)).order("spent_on", { ascending: false }).limit(3);
    const rows = data as { spent_on: string }[];
    expect(rows).toHaveLength(3);
    expect(rows[0].spent_on >= rows[2].spent_on).toBe(true);

    const page = await client.from("expenses").select("*").order("id").range(5, 9);
    expect(page.data).toHaveLength(5);

    const one = await client.from("profiles").select("*").eq("id", "demo-user").maybeSingle();
    expect(one.data).toMatchObject({ base_currency: "EUR" });
  });

  it("puts tasks without a date last, as Postgres does", async () => {
    const { client } = demo();
    const { data } = await client.from("tasks").select("*").eq("done", false).order("due_date", { ascending: true, nullsFirst: false });
    expect((data as { due_date: string | null }[]).at(-1)!.due_date).toBeNull();
  });

  it("inserts, updates, deletes and restores", async () => {
    const { client, data } = demo();
    await client.from("tasks").insert({ title: "New", due_date: today, priority: 1 });
    const added = data().tasks.find((t) => t.title === "New")!;
    expect(added).toMatchObject({ done: false, completed_at: null, user_id: "demo-user" });

    await client.from("tasks").update({ done: true }).eq("id", added.id);
    expect(data().tasks.find((t) => t.id === added.id)?.done).toBe(true);

    const removed = await client.from("tasks").delete().eq("id", "demo-task-1").select();
    expect(removed.data).toHaveLength(1);
    expect(data().tasks.some((t) => t.id === "demo-task-1")).toBe(false);

    await client.from("tasks").insert((removed.data as Record<string, unknown>[])[0]);
    expect(data().tasks.filter((t) => t.id === "demo-task-1")).toHaveLength(1);
  });

  it("stamps and clears habit days, keeping the log empty when nothing changed", async () => {
    const { client, ops, data } = demo();
    const stamp = () => client.from("habit_logs").upsert({ habit_id: "demo-habit-1", day: today }, { onConflict: "habit_id,day" });
    const clear = () => client.from("habit_logs").delete().eq("habit_id", "demo-habit-1").eq("day", today);

    await stamp();
    await stamp();
    expect(data().habit_logs.filter((l) => l.habit_id === "demo-habit-1" && l.day === today)).toHaveLength(1);
    expect(ops()).toHaveLength(1);

    await clear();
    expect(ops()).toEqual([]);
  });

  it("deletes a habit's check-ins with it", async () => {
    const { client, data } = demo();
    await client.from("habits").delete().eq("id", "demo-habit-1");
    expect(data().habit_logs.some((l) => l.habit_id === "demo-habit-1")).toBe(false);
    expect(data().habits.some((h) => h.id === "demo-habit-1")).toBe(false);
  });

  it("forgets a row that was created and deleted", () => {
    let ops: Op[] = appendOp([], { o: "i", t: "goals", r: { id: "d-1", title: "x" } }, base);
    ops = appendOp(ops, { o: "u", t: "goals", id: "d-1", v: { title: "y" } }, base);
    expect(ops).toHaveLength(1);
    expect(appendOp(ops, { o: "d", t: "goals", id: "d-1" }, base)).toEqual([]);
  });

  it("never touches the sample data itself", async () => {
    const before = JSON.stringify(base);
    const { client } = demo();
    await client.from("expenses").delete().eq("category", "food");
    expect(JSON.stringify(base)).toBe(before);
  });
});

describe("demo cookie", () => {
  it("round-trips any text and drops the oldest changes when full", () => {
    const ops: Op[] = Array.from({ length: 200 }, (_, i) => ({ o: "i", t: "tasks", r: { id: `d-${i}`, title: "火锅 con amigos; a=b" } }));
    const chunks = encodeOps(ops);
    expect(chunks).toHaveLength(2);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(CHUNK_SIZE);
      expect(chunk).toMatch(/^[\w-]*$/);
    }
    const kept = decodeOps(chunks);
    expect(kept.length).toBeGreaterThan(20);
    expect(kept.at(-1)).toEqual(ops.at(-1));
  });

  it("treats a damaged or forged cookie as no changes", () => {
    expect(decodeOps(["not base64 json"])).toEqual([]);
    const forged = Buffer.from(JSON.stringify([{ o: "i", t: "__proto__", r: { id: "x" } }, { o: "z" }, null])).toString("base64url");
    expect(decodeOps([forged])).toEqual([]);
  });
});
