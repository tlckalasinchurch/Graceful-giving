import { describe, expect, it } from "vitest";
import {
  acceptsFundId,
  acceptsOneOf,
  buildLedgerSearch,
  decodeLedgerCursor,
  encodeLedgerCursor,
  ledgerContext,
  parseLedgerUrl,
  sanitiseSearch,
  type LedgerUrlSpec,
} from "./ledgerUrl";

const spec: LedgerUrlSpec = {
  paged: true,
  cursorHasType: true,
  filters: {
    type: {
      default: "all",
      accepts: acceptsOneOf(["all", "income", "expense"]),
    },
    fund: { default: "all", accepts: acceptsFundId },
    period: {
      default: "all",
      accepts: acceptsOneOf(["this_month", "last_month", "this_year", "all"]),
    },
  },
};
const plain: LedgerUrlSpec = { ...spec, cursorHasType: false };

const cursor = {
  date: new Date("2026-03-05T10:00:00.000Z"),
  id: 42,
  type: "income" as const,
};

describe("parseLedgerUrl", () => {
  it("gives the defaults for an empty URL", () => {
    expect(parseLedgerUrl("", spec)).toEqual({
      q: "",
      filters: { type: "all", fund: "all", period: "all" },
      size: 20,
      cursor: null,
      cursorRejected: false,
    });
  });

  it("reads valid values", () => {
    const s = parseLedgerUrl(
      "q=ทศวรรษ&type=expense&fund=7&period=this_year&size=50",
      spec
    );
    expect(s.q).toBe("ทศวรรษ");
    expect(s.filters).toEqual({
      type: "expense",
      fund: "7",
      period: "this_year",
    });
    expect(s.size).toBe(50);
  });

  it.each([
    ["type=hack"],
    ["fund=-1"],
    ["fund=1e9"],
    ["fund=99999999999"],
    ["fund=1;drop"],
    ["period=forever"],
  ])("falls back to the default for a bad filter (%s)", query => {
    const s = parseLedgerUrl(query, spec);
    expect(s.filters).toEqual({ type: "all", fund: "all", period: "all" });
  });

  it.each([["size=0"], ["size=1000"], ["size=abc"], ["size=-20"], ["size=25"]])(
    "falls back to 20 for a bad page size (%s)",
    query => {
      expect(parseLedgerUrl(query, spec).size).toBe(20);
    }
  );

  it("cleans and caps the search text", () => {
    expect(sanitiseSearch("  a\u0000b\nc  ")).toBe("a b c");
    expect(sanitiseSearch("x".repeat(500))).toHaveLength(100);
    expect(sanitiseSearch(null)).toBe("");
  });

  it("ignores page size and cursor on a page that is not paged", () => {
    const s = parseLedgerUrl("size=50&cursor=abc", {
      filters: {},
      paged: false,
    });
    expect(s.size).toBe(20);
    expect(s.cursor).toBeNull();
    expect(s.cursorRejected).toBe(false);
  });
});

