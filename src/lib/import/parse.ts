/**
 * Turns Alipay (支付宝) and WeChat Pay (微信支付) bill exports into expenses.
 *
 * Both apps export a "for personal reconciliation" statement: a block of
 * summary lines, then a table that starts with a 交易时间 (transaction time)
 * header. We find that header row, read the columns by name, and keep
 * only completed spending (支出), net of any partial refund.
 */
import { isValidDay } from "../dates";
import { categorize } from "./categorize";

export type ImportSource = "alipay" | "wechat";

export type ImportedExpense = {
  source: ImportSource;
  /** The app's own order number, used to skip duplicates on re-import */
  externalId: string;
  /** Calendar day in China time, YYYY-MM-DD */
  spentOn: string;
  description: string;
  amount: number;
  currency: "CNY";
  category: string;
};

export type ParseResult = {
  source: ImportSource;
  expenses: ImportedExpense[];
  /**
   * Payments in this file that were cancelled or refunded in full. If one of
   * them was imported earlier (before the refund), it's removed on import.
   */
  cancelled: string[];
  /** Rows that aren't spending: income, transfers between own accounts, refunds, closed orders */
  skipped: number;
};

export type Cell = string | number | boolean | Date | null | undefined;

const HEADER_MARKER = "交易时间";

/** Find which app a table comes from by its header row. */
function detectSource(header: string[]): ImportSource | null {
  if (header.includes("交易订单号") || header.includes("交易分类")) return "alipay";
  if (header.includes("交易单号") || header.includes("当前状态")) return "wechat";
  return null;
}

/** Cell to trimmed text; WeChat and Alipay pad cells with spaces and tabs. */
function text(cell: Cell): string {
  if (cell === null || cell === undefined) return "";
  if (cell instanceof Date) return cell.toISOString();
  return String(cell).replace(/\t/g, "").trim();
}

/** "¥1,200.50", "￥25.00" or 25 → 1200.5 / 25 */
export function parseAmount(cell: Cell): number {
  if (typeof cell === "number") return cell;
  const cleaned = text(cell).replace(/[¥￥,\s]/g, "");
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : NaN;
}

/**
 * Transaction time → calendar day. Bills use China time, so the date
 * written in the file is already the right day. Excel cells have no
 * timezone and arrive as Dates holding that wall-clock time in UTC,
 * so we read their UTC date rather than converting.
 */
export function parseDay(cell: Cell): string | null {
  if (cell instanceof Date) {
    return Number.isNaN(cell.getTime()) ? null : cell.toISOString().slice(0, 10);
  }
  const match = text(cell).match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
  if (!match) return null;
  const [, y, m, d] = match;
  const day = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  return isValidDay(day) ? day : null;
}

/** WeChat writes partial refunds in the status: "已退款(￥10.00)" */
function refundedAmount(status: string): number {
  const match = status.match(/退款[^0-9]*([0-9][0-9,]*(?:\.[0-9]+)?)/);
  return match ? Number(match[1].replace(/,/g, "")) : 0;
}

function describe(counterparty: string, item: string): string {
  const clean = (s: string) => (s === "/" ? "" : s);
  const who = clean(counterparty);
  const what = clean(item);
  const parts = what && what !== who ? [who, what].filter(Boolean) : [who || what];
  return parts.join(" · ").slice(0, 160) || "—";
}

/**
 * Parse the rows of a bill (from a CSV or an Excel sheet).
 * Returns null when the rows don't look like an Alipay or WeChat bill.
 */
export function parseBill(rows: Cell[][]): ParseResult | null {
  const headerIndex = rows.findIndex((row) => row.some((cell) => text(cell) === HEADER_MARKER));
  if (headerIndex === -1) return null;

  const header = rows[headerIndex].map(text);
  const source = detectSource(header);
  if (!source) return null;

  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const idx = {
    time: col("交易时间"),
    category: col("交易分类"),
    counterparty: col("交易对方"),
    item: col("商品说明", "商品"),
    direction: col("收/支"),
    amount: col("金额", "金额(元)", "金额（元）"),
    status: col("交易状态", "当前状态"),
    type: col("交易类型"),
    orderId: col("交易订单号", "交易单号"),
  };
  if (idx.time === -1 || idx.amount === -1 || idx.direction === -1) return null;

  const expenses: ImportedExpense[] = [];
  let skipped = 0;
  // Alipay records a refund as its own row whose order number starts with
  // the original payment's (e.g. "<order>_<refund id>"); collected here and
  // subtracted from the matching payment below.
  const refunds: { orderId: string; amount: number }[] = [];
  const cancelled: string[] = [];

  for (const row of rows.slice(headerIndex + 1)) {
    const get = (i: number) => (i === -1 ? "" : text(row[i]));
    const day = parseDay(row[idx.time]);
    // Footer lines and blank rows have no date
    if (!day) continue;

    const direction = get(idx.direction);
    const status = get(idx.status);
    let amount = parseAmount(row[idx.amount]);

    if (status.includes("退款成功") && direction !== "支出") {
      const refundId = get(idx.orderId);
      const refundAmount = parseAmount(row[idx.amount]);
      if (refundId && refundAmount > 0) refunds.push({ orderId: refundId, amount: refundAmount });
      skipped++;
      continue;
    }

    const closed = /关闭|失败|全额退款|已退款$|退款成功/.test(status);
    if (direction === "支出" && closed && get(idx.orderId)) cancelled.push(get(idx.orderId));
    if (direction !== "支出" || closed || !(amount > 0)) {
      skipped++;
      continue;
    }

    amount = Math.round((amount - refundedAmount(status)) * 100) / 100;
    if (amount <= 0) {
      if (get(idx.orderId)) cancelled.push(get(idx.orderId));
      skipped++;
      continue;
    }

    const counterparty = get(idx.counterparty);
    const item = get(idx.item);
    const orderId = get(idx.orderId) || `${day}-${counterparty}-${amount}`;

    expenses.push({
      source,
      externalId: orderId,
      spentOn: day,
      description: describe(counterparty, item),
      amount,
      currency: "CNY",
      category: categorize({ appCategory: get(idx.category), counterparty, item, type: get(idx.type) }),
    });
  }

  // Net partial refunds; a payment refunded in full is dropped
  const netted = expenses.filter((expense) => {
    const refunded = refunds
      .filter((r) => r.orderId !== expense.externalId && r.orderId.startsWith(expense.externalId))
      .reduce((sum, r) => sum + r.amount, 0);
    if (!refunded) return true;
    expense.amount = Math.round((expense.amount - refunded) * 100) / 100;
    if (expense.amount > 0) return true;
    cancelled.push(expense.externalId);
    skipped++;
    return false;
  });

  return { source, expenses: netted, cancelled, skipped };
}

/** Minimal CSV reader: handles quoted fields, escaped quotes and CRLF. */
export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/**
 * Decode a CSV file's bytes. Alipay exports GBK; WeChat and re-saved
 * files are usually UTF-8 (sometimes with a BOM). Try UTF-8 first and
 * fall back to GB18030 (a superset of GBK) if the Chinese header isn't there.
 */
export function decodeCsv(bytes: ArrayBuffer): string {
  const utf8 = new TextDecoder("utf-8").decode(bytes).replace(/^﻿/, "");
  if (utf8.includes(HEADER_MARKER)) return utf8;
  try {
    return new TextDecoder("gb18030").decode(bytes);
  } catch {
    return utf8;
  }
}
