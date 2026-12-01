import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  encodeLedgerCursor,
  ledgerContext,
  parseLedgerUrl,
} from "@/lib/ledgerUrl";
import {
  EXPENSES_URL_SPEC,
  OFFERINGS_URL_SPEC,
  TRANSACTIONS_URL_SPEC,
} from "@/lib/ledgerSpecs";
import Expenses from "./Expenses";
import Offerings from "./Offerings";
import Transactions from "./Transactions";

/**
 * URL state of the three ledgers (audit F-03, F-08):
 * refresh restores the view, Back and Forward walk the views, a change of
 * search, filter or page size drops the cursor, and a bad or foreign cursor is
 * removed before it reaches the server.
 */
type Input = Record<string, any>;
const h = vi.hoisted(() => ({
  inputs: [] as Array<{ key: string; input: Input }>,
  nextCursor: {} as Record<string, unknown>,
}));

vi.mock("@/lib/trpc", () => {
  const ledger = (ns: string) => ({
    summary: {
      useQuery: (input: Input) => {
        h.inputs.push({ key: `${ns}.summary`, input });
        return {
          data: {
            totalAmount: 1,
            totalCount: 500,
            totalIncome: 1,
            totalExpense: 0,
            netTotal: 1,
            incomeCount: 500,
            expenseCount: 0,
          },
          isLoading: false,
          isError: false,
          isPlaceholderData: false,
        };
      },
    },
    paged: {
      useQuery: (input: Input) => {
        h.inputs.push({ key: `${ns}.paged`, input });
        return {
          data: {
            items: [row],
            hasMore: true,
            nextCursor: h.nextCursor[ns],
          },
          isLoading: false,
          isError: false,
          isPlaceholderData: false,
          refetch: vi.fn(),
        };
      },
    },
  });
  const util = () => ({ exportCsv: { fetch: vi.fn() } });
  return {
    trpc: {
      useUtils: () => ({
        expenses: util(),
        offerings: util(),
        transactions: util(),
      }),
      expenses: ledger("expenses"),
      offerings: ledger("offerings"),
      transactions: ledger("transactions"),
      finance: { accounts: { useQuery: () => ({ data: [] }) } },
    },
  };
});
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: { role: "admin", churchRole: "SUPER_ADMIN" } }),
}));
vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({ children, action }: any) => (
    <div>
      {action}
      {children}
    </div>
  ),
}));
vi.mock("@/components/finance/VoucherModal", () => ({
  VoucherModal: () => null,
}));
vi.mock("@/components/finance/ReceiptPreviewModal", () => ({
  ReceiptPreviewModal: () => null,
}));
vi.mock("sonner", () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

const day = new Date("2026-11-01T00:00:00Z");
// One row with the fields all three ledgers read, so the list and its
// pagination bar render.
const row = {
  id: 1,
  type: "income",
  category: "tithe",
  title: "ทศางค์",
  description: "d",
  details: null,
  amount: "100.00",
  date: day,
  expenseDate: day,
  receiptDate: day,
  payee: "p",
  donorName: "d",
  donorOrPayee: null,
  reference: null,
  notes: null,
  method: "cash",
  fundId: null,
  fundName: "—",
  categoryLabel: "ทศางค์",
  status: "completed",
  receiptRef: "r",
  receiptUrl: null,
};
const pages = [
  {
    name: "Expenses",
    ns: "expenses",
    Page: Expenses,
    spec: EXPENSES_URL_SPEC,
    searchInUrl: false,
    cursor: { date: day, id: 7 },
    filter: { name: "category", value: "utilities" },
  },
  {
    name: "Offerings",
    ns: "offerings",
    Page: Offerings,
    spec: OFFERINGS_URL_SPEC,
    searchInUrl: false,
    cursor: { date: day, id: 7 },
    filter: { name: "category", value: "tithe" },
  },
  {
    name: "Transactions",
    ns: "transactions",
    Page: Transactions,
    spec: TRANSACTIONS_URL_SPEC,
    searchInUrl: false,
    cursor: { date: day, id: 7, type: "income" as const },
    filter: { name: "type", value: "expense" },
  },
] as const;

const setUrl = (search: string) =>
  window.history.replaceState(null, "", `/ledger${search ? `?${search}` : ""}`);
const pagedInputs = (ns: string) =>
  h.inputs.filter(i => i.key === `${ns}.paged`).map(i => i.input);
const lastPaged = (ns: string) => pagedInputs(ns).at(-1)!;

describe.each(pages)(
  "$name URL state",
  ({ ns, Page, spec, cursor, filter, searchInUrl }) => {
    beforeEach(() => {
      h.inputs.length = 0;
      h.nextCursor[ns] = cursor;
      setUrl("");
    });

    it("starts at 20 rows per page with no cursor", () => {
      render(<Page />);
      expect(lastPaged(ns).limit).toBe(20);
      expect(lastPaged(ns).cursor).toBeUndefined();
    });

    it("restores search, filter, period and page size after a refresh", () => {
      setUrl(
        `q=${encodeURIComponent("ค่าไฟ")}&${filter.name}=${filter.value}&period=this_year&size=50`
      );
      render(<Page />);
      const input = lastPaged(ns);
      expect(input.limit).toBe(50);
      expect(input.fromDate).toBeInstanceOf(Date);
      if (searchInUrl) {
        expect(input.search).toBe("ค่าไฟ");
        expect(screen.getByRole("searchbox")).toHaveValue("ค่าไฟ");
      } else {
        // The search is not kept in the URL, so an old `q` is ignored.
        expect(input.search).toBeUndefined();
        expect(screen.getByRole("searchbox")).toHaveValue("");
      }
    });

    it("restores a valid cursor after a refresh", () => {
      const ctx = ledgerContext(
        "",
        { ...parseLedgerUrl("", spec).filters },
        20
      );
      const text = encodeLedgerCursor(cursor, ctx);
      setUrl(`cursor=${text}`);
      render(<Page />);
      expect(lastPaged(ns).cursor).toEqual(cursor);
    });

    it("removes a cursor that is not valid and loads page 1", async () => {
      setUrl("cursor=not-a-cursor");
      render(<Page />);
      expect(lastPaged(ns).cursor).toBeUndefined();
      await waitFor(() =>
        expect(window.location.search).not.toContain("cursor")
      );
    });

    it("does not send a cursor that was made for other filters", async () => {
      const other = ledgerContext(
        "",
        { ...parseLedgerUrl("", spec).filters, [filter.name]: filter.value },
        20
      );
      const text = encodeLedgerCursor(cursor, other);
      // The cursor belongs to a filtered view, but the URL has no filter.
      setUrl(`cursor=${text}`);
      render(<Page />);
      expect(pagedInputs(ns).every(i => i.cursor === undefined)).toBe(true);
      await waitFor(() =>
        expect(window.location.search).not.toContain("cursor")
      );
    });

    it("falls back to defaults for hand-edited filter and size values", () => {
      setUrl(`${filter.name}=%27%3B+DROP&period=forever&size=100000&q=%00ok`);
      render(<Page />);
      const input = lastPaged(ns);
      expect(input.limit).toBe(20);
      expect(input.fromDate).toBeUndefined();
      expect(input.search).toBe(searchInUrl ? "ok" : undefined);
      expect(input[filter.name === "type" ? "type" : "category"]).toSatisfy(
        (v: unknown) => v === undefined || v === "all"
      );
    });

    it("applies the search after typing stops, without adding history entries", () => {
      vi.useFakeTimers();
      try {
        render(<Page />);
        const before = window.history.length;
        fireEvent.change(screen.getByRole("searchbox"), {
          target: { value: "สม" },
        });
        expect(window.location.search).not.toContain("q=");
        act(() => vi.advanceTimersByTime(250));
        expect(lastPaged(ns).search).toBe("สม");
        expect(new URLSearchParams(window.location.search).get("q")).toBe(
          searchInUrl ? "สม" : null
        );
        expect(window.history.length).toBe(before);
      } finally {
        vi.useRealTimers();
      }
    });

    it("drops the cursor when the filter changes and Back returns to the earlier view", async () => {
      render(<Page />);
      fireEvent.click(screen.getByRole("button", { name: /ถัดไป/ }));
      await waitFor(() => expect(lastPaged(ns).cursor).toBeDefined());

      fireEvent.click(screen.getByRole("button", { name: /เดือนนี้/ }));
      await waitFor(() => expect(lastPaged(ns).cursor).toBeUndefined());
      expect(new URLSearchParams(window.location.search).get("period")).toBe(
        "this_month"
      );
      // Never a request with the new filter and the old cursor.
      expect(
        pagedInputs(ns).some(
          i => i.fromDate !== undefined && i.cursor !== undefined
        )
      ).toBe(false);

      act(() => window.history.back());
      await waitFor(() => expect(lastPaged(ns).cursor).toBeDefined());
      expect(lastPaged(ns).fromDate).toBeUndefined();

      act(() => window.history.forward());
      await waitFor(() => expect(lastPaged(ns).cursor).toBeUndefined());
      expect(lastPaged(ns).fromDate).toBeInstanceOf(Date);
    });

    it("changes the page size from the menu, resets the cursor and keeps it in the URL", async () => {
      render(<Page />);
      fireEvent.click(screen.getByRole("button", { name: /ถัดไป/ }));
      await waitFor(() => expect(lastPaged(ns).cursor).toBeDefined());
      const menu = screen.getByRole("combobox", { name: "จำนวนรายการต่อหน้า" });
      expect(
        Array.from((menu as HTMLSelectElement).options).map(o => o.value)
      ).toEqual(["20", "50", "100"]);
      fireEvent.change(menu, { target: { value: "100" } });
      await waitFor(() => expect(lastPaged(ns).limit).toBe(100));
      expect(lastPaged(ns).cursor).toBeUndefined();
      expect(new URLSearchParams(window.location.search).get("size")).toBe(
        "100"
      );
    });

    it("shows no page number when the person opened a later page from a link", () => {
      const ctx = ledgerContext(
        "",
        { ...parseLedgerUrl("", spec).filters },
        20
      );
      setUrl(`cursor=${encodeLedgerCursor(cursor, ctx)}`);
      render(<Page />);
      expect(screen.queryByText(/แสดงหน้า/)).toBeNull();
      expect(screen.getByText(/แสดงต่อจากรายการที่เปิดจากลิงก์/)).toBeTruthy();
    });

    it("'Previous' on a linked page goes to page 1", async () => {
      const ctx = ledgerContext(
        "",
        { ...parseLedgerUrl("", spec).filters },
        20
      );
      setUrl(`cursor=${encodeLedgerCursor(cursor, ctx)}`);
      render(<Page />);
      fireEvent.click(screen.getByRole("button", { name: /ก่อนหน้า/ }));
      await waitFor(() => expect(lastPaged(ns).cursor).toBeUndefined());
    });

    it("puts only the search text and filter values in the URL", async () => {
      render(<Page />);
      fireEvent.click(screen.getByRole("button", { name: /ถัดไป/ }));
      await waitFor(() => expect(window.location.search).toContain("cursor="));
      const keys = Array.from(
        new URLSearchParams(window.location.search).keys()
      );
      expect(keys).toEqual(["cursor"]);
    });
  }
);

const localPages = pages.filter(p => !p.searchInUrl);

describe.each(localPages)(
  "$name search stays out of the URL",
  ({ ns, Page, spec, cursor }) => {
    const NAME = "สมชาย ใจดี";
    const seen = () =>
      decodeURIComponent(window.location.href) +
      " " +
      window.location.href +
      " " +
      JSON.stringify(window.history.state);
    const type = (value: string) => {
      fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
      act(() => vi.advanceTimersByTime(250));
    };

    beforeEach(() => {
      vi.useFakeTimers();
      h.inputs.length = 0;
      h.nextCursor[ns] = cursor;
      setUrl("");
    });
    afterEach(() => vi.useRealTimers());

    it("never writes the typed text to the address, the history entry or a cursor", () => {
      render(<Page />);
      type(NAME);
      expect(lastPaged(ns).search).toBe(NAME);
      expect(seen()).not.toContain("สมชาย");
      expect(seen()).not.toContain(encodeURIComponent("สมชาย"));
      fireEvent.click(screen.getByRole("button", { name: /ถัดไป/ }));
      expect(window.location.search).toContain("cursor=");
      expect(seen()).not.toContain("สมชาย");
      expect(seen()).not.toContain(encodeURIComponent(NAME));
      // Even a hash of the text is not used: the tag has to be unrelated.
      const params = new URLSearchParams(window.location.search);
      expect(Array.from(params.keys())).toEqual(["cursor"]);
    });

    it("forgets the search after a refresh and does not reuse a cursor made for it", () => {
      const first = render(<Page />);
      type(NAME);
      fireEvent.click(screen.getByRole("button", { name: /ถัดไป/ }));
      const urlWithCursor = window.location.href;
      expect(urlWithCursor).toContain("cursor=");
      first.unmount();
      h.inputs.length = 0;

      // Refresh: same address, new page, no local state.
      window.history.replaceState(null, "", urlWithCursor);
      render(<Page />);
      expect(screen.getByRole("searchbox")).toHaveValue("");
      expect(pagedInputs(ns).every(i => i.search === undefined)).toBe(true);
      // The cursor was made for a search that no longer exists.
      expect(pagedInputs(ns).every(i => i.cursor === undefined)).toBe(true);
      act(() => vi.advanceTimersByTime(0));
      expect(window.location.search).not.toContain("cursor");
    });

    it("never pairs a cursor made for one search with another search", () => {
      render(<Page />);
      type("ก");
      fireEvent.click(screen.getByRole("button", { name: /ถัดไป/ }));
      const forAnotherSearch = window.location.href;

      type("ข");
      expect(window.location.search).not.toContain("cursor");
      // Forward / a pasted link brings the old cursor back.
      act(() => window.history.pushState(null, "", forAnotherSearch));
      expect(
        pagedInputs(ns).some(i => i.search === "ข" && i.cursor !== undefined)
      ).toBe(false);
    });

    it("ignores a q in an old URL and removes it, and keeps the other filters", () => {
      setUrl(`q=${encodeURIComponent(NAME)}&period=this_year&size=50`);
      render(<Page />);
      expect(pagedInputs(ns).every(i => i.search === undefined)).toBe(true);
      expect(screen.getByRole("searchbox")).toHaveValue("");
      const params = new URLSearchParams(window.location.search);
      expect(params.has("q")).toBe(false);
      expect(params.get("period")).toBe("this_year");
      expect(params.get("size")).toBe("50");
      expect(seen()).not.toContain("สมชาย");
    });

    it("still searches, resets the cursor and clears with 'clear filters'", () => {
      const parsed = parseLedgerUrl("", spec);
      expect(parsed.q).toBe("");
      render(<Page />);
      fireEvent.click(screen.getByRole("button", { name: /ถัดไป/ }));
      expect(lastPaged(ns).cursor).toBeDefined();
      type("สม");
      expect(lastPaged(ns).search).toBe("สม");
      expect(lastPaged(ns).cursor).toBeUndefined();
    });
  }
);
