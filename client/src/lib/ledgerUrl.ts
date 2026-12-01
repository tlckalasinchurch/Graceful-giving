import {
  DEFAULT_LEDGER_PAGE_SIZE,
  MAX_LEDGER_SEARCH_LENGTH,
  ledgerCursorSchema,
  normalisePageSize,
  transactionCursorSchema,
} from "@shared/ledgerPaging";

/**
 * Pure helpers that turn a list page's state (search, filters, page size,
 * cursor) into a URL query string and back.
 *
 * The URL holds only: `q` (what the person typed), the filter values named in
 * the page spec, `size`, and `cursor`. A cursor carries a date, a row number
 * and a context tag. It holds no name, no amount and no member data.
 *
 * Every value that comes from the URL is checked. A value that fails the
 * check falls back to its default. Nothing from the URL reaches a query
 * unchecked.
 */

export type FilterSpec = {
  default: string;
  /** Return true for a value this filter accepts. */
  accepts: (value: string) => boolean;
};

export type LedgerUrlSpec = {
  filters: Record<string, FilterSpec>;
  /** The page has a page size and a cursor. */
  paged: boolean;
  /** The cursor also carries `type` (merged transactions ledger). */
  cursorHasType?: boolean;
  /**
   * Default true. When false the search text is never written to the URL and
   * never read from it (a person's name may be in the search). The page keeps
   * it in local state and passes it in as `local`. A `q` in an old URL is
   * ignored.
   */
  searchInUrl?: boolean;
};

/**
 * Search kept outside the URL. `epoch` is a random tag for the current search.
 * It is not made from the text, so it reveals nothing about it. A cursor is
 * tied to the epoch it was made under, so it cannot be used for another search.
 */
export type LocalSearch = { q: string; epoch: string };

export type LedgerCursorValue = {
  /** A Date from the server. A string is accepted and read as a date. */
  date: Date | string;
  id: number;
  type?: "income" | "expense";
};

export type LedgerUrlState = {
  q: string;
  filters: Record<string, string>;
  size: number;
  cursor: LedgerCursorValue | null;
  /** The cursor in the URL did not pass the checks and was dropped. */
  cursorRejected: boolean;
};

const RESERVED = new Set(["q", "size", "cursor"]);

// ─── Values ──────────────────────────────────────────────────────────────────

/** Remove control characters, trim, and cap the length. */
export function sanitiseSearch(raw: string | null | undefined): string {
  return (raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, MAX_LEDGER_SEARCH_LENGTH);
}

/** Accepts every whole number from 1 to 2,147,483,647, or the word `all`. */
export const acceptsFundId = (value: string) =>
  value === "all" ||
  (/^[1-9]\d{0,9}$/.test(value) && Number(value) <= 2_147_483_647);

export const acceptsOneOf = (allowed: readonly string[]) => (value: string) =>
  allowed.includes(value);

// ─── Cursor ──────────────────────────────────────────────────────────────────

/**
 * A short tag for the filters a cursor was made under. It lets the page
 * refuse a cursor that was made for different filters. It is a consistency
 * check, not a security measure: anyone can build a tag.
 */
export function ledgerContext(
  q: string,
  filters: Record<string, string>,
  size: number,
  /** What else the list belongs to, such as the fund whose statement it is. */
  scope = ""
): string {
  const text = JSON.stringify([
    scope,
    q,
    Object.keys(filters)
      .sort()
      .map(k => [k, filters[k]]),
    size,
  ]);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): string {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}

export function encodeLedgerCursor(
  cursor: LedgerCursorValue,
  context: string
): string {
  return toBase64Url(
    JSON.stringify({
      v: 1,
      d: new Date(cursor.date).toISOString(),
      i: cursor.id,
      ...(cursor.type ? { t: cursor.type } : {}),
      c: context,
    })
  );
}

const MAX_CURSOR_TEXT = 300;

/**
 * Read a cursor from the URL. Returns null for anything that is not a cursor
 * made by this page for these filters.
 */
export function decodeLedgerCursor(
  raw: string | null | undefined,
  context: string,
  hasType: boolean
): LedgerCursorValue | null {
  if (!raw || raw.length > MAX_CURSOR_TEXT) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(raw)) as Record<string, unknown>;
    if (parsed.v !== 1 || parsed.c !== context) return null;
    const candidate = {
      date: parsed.d,
      id: parsed.i,
      ...(hasType ? { type: parsed.t } : {}),
    };
    const result = (
      hasType ? transactionCursorSchema : ledgerCursorSchema
    ).safeParse(candidate);
    if (!result.success) return null;
    return result.data as LedgerCursorValue;
  } catch {
    return null;
  }
}

// ─── URL <-> state ───────────────────────────────────────────────────────────

export function defaultFilters(spec: LedgerUrlSpec): Record<string, string> {
  return Object.fromEntries(
    Object.entries(spec.filters).map(([name, f]) => [name, f.default])
  );
}

export function parseLedgerUrl(
  search: string,
  spec: LedgerUrlSpec,
  scope = "",
  local?: LocalSearch
): LedgerUrlState {
  const params = new URLSearchParams(search);
  const searchInUrl = spec.searchInUrl !== false;
  const q = searchInUrl
    ? sanitiseSearch(params.get("q"))
    : sanitiseSearch(local?.q);
  // What the cursor tag is made from: the text itself, or the random epoch.
  const contextQ = searchInUrl ? q : (local?.epoch ?? "");
  const filters = defaultFilters(spec);
  for (const [name, f] of Object.entries(spec.filters)) {
    const value = params.get(name);
    if (value !== null && f.accepts(value)) filters[name] = value;
  }
  const size = spec.paged
    ? normalisePageSize(params.get("size"))
    : DEFAULT_LEDGER_PAGE_SIZE;
  const rawCursor = spec.paged ? params.get("cursor") : null;
  const cursor = rawCursor
    ? decodeLedgerCursor(
        rawCursor,
        ledgerContext(contextQ, filters, size, scope),
        Boolean(spec.cursorHasType)
      )
    : null;
  return {
    q,
    filters,
    size,
    cursor,
    cursorRejected: Boolean(rawCursor) && cursor === null,
  };
}

/** The query string (without `?`). Default values are left out. */
export function buildLedgerSearch(
  spec: LedgerUrlSpec,
  next: {
    q: string;
    filters: Record<string, string>;
    size: number;
    cursor: LedgerCursorValue | null;
  },
  scope = "",
  /** The epoch of a search that is not in the URL (see `LocalSearch`). */
  localEpoch = ""
): string {
  const params = new URLSearchParams();
  const searchInUrl = spec.searchInUrl !== false;
  const q = sanitiseSearch(next.q);
  if (searchInUrl && q) params.set("q", q);
  for (const [name, f] of Object.entries(spec.filters)) {
    const value = next.filters[name];
    if (value !== undefined && value !== f.default && f.accepts(value)) {
      params.set(name, value);
    }
  }
  if (spec.paged && next.size !== DEFAULT_LEDGER_PAGE_SIZE) {
    params.set("size", String(normalisePageSize(next.size)));
  }
  if (spec.paged && next.cursor) {
    params.set(
      "cursor",
      encodeLedgerCursor(
        next.cursor,
        ledgerContext(
          searchInUrl ? q : localEpoch,
          next.filters,
          next.size,
          scope
        )
      )
    );
  }
  return params.toString();
}

export function assertSpec(spec: LedgerUrlSpec) {
  for (const name of Object.keys(spec.filters)) {
    if (RESERVED.has(name)) throw new Error(`Reserved filter name: ${name}`);
  }
}
