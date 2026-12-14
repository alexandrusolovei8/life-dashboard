import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readSheet } from "read-excel-file/node";
import { decodeCsv, parseAmount, parseBill, parseCsv, parseDay } from "../parse";
import { categorize } from "../categorize";

const fixture = (name: string) => join(__dirname, "fixtures", name);

describe("Alipay CSV", () => {
  const bytes = readFileSync(fixture("alipay.csv"));
  const text = decodeCsv(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const result = parseBill(parseCsv(text))!;

  it("decodes GBK and recognises the source", () => {
    expect(text).toContain("交易时间");
    expect(result.source).toBe("alipay");
  });

  it("keeps only completed spending", () => {
    // 3 expenses kept; the closed order, the income and the internal transfer are skipped
    expect(result.expenses.map((e) => e.description)).toEqual([
      "重庆老火锅 · 堂食消费",
      "滴滴出行 · 快车行程",
      "瑞幸咖啡 · 生椰拿铁",
      "优衣库 · 外套",
    ]);
    // closed order, income, internal transfer, the refund row itself and a 0.00 coupon ride
    expect(result.skipped).toBe(5);
  });

  it("lists cancelled orders so earlier imports can be removed", () => {
    expect(result.cancelled).toEqual(["2026121122001400003"]);
  });

  it("subtracts partial refunds that Alipay lists as separate rows", () => {
    expect(result.expenses.find((e) => e.description === "优衣库 · 外套")?.amount).toBe(150);
  });

  it("reads amounts, days, order numbers and categories", () => {
    const [hotpot, didi, coffee] = result.expenses;
    expect(hotpot).toMatchObject({ amount: 168.5, spentOn: "2026-12-13", externalId: "2026121322001400001", category: "food", currency: "CNY" });
    expect(didi).toMatchObject({ amount: 1036, category: "transport" });
    // Alipay said 其他 ("other"), but the merchant name says coffee
    expect(coffee.category).toBe("food");
  });
});

describe("WeChat Pay Excel", async () => {
  const rows = await readSheet(readFileSync(fixture("wechat.xlsx")));
  const result = parseBill(rows)!;

  it("recognises the source", () => {
    expect(result.source).toBe("wechat");
  });

  it("keeps spending, nets partial refunds, skips full refunds and top-ups", () => {
    expect(result.expenses.map((e) => [e.description, e.amount])).toEqual([
      ["蜜雪冰城 · 柠檬水", 4],
      ["携程旅行网 · 酒店预订", 400],
      ["中国铁路网络有限公司 · 火车票", 120],
    ]);
    expect(result.skipped).toBe(2);
  });

  it("lists fully refunded payments as cancelled", () => {
    expect(result.cancelled).toEqual(["4200002100202612110003"]);
  });

  it("handles Excel date cells and text dates", () => {
    expect(result.expenses.map((e) => e.spentOn)).toEqual(["2026-12-13", "2026-12-12", "2026-12-09"]);
  });

  it("guesses categories from merchant names", () => {
    expect(result.expenses.map((e) => e.category)).toEqual(["food", "travel", "transport"]);
  });
});

describe("helpers", () => {
  it("parses amounts with currency signs and thousands separators", () => {
    expect(parseAmount("¥1,200.50")).toBe(1200.5);
    expect(parseAmount("￥25.00")).toBe(25);
    expect(parseAmount(7)).toBe(7);
  });

  it("parses several date styles", () => {
    expect(parseDay("2026/1/5 08:00")).toBe("2026-01-05");
    expect(parseDay("2026-12-14 23:59:59")).toBe("2026-12-14");
    expect(parseDay("共5笔记录")).toBeNull();
    // An Excel cell for 23:30 China time must stay on the same day
    expect(parseDay(new Date(Date.UTC(2026, 11, 13, 23, 30)))).toBe("2026-12-13");
  });

  it("reads quoted CSV fields", () => {
    expect(parseCsv('a,"b,c","d ""e"""\r\n1,2,3')).toEqual([
      ["a", "b,c", 'd "e"'],
      ["1", "2", "3"],
    ]);
  });

  it("rejects files that aren't bills", () => {
    expect(parseBill([["name", "amount"], ["x", "1"]])).toBeNull();
  });

  it("prefers Alipay's own category when it's specific", () => {
    expect(categorize({ appCategory: "医疗健康", counterparty: "瑞幸咖啡" })).toBe("health");
  });
});
