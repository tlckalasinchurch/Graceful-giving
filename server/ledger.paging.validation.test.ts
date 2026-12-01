import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import {
  DEFAULT_LEDGER_PAGE_SIZE,
  MAX_LEDGER_PAGE_SIZE,
  MAX_LEDGER_SEARCH_LENGTH,
  ledgerCursorSchema,
  normalisePageSize,
  transactionCursorSchema,
} from "@shared/ledgerPaging";

/**
 * The server checks every paged-ledger input itself. The browser checks the
 * same values, but a caller can skip the browser, so these rules must hold
 * here. Validation runs before any database access.
 */
type User = NonNullable<TrpcContext["user"]>;
const admin: User = {
  id: 1,
  openId: "admin",
  email: "a@example.com",
  name: "Admin",
  loginMethod: "manus",
  role: "admin",
  churchRole: "SUPER_ADMIN",
  churchRoles: "SUPER_ADMIN",
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};
const caller = appRouter.createCaller({
  user: admin,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: { clearCookie: () => undefined } as TrpcContext["res"],
});

const good = { date: new Date("2026-03-01T00:00:00Z"), id: 5 };
const goodTx = { ...good, type: "income" as const };

const ledgers = [
  ["offerings", (i: object) => caller.offerings.paged(i), good],
  ["expenses", (i: object) => caller.expenses.paged(i), good],
  ["transactions", (i: object) => caller.transactions.paged(i), goodTx],
] as const;

describe("shared paging rules", () => {
  it("defaults to 20 rows and caps a page at 100", () => {
    expect(DEFAULT_LEDGER_PAGE_SIZE).toBe(20);
    expect(MAX_LEDGER_PAGE_SIZE).toBe(100);
  });

  it.each([
    [20, 20],
    ["50", 50],
    [100, 100],
    [25, 20],
    [0, 20],
    [1000, 20],
    ["x", 20],
    [undefined, 20],
    [null, 20],
  ])("normalisePageSize(%s) is %s", (input, expected) => {
    expect(normalisePageSize(input)).toBe(expected);
  });

  it.each([
    ["id zero", { ...good, id: 0 }],
    ["id negative", { ...good, id: -1 }],
    ["id fraction", { ...good, id: 1.5 }],
    ["id too large", { ...good, id: 2 ** 31 }],
    ["date invalid", { ...good, date: "nonsense" }],
    ["extra type is ignored but id is checked", { ...good, id: "7" }],
  ])("rejects a cursor with %s", (_n, cursor) => {
    expect(ledgerCursorSchema.safeParse(cursor).success).toBe(false);
  });

  // Regression (PR #167 review, M1): rows may carry any real date, so a cursor
  // made from one must be accepted or the rows after it cannot be reached.
  it.each([
    ["1983", new Date("1983-03-01")],
    ["a Buddhist-era year", new Date("2569-03-01")],
  ])("accepts a cursor dated %s", (_n, date) => {
    expect(ledgerCursorSchema.safeParse({ ...good, date }).success).toBe(true);
  });

  it("requires a known type on the transactions cursor", () => {
    expect(transactionCursorSchema.safeParse(goodTx).success).toBe(true);
    expect(transactionCursorSchema.safeParse(good).success).toBe(false);
    expect(
      transactionCursorSchema.safeParse({ ...good, type: "gift" }).success
    ).toBe(false);
  });
});

describe.each(ledgers)("%s.paged input checks", (_name, call, cursor) => {
  it("accepts a normal request", async () => {
    await expect(call({ limit: 20, cursor })).resolves.toBeDefined();
    await expect(call({})).resolves.toBeDefined();
  });

  it.each([[0], [101], [200], [1000], [-1], [2.5]])(
    "rejects limit %s",
    async limit => {
      await expect(call({ limit })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    }
  );

  it.each([
    ["id zero", { ...cursor, id: 0 }],
    ["id too large", { ...cursor, id: 2 ** 31 }],
    ["date invalid", { ...cursor, date: "nonsense" }],
  ])("rejects a cursor with %s", async (_n, bad) => {
    await expect(call({ cursor: bad })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("accepts a cursor whose row has a Buddhist-era date", async () => {
    await expect(
      call({ cursor: { ...cursor, date: new Date("2569-03-01") } })
    ).resolves.toBeDefined();
  });

  it("rejects search text longer than the limit", async () => {
    await expect(
      call({ search: "x".repeat(MAX_LEDGER_SEARCH_LENGTH + 1) })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      call({ search: "x".repeat(MAX_LEDGER_SEARCH_LENGTH) })
    ).resolves.toBeDefined();
  });
});
