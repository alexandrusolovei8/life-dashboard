import { describe, expect, it } from "vitest";
import { detectCurrency, parseLocalizedNumber, parseWalletAmount } from "../payments";
import { categorize } from "../import/categorize";

describe("parseLocalizedNumber", () => {
  it.each([
    ["3,50 €", 3.5],
    ["€3.50", 3.5],
    ["1.234,56 €", 1234.56],
    ["$1,234.56", 1234.56],
    ["¥1,234", 1234],
    ["25", 25],
    ["1 234,50 €", 1234.5],
    ["₫45.000", 45000],
    ["1.234.567 ₫", 1234567],
  ])("%s → %s", (input, expected) => {
    expect(parseLocalizedNumber(input)).toBe(expected);
  });
});

describe("detectCurrency", () => {
  it.each([
    ["3,50 €", "EUR"],
    ["CN¥25.00", "CNY"],
    ["¥25.00", "CNY"],
    ["HK$80", "HKD"],
    ["US$4.20", "USD"],
    ["120 THB", "THB"],
    ["฿120", "THB"],
    ["45.000 ₫", "VND"],
    ["25", null],
  ])("%s → %s", (input, expected) => {
    expect(detectCurrency(input)).toBe(expected);
  });
});

describe("parseWalletAmount", () => {
  it("falls back to the main currency when none is written", () => {
    expect(parseWalletAmount("12.40", "EUR")).toEqual({ amount: 12.4, currency: "EUR" });
    expect(parseWalletAmount(7, "EUR")).toEqual({ amount: 7, currency: "EUR" });
  });

  it("treats refunds shown as negatives as their absolute value", () => {
    expect(parseWalletAmount("-3,50 €", "USD")).toEqual({ amount: 3.5, currency: "EUR" });
  });

  it("rejects empty or zero amounts", () => {
    expect(parseWalletAmount("", "EUR")).toBeNull();
    expect(parseWalletAmount("0,00 €", "EUR")).toBeNull();
    expect(parseWalletAmount(undefined, "EUR")).toBeNull();
  });
});

describe("categorize Latin-script merchants", () => {
  it.each([
    ["Starbucks", "food"],
    ["MERCADONA", "food"],
    ["Uber", "transport"],
    ["Renfe Viajeros", "transport"],
    ["Booking.com", "travel"],
    ["Farmacia Central", "health"],
    ["Netflix", "leisure"],
    ["Zara", "shopping"],
    ["Barcelona Store", "other"],
  ])("%s → %s", (merchant, expected) => {
    expect(categorize({ counterparty: merchant })).toBe(expected);
  });
});