describe("cursor", () => {
  const ctx = ledgerContext(
    "",
    { type: "all", fund: "all", period: "all" },
    20
  );

  it("round-trips", () => {
    const text = encodeLedgerCursor(cursor, ctx);
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeLedgerCursor(text, ctx, true)).toEqual(cursor);
  });

  it("holds no name, amount or member data", () => {
    const text = encodeLedgerCursor(cursor, ctx);
    const json = Buffer.from(text, "base64url").toString("utf8");
    expect(Object.keys(JSON.parse(json)).sort()).toEqual([
      "c",
      "d",
      "i",
      "t",
      "v",
    ]);
  });

  it("is refused when the filters changed (a cursor does not cross filter context)", () => {
    const text = encodeLedgerCursor(cursor, ctx);
    for (const other of [
      ledgerContext("สมชาย", { type: "all", fund: "all", period: "all" }, 20),
      ledgerContext("", { type: "income", fund: "all", period: "all" }, 20),
      ledgerContext("", { type: "all", fund: "3", period: "all" }, 20),
      ledgerContext("", { type: "all", fund: "all", period: "this_year" }, 20),
      ledgerContext("", { type: "all", fund: "all", period: "all" }, 50),
    ]) {
      expect(decodeLedgerCursor(text, other, true)).toBeNull();
    }
  });

  it.each([
    ["not base64", "%%%"],
    ["not json", Buffer.from("hello").toString("base64url")],
    ["too long", "A".repeat(400)],
    ["empty", ""],
  ])("rejects %s", (_name, text) => {
    expect(decodeLedgerCursor(text, ctx, true)).toBeNull();
  });

  const forge = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");

  it.each([
    [
      "wrong version",
      { v: 2, d: "2026-01-01T00:00:00Z", i: 1, t: "income", c: ctx },
    ],
    [
      "id is zero",
      { v: 1, d: "2026-01-01T00:00:00Z", i: 0, t: "income", c: ctx },
    ],
    [
      "id is negative",
      { v: 1, d: "2026-01-01T00:00:00Z", i: -5, t: "income", c: ctx },
    ],
    [
      "id is a fraction",
      { v: 1, d: "2026-01-01T00:00:00Z", i: 1.5, t: "income", c: ctx },
    ],
    [
      "id is too large",
      { v: 1, d: "2026-01-01T00:00:00Z", i: 3e9, t: "income", c: ctx },
    ],
    [
      "id is text",
      { v: 1, d: "2026-01-01T00:00:00Z", i: "1", t: "income", c: ctx },
    ],
    ["date is not a date", { v: 1, d: "tomorrow", i: 1, t: "income", c: ctx }],
    [
      "type is unknown",
      { v: 1, d: "2026-01-01T00:00:00Z", i: 1, t: "gift", c: ctx },
    ],
    ["type is missing", { v: 1, d: "2026-01-01T00:00:00Z", i: 1, c: ctx }],
  ])("rejects a forged cursor: %s", (_name, obj) => {
    expect(decodeLedgerCursor(forge(obj), ctx, true)).toBeNull();
  });

  // Regression (PR #167 review, M1): a row may carry any date, such as a
  // Buddhist-era year typed as Gregorian. Its cursor must still page on.
  it.each([
    ["a Buddhist-era year (2569)", "2569-03-01T00:00:00.000Z"],
    ["2026 minus 543 (1483)", "1483-03-01T00:00:00.000Z"],
    ["1983", "1983-03-01T00:00:00.000Z"],
  ])("keeps a cursor whose row is dated %s", (_name, iso) => {
    const c = { date: new Date(iso), id: 9, type: "income" as const };
    expect(decodeLedgerCursor(encodeLedgerCursor(c, ctx), ctx, true)).toEqual(
      c
    );
  });

  it("does not need a type on a ledger without one", () => {
    const text = encodeLedgerCursor({ date: cursor.date, id: 3 }, ctx);
    expect(decodeLedgerCursor(text, ctx, false)).toEqual({
      date: cursor.date,
      id: 3,
    });
  });
});

