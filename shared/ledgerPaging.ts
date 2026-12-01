import { z } from "zod";

/**
 * Paging rules shared by the browser and the server, so the two cannot drift.
 * The server enforces them; the browser uses the same values to build a URL
 * and to refuse a cursor it should not send.
 */

export const LEDGER_PAGE_SIZES = [20, 50, 100] as const;
export const DEFAULT_LEDGER_PAGE_SIZE = 20;
/** Largest page the server returns for a paged ledger query. */
export const MAX_LEDGER_PAGE_SIZE = 100;
/** Longest search text the server accepts. */
export const MAX_LEDGER_SEARCH_LENGTH = 100;

/** The nearest allowed page size, or the default for anything else. */
export function normalisePageSize(value: unknown): number {
  const n = typeof value === "string" ? Number(value) : value;
  return LEDGER_PAGE_SIZES.includes(n as (typeof LEDGER_PAGE_SIZES)[number])
    ? (n as number)
    : DEFAULT_LEDGER_PAGE_SIZE;
}

const MIN_CURSOR_TIME = Date.UTC(2000, 0, 1);
const MAX_CURSOR_AHEAD_MS = 366 * 24 * 60 * 60 * 1000;
const MAX_ROW_ID = 2_147_483_647; // Postgres `integer` / `serial` limit

/** A cursor date must be a real date in a plausible range. */
const cursorDate = z.coerce.date().refine(
  d => {
    const t = d.getTime();
    return (
      Number.isFinite(t) &&
      t >= MIN_CURSOR_TIME &&
      t <= Date.now() + MAX_CURSOR_AHEAD_MS
    );
  },
  { message: "Cursor date out of range" }
);
const cursorId = z.number().int().positive().max(MAX_ROW_ID);

/** Cursor for the offerings and expenses ledgers: (date, id). */
export const ledgerCursorSchema = z.object({
  date: cursorDate,
  id: cursorId,
});

/** Cursor for the merged transactions ledger: (date, id, type). */
export const transactionCursorSchema = ledgerCursorSchema.extend({
  type: z.enum(["income", "expense"]),
});

export const ledgerLimitSchema = z
  .number()
  .int()
  .min(1)
  .max(MAX_LEDGER_PAGE_SIZE)
  .default(DEFAULT_LEDGER_PAGE_SIZE);

export const ledgerSearchSchema = z
  .string()
  .trim()
  .max(MAX_LEDGER_SEARCH_LENGTH)
  .optional();
