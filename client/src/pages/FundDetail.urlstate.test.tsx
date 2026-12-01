import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Route } from "wouter";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { encodeLedgerCursor, ledgerContext } from "@/lib/ledgerUrl";
import FundDetail from "./FundDetail";

/** FundDetail follows the same list rules as the three ledgers (audit F-23). */
type Input = Record<string, any>;
const h = vi.hoisted(() => ({
  paged: [] as Input[],
  summary: {} as any,
  pagedResult: {} as any,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ transactions: { exportCsv: { fetch: vi.fn() } } }),
    finance: {
      accounts: {
        useQuery: () => ({
          data: [
            { id: 1, name: "กองทุน 1", type: "general", balance: "10.00" },
            { id: 2, name: "กองทุน 2", type: "general", balance: "20.00" },
          ],
          isLoading: false,
        }),
      },
    },
    transactions: {
      summary: { useQuery: () => h.summary },
      paged: {
        useQuery: (input: Input) => {
          h.paged.push(input);
          return h.pagedResult;
        },
      },
    },
  },
}));
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: { role: "admin", churchRole: "SUPER_ADMIN" } }),
}));
vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("sonner", () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

const day = new Date("2026-11-01T00:00:00Z");
const row = {
  id: "offering-1",
  type: "income",
  title: "ทศางค์",
  amount: 100,
  date: day,
  donorOrPayee: null,
  categoryLabel: "ทศางค์",
};
const next = { date: day, id: 1, type: "income" as const };
const ready = (extra = {}) => ({
  data: {
    totalIncome: 1234.5,
    totalExpense: 0,
    netTotal: 1234.5,
    incomeCount: 3,
    expenseCount: 0,
    totalCount: 300,
  },
  isLoading: false,
  isError: false,
  isPlaceholderData: false,
  ...extra,
});
const open = (path: string) => {
  window.history.replaceState(null, "", path);
  return render(
    <Route path="/funds/:id">
      <FundDetail />
    </Route>
  );
};
const last = () => h.paged.at(-1)!;

describe("FundDetail list rules", () => {
  beforeEach(() => {
    h.paged.length = 0;
    h.summary = ready();
    h.pagedResult = {
      data: { items: [row], hasMore: true, nextCursor: next },
      isError: false,
      isPlaceholderData: false,
      refetch: vi.fn(),
    };
  });

  it("starts at 20 rows and the fund of the route", () => {
    open("/funds/1");
    expect(last().limit).toBe(20);
    expect(last().fundId).toBe(1);
    expect(last().cursor).toBeUndefined();
  });

  it("puts the cursor in the URL and Prev goes back", async () => {
    open("/funds/1");
    fireEvent.click(screen.getByRole("button", { name: /ถัดไป/ }));
    await waitFor(() => expect(last().cursor).toEqual(next));
    expect(window.location.search).toContain("cursor=");
    fireEvent.click(screen.getByRole("button", { name: /ก่อนหน้า/ }));
    await waitFor(() => expect(last().cursor).toBeUndefined());
  });

  it("refuses a cursor that was made for another fund", async () => {
    const fund1 = ledgerContext("", {}, 20, "fund:1");
    open(`/funds/2?cursor=${encodeLedgerCursor(next, fund1)}`);
    expect(h.paged.every(i => i.cursor === undefined)).toBe(true);
    await waitFor(() => expect(window.location.search).not.toContain("cursor"));
  });

  it("accepts a cursor made for this fund", () => {
    const ctx = ledgerContext("", {}, 20, "fund:2");
    open(`/funds/2?cursor=${encodeLedgerCursor(next, ctx)}`);
    expect(last().cursor).toEqual(next);
  });

  it("offers 20, 50 and 100 rows and resets the cursor on change", async () => {
    open("/funds/1");
    fireEvent.click(screen.getByRole("button", { name: /ถัดไป/ }));
    await waitFor(() => expect(last().cursor).toBeDefined());
    fireEvent.change(
      screen.getByRole("combobox", { name: "จำนวนรายการต่อหน้า" }),
      { target: { value: "50" } }
    );
    await waitFor(() => expect(last().limit).toBe(50));
    expect(last().cursor).toBeUndefined();
  });

  it("shows a dash, not ฿0, while the totals are unknown", () => {
    h.summary = {
      data: undefined,
      isLoading: false,
      isError: true,
      isPlaceholderData: false,
    };
    const { container } = open("/funds/1");
    expect(container.textContent).not.toMatch(/฿\s*0/);
  });

  it("keeps the rows but hides old totals while a new page loads", () => {
    h.summary = ready({ isPlaceholderData: true });
    h.pagedResult = { ...h.pagedResult, isPlaceholderData: true };
    const { container } = open("/funds/1");
    expect(container.textContent).not.toContain("1,234");
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.getByText("ทศางค์")).toBeTruthy();
  });

  it("does not show an empty list when the page failed to load", () => {
    h.pagedResult = {
      data: undefined,
      isError: true,
      isPlaceholderData: false,
      refetch: vi.fn(),
    };
    open("/funds/1");
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByText("ยังไม่มีข้อมูลกิจกรรม")).toBeNull();
  });
});