describe("URL round trip", () => {
  it("keeps the whole view and leaves defaults out", () => {
    const state = {
      q: "ค่าไฟ",
      filters: { type: "expense", fund: "3", period: "this_month" },
      size: 50,
      cursor,
    };
    const qs = buildLedgerSearch(spec, state);
    expect(qs).not.toContain("size=20");
    const back = parseLedgerUrl(qs, spec);
    expect(back).toMatchObject({
      q: state.q,
      filters: state.filters,
      size: 50,
    });
    expect(back.cursor).toEqual(cursor);
  });

  it("omits defaults", () => {
    expect(
      buildLedgerSearch(spec, {
        q: "",
        filters: { type: "all", fund: "all", period: "all" },
        size: 20,
        cursor: null,
      })
    ).toBe("");
  });

  it("a cursor in the URL is dropped when the search text in the URL was edited", () => {
    const qs = buildLedgerSearch(spec, {
      q: "a",
      filters: { type: "all", fund: "all", period: "all" },
      size: 20,
      cursor,
    });
    const edited = qs.replace("q=a", "q=b");
    const s = parseLedgerUrl(edited, spec);
    expect(s.cursor).toBeNull();
    expect(s.cursorRejected).toBe(true);
  });

  it("works without a type on the plain ledgers", () => {
    const qs = buildLedgerSearch(plain, {
      q: "",
      filters: { type: "all", fund: "all", period: "all" },
      size: 20,
      cursor: { date: cursor.date, id: 9 },
    });
    expect(parseLedgerUrl(qs, plain).cursor).toEqual({
      date: cursor.date,
      id: 9,
    });
  });

  it("writes only known keys, so nothing else is carried into the URL", () => {
    const qs = buildLedgerSearch(spec, {
      q: "a",
      filters: {
        type: "income",
        fund: "3",
        period: "this_year",
        // Not part of the spec. It must not be written.
        donorName: "สมชาย",
      },
      size: 50,
      cursor,
    });
    const keys = Array.from(new URLSearchParams(qs).keys()).sort();
    expect(keys).toEqual(["cursor", "fund", "period", "q", "size", "type"]);
    expect(qs).not.toContain("donorName");
    expect(qs).not.toContain("สมชาย");
  });

  it("a cursor made for one scope is refused in another", () => {
    const filters = { type: "all", fund: "all", period: "all" };
    const qs = buildLedgerSearch(
      spec,
      { q: "", filters, size: 20, cursor },
      "fund:1"
    );
    expect(parseLedgerUrl(qs, spec, "fund:1").cursor).toEqual(cursor);
    expect(parseLedgerUrl(qs, spec, "fund:2").cursor).toBeNull();
  });
});

describe("search kept out of the URL (searchInUrl: false)", () => {
  const local: LedgerUrlSpec = { ...spec, searchInUrl: false };
  const filters = { type: "all", fund: "all", period: "all" };

  it("never writes q, even when the state has one", () => {
    const qs = buildLedgerSearch(local, {
      q: "สมชาย ใจดี",
      filters: { ...filters, type: "income" },
      size: 50,
      cursor: null,
    });
    expect(qs).toBe("type=income&size=50");
    expect(qs).not.toContain("q=");
  });

  it("ignores a q in the URL and uses the local text", () => {
    expect(parseLedgerUrl("q=%E0%B8%AA%E0%B8%A1", local).q).toBe("");
    expect(
      parseLedgerUrl("q=x", local, "", { q: "local", epoch: "e1" }).q
    ).toBe("local");
  });

  it("ties a cursor to the epoch of the search, not to the text", () => {
    const qs = buildLedgerSearch(
      local,
      { q: "สมชาย", filters, size: 20, cursor },
      "",
      "e1"
    );
    expect(
      parseLedgerUrl(qs, local, "", { q: "สมชาย", epoch: "e1" }).cursor
    ).toEqual(cursor);
    // Another epoch, or no search at all: refused.
    expect(
      parseLedgerUrl(qs, local, "", { q: "สมชาย", epoch: "e2" }).cursor
    ).toBeNull();
    expect(parseLedgerUrl(qs, local).cursor).toBeNull();
  });

  it("does not put anything made from the text into the cursor", () => {
    const a = buildLedgerSearch(
      local,
      { q: "สมชาย", filters, size: 20, cursor },
      "",
      "e1"
    );
    const b = buildLedgerSearch(
      local,
      { q: "มานะ", filters, size: 20, cursor },
      "",
      "e1"
    );
    // Same epoch and filters give the same URL whatever the text was.
    expect(a).toBe(b);
  });
});
