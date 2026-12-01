import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Expenses from "./Expenses";
import Offerings from "./Offerings";
import Transactions from "./Transactions";

/**
 * Loading rules for the three ledgers (audit F-01, F-02, F-09):
 *  - a total is never shown as ฿0 when it is not known (loading, failed, or
 *    belonging to the previous filter);
 *  - the old rows stay on screen while a new filter loads;
 *  - an empty filtered list offers "clear filters".
 */
type Result = Record<string, unknown>;
const results = vi.hoisted(() => ({}) as Record<string, Result>);
const optionsSeen = vi.hoisted(() => ({}) as Record<string, unknown[]>);

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, logout: vi.fn() }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({
    children,
    action,
  }: {
    children: React.ReactNode;
    action?: React.ReactNode;
  }) => (
    <div>
      {action}
      {children}
    </div>
  ),
}));
vi.mock("@/lib/trpc", () => {
  const leaf = (key: string) => ({
    useQuery: (_input: unknown, options?: unknown) => {
      (optionsSeen[key] ??= []).push(options);
      return results[key] ?? { data: [] };
    },
  });
  const trpc = new Proxy(
    {},
    {
      get: (_t, ns) =>
        ns === "useUtils"
          ? () =>
              new Proxy({}, { get: () => new Proxy({}, { get: () => ({}) }) })
          : new Proxy(
              {},
              { get: (_n, p) => leaf(`${String(ns)}.${String(p)}`) }
            ),
    }
  );
  return { trpc };
});

const row = {
  id: 1,
  type: "income",
  category: "general",
  title: "ถวายทั่วไป",
  description: "ค่าไฟ",
  details: null,
  amount: "100.00",
  date: "2026-01-01",
  expenseDate: "2026-01-01",
  receiptDate: "2026-01-01",
  payee: "p",
  donorName: "d",
  reference: null,
  notes: null,
  method: "cash",
  fundId: null,
  status: "completed",
  receiptRef: "r",
  receiptUrl: null,
  categoryLabel: "ถวายทั่วไป",
  fundName: "—",
  donorOrPayee: null,
};
const pagedRows = (items: unknown[]) => ({
  data: { items, hasMore: false, nextCursor: null },
  isLoading: false,
  isError: false,
  isPlaceholderData: false,
  refetch: vi.fn(),
});
const summary = (extra: Result = {}) => ({
  data: {
    totalAmount: 1234.5,
    totalCount: 7,
    totalIncome: 1234.5,
    totalExpense: 0,
    netTotal: 1234.5,
    incomeCount: 7,
    expenseCount: 0,
  },
  isLoading: false,
  isError: false,
  isPlaceholderData: false,
  ...extra,
});

const pages = [
  ["Expenses", Expenses, "expenses"],
  ["Offerings", Offerings, "offerings"],
  ["Transactions", Transactions, "transactions"],
] as const;

describe.each(pages)("%s loading rules", (_name, Page, ns) => {
  beforeEach(() => {
    for (const k of Object.keys(results)) delete results[k];
    for (const k of Object.keys(optionsSeen)) delete optionsSeen[k];
    results["finance.accounts"] = { data: [] };
  });

  it("shows the real total once the summary is ready", () => {
    results[`${ns}.summary`] = summary();
    results[`${ns}.paged`] = pagedRows([row]);
    const { container } = render(<Page />);
    expect(container.textContent).toContain("1,234");
  });

  it("never shows ฿0 while the first summary is loading", () => {
    results[`${ns}.summary`] = {
      data: undefined,
      isLoading: true,
      isError: false,
      isPlaceholderData: false,
    };
    results[`${ns}.paged`] = {
      data: undefined,
      isLoading: true,
      isError: false,
      isPlaceholderData: false,
      refetch: vi.fn(),
    };
    const { container } = render(<Page />);
    expect(container.textContent).not.toMatch(/฿\s*0/);
    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeNull();
  });

  it("never shows ฿0 when the summary failed", () => {
    results[`${ns}.summary`] = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("x"),
      isPlaceholderData: false,
    };
    results[`${ns}.paged`] = pagedRows([row]);
    const { container } = render(<Page />);
    expect(container.textContent).not.toMatch(/฿\s*0/);
  });

  it("keeps the old rows and hides the old total while a new filter loads", () => {
    results[`${ns}.summary`] = summary({ isPlaceholderData: true });
    results[`${ns}.paged`] = {
      ...pagedRows([row]),
      isPlaceholderData: true,
    };
    const { container } = render(<Page />);
    // The old total belongs to the previous filter, so it is not shown.
    expect(container.textContent).not.toContain("1,234");
    // The table is still there, marked busy, not replaced by a skeleton.
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("asks React Query to keep the previous data for both queries", () => {
    results[`${ns}.summary`] = summary();
    results[`${ns}.paged`] = pagedRows([row]);
    render(<Page />);
    for (const key of [`${ns}.summary`, `${ns}.paged`]) {
      const opts = optionsSeen[key]?.[0] as { placeholderData?: unknown };
      expect(typeof opts?.placeholderData).toBe("function");
    }
  });

  it("offers 'clear filters' on an empty filtered list and clears the search", () => {
    results[`${ns}.summary`] = summary({
      data: {
        totalAmount: 0,
        totalCount: 0,
        totalIncome: 0,
        totalExpense: 0,
        netTotal: 0,
        incomeCount: 0,
        expenseCount: 0,
      },
    });
    results[`${ns}.paged`] = pagedRows([]);
    render(<Page />);
    // Not filtered yet: no clear button.
    expect(screen.queryByRole("button", { name: "ล้างตัวกรอง" })).toBeNull();
    vi.useFakeTimers();
    try {
      fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: "ไม่มีจริง" },
      });
      act(() => {
        vi.advanceTimersByTime(300);
      });
      const clear = screen.getByRole("button", { name: "ล้างตัวกรอง" });
      fireEvent.click(clear);
      expect(screen.getByRole("searchbox")).toHaveValue("");
    } finally {
      vi.useRealTimers();
    }
  });
});
