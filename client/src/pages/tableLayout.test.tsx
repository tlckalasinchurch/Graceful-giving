import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Expenses from "./Expenses";
import GivingInbox from "./GivingInbox";
import Transactions from "./Transactions";

/**
 * Layout rules of the list pages (audit T-17). jsdom has no layout, so this
 * checks the classes that make the layout work. The real behaviour (sticky
 * header, row height, scroll) is measured in a browser by
 * `scripts/verify-table-layout.cjs`.
 */
const results = vi.hoisted(() => ({}) as Record<string, unknown>);

vi.mock("@/lib/trpc", () => {
  const chain = (): any =>
    new Proxy(function () {}, {
      get: () => chain(),
      apply: () => Promise.resolve(),
    });
  const mutation = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
  const make = (path: string[]): any =>
    new Proxy(
      {},
      {
        get(_t, prop) {
          if (prop === "useQuery")
            return () => ({
              data: results[path.join(".")],
              isLoading: false,
              isError: false,
              isPlaceholderData: false,
              error: null,
              refetch: vi.fn(),
            });
          if (prop === "useMutation") return () => mutation;
          if (prop === "useUtils") return () => chain();
          return make([...path, String(prop)]);
        },
      }
    );
  return { trpc: make([]) };
});
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: 1, role: "admin", churchRole: "SUPER_ADMIN" },
    loading: false,
  }),
}));
vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({ children, action }: any) => (
    <div>
      {action}
      {children}
    </div>
  ),
}));
vi.mock("sonner", () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/sweetalert", () => ({
  Swal: {
    confirm: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    success: vi.fn(),
  },
}));

const LONG = "ชื่อยาวมากสำหรับทดสอบ ".repeat(8).trim();
const day = new Date("2026-11-01T00:00:00Z");
const summary = {
  totalAmount: 1,
  totalCount: 1,
  totalIncome: 1,
  totalExpense: 0,
  netTotal: 1,
  incomeCount: 1,
  expenseCount: 0,
};

beforeEach(() => {
  for (const k of Object.keys(results)) delete results[k];
  results["finance.accounts"] = [];
  window.history.replaceState(null, "", "/");
});

describe("Transactions table", () => {
  beforeEach(() => {
    results["transactions.summary"] = summary;
    results["transactions.paged"] = {
      hasMore: false,
      nextCursor: null,
      items: [
        {
          id: "offering-1",
          rawId: 1,
          type: "income",
          title: LONG,
          donorOrPayee: LONG,
          reference: null,
          date: day,
          categoryLabel: "ถวายทั่วไป",
          fundName: LONG,
          amount: 100,
          status: "completed",
        },
      ],
    };
  });

  it("cuts a long name with '…' and keeps the full name in a title", () => {
    render(<Transactions />);
    const row = screen.getAllByRole("rowheader")[0];
    const link = row.querySelector("a")!;
    expect(link.className).toContain("truncate");
    expect(link.getAttribute("title")).toBe(LONG);
    const sub = row.querySelector("p")!;
    expect(sub.className).toContain("truncate");
    expect(sub.getAttribute("title")).toBe(LONG);
    // The column takes the room that is left; this is what lets it be cut.
    expect(row.className).toContain("max-w-0");
    const fund = screen
      .getAllByRole("cell")
      .find(c => c.querySelector("[title]") && c.textContent === LONG)!;
    expect(fund.querySelector("div")!.className).toContain("truncate");
  });

  it("makes the header stick only where the table fits, and does not hide columns elsewhere", () => {
    const { container } = render(<Transactions />);
    const thead = container.querySelector("thead")!;
    expect(thead.className).toContain("xl:sticky");
    expect(thead.className).toContain("xl:top-0");
    const wrapper = container.querySelector("table")!.parentElement!;
    // Scrolls sideways inside its card below xl; only clips from xl.
    expect(wrapper.className).toContain("overflow-x-auto");
    expect(wrapper.className).toContain("xl:overflow-x-clip");
    expect(wrapper.className).not.toMatch(/(^|\s)(sm|md|lg):overflow-x-clip/);
  });

  it("does not turn the card into a scroll container (that would stop the header sticking)", () => {
    const { container } = render(<Transactions />);
    const card = container
      .querySelector("table")!
      .closest(".bento-card-static")!;
    expect(card.className).toContain("overflow-clip");
    expect(card.className).not.toContain("overflow-hidden");
  });
});

describe("Expenses table", () => {
  beforeEach(() => {
    results["expenses.summary"] = summary;
    results["expenses.paged"] = {
      hasMore: false,
      nextCursor: null,
      items: [
        {
          id: 1,
          amount: 10,
          category: "utilities",
          description: LONG,
          details: null,
          expenseDate: day,
          payee: LONG,
          status: "approved",
          fundId: null,
          receiptRef: null,
          receiptUrl: null,
        },
      ],
    };
  });

  it("cuts a long name and keeps the full name in a title", () => {
    render(<Expenses />);
    const row = screen.getAllByRole("rowheader")[0];
    expect(row.className).toContain("max-w-0");
    expect(row.querySelector("a")!.getAttribute("title")).toBe(LONG);
    expect(row.querySelector("p")!.getAttribute("title")).toContain(LONG);
  });

  it("sticks the header from xl and keeps the card from being a scroll container", () => {
    const { container } = render(<Expenses />);
    expect(container.querySelector("thead")!.className).toContain("xl:sticky");
    const wrapper = container.querySelector("table")!.parentElement!;
    expect(wrapper.className).toContain("xl:overflow-x-clip");
    const card = container
      .querySelector("table")!
      .closest(".bento-card-static")!;
    expect(card.className).toContain("overflow-clip");
    expect(card.className).not.toContain("overflow-hidden");
  });
});

describe("GivingInbox slip list", () => {
  it("scrolls inside itself only from lg, where it sits beside the detail panel", () => {
    results["givingInbox.list"] = [
      {
        id: 1,
        status: "pending",
        createdAt: day,
        lineDisplayName: "ผู้โอน",
        extractedAmount: "100.00",
        signedImageUrl: "",
        aiData: null,
      },
    ];
    const { container } = render(<GivingInbox />);
    const list = Array.from(container.querySelectorAll("div")).find(d =>
      String(d.className).includes("space-y-2.5")
    )!;
    const classes = String(list.className).split(/\s+/);
    expect(classes).toContain("lg:overflow-y-auto");
    expect(classes.some(c => c.startsWith("lg:max-h-"))).toBe(true);
    // No unprefixed scroll: on a phone the page scrolls.
    expect(classes).not.toContain("overflow-y-auto");
    expect(classes.some(c => c.startsWith("max-h-"))).toBe(false);
  });
});
