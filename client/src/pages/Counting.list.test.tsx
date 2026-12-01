import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const day = "2026-11-01T00:00:00.000Z";
const sessions = [
  {
    id: 1,
    serviceDate: day,
    serviceRound: 1,
    status: "counting",
    notes: "รอบเช้า",
    varianceNote: null,
    createdAt: day,
  },
  {
    id: 2,
    serviceDate: "2026-10-25T00:00:00.000Z",
    serviceRound: 1,
    status: "posted",
    notes: null,
    varianceNote: "ขาด 10 บาท",
    createdAt: day,
  },
  {
    id: 3,
    serviceDate: "2026-10-18T00:00:00.000Z",
    serviceRound: 1,
    status: "closed",
    notes: null,
    varianceNote: null,
    createdAt: day,
  },
  {
    id: 4,
    serviceDate: "2026-11-08T00:00:00.000Z",
    serviceRound: 1,
    status: "verified",
    notes: "รอบตรวจสอบแล้ว",
    varianceNote: null,
    createdAt: day,
  },
];

const auth = vi.hoisted(() => ({ churchRole: "COUNTER" }));
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: 1, role: "user", churchRole: auth.churchRole },
  }),
}));

vi.mock("@/lib/trpc", () => {
  const mutation = {
    useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  };
  return {
    trpc: {
      useUtils: () => ({ counting: { list: { invalidate: vi.fn() } } }),
      counting: {
        list: {
          useQuery: () => ({
            data: sessions,
            isLoading: false,
            isError: false,
          }),
        },
        create: mutation,
        deleteSession: mutation,
        resetSession: mutation,
      },
    },
  };
});
vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({ children, action }: any) => (
    <div>
      {action}
      {children}
    </div>
  ),
}));
// The real router runs on jsdom's address bar, so URL state is exercised.
vi.mock("wouter", async () => ({
  ...(await vi.importActual<object>("wouter")),
}));
vi.mock("@/lib/sweetalert", () => ({ Swal: { confirm: vi.fn() } }));

import Counting from "./Counting";

describe("Counting list", () => {
  beforeEach(() => window.history.replaceState(null, "", "/counting"));

  it("offers 'continue' for the open round and 'summary' for posted and closed ones", () => {
    render(<Counting />);
    expect(screen.getAllByRole("button", { name: /นับต่อ/ })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /ดูสรุป/ })).toHaveLength(2);
  });

  it("hides reset and delete on a verified round from a counter, and keeps them on the open one", () => {
    auth.churchRole = "COUNTER";
    render(<Counting />);
    expect(screen.getAllByRole("button", { name: /นับใหม่/ })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /ลบรอบค้าง/ })).toHaveLength(
      1
    );
  });

  it("shows reset and delete on a verified round to the treasurer", () => {
    auth.churchRole = "TREASURER";
    render(<Counting />);
    expect(screen.getAllByRole("button", { name: /นับใหม่/ })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /ลบรอบค้าง/ })).toHaveLength(
      2
    );
  });

  it("names the search field, filters by the typed text, and clears it", () => {
    render(<Counting />);
    const box = screen.getByRole("textbox", { name: "ค้นหารอบนับเงิน" });
    fireEvent.change(box, { target: { value: "ขาด 10" } });
    expect(screen.queryAllByRole("button", { name: /นับต่อ/ })).toHaveLength(0);
    expect(screen.getAllByRole("button", { name: /ดูสรุป/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "ล้างคำค้นหา" }));
    expect((box as HTMLInputElement).value).toBe("");
    expect(screen.getAllByRole("button", { name: /ดูสรุป/ })).toHaveLength(2);
  });

  it("keeps the tab in the URL and the search out of it", async () => {
    vi.useFakeTimers();
    try {
      render(<Counting />);
      fireEvent.click(
        screen.getByRole("button", { name: /ปิดรอบเสร็จสมบูรณ์/ })
      );
      expect(new URLSearchParams(window.location.search).get("tab")).toBe(
        "completed"
      );
      fireEvent.change(
        screen.getByRole("textbox", { name: "ค้นหารอบนับเงิน" }),
        {
          target: { value: "ขาด" },
        }
      );
      act(() => vi.advanceTimersByTime(250));
      const params = new URLSearchParams(window.location.search);
      expect(params.get("tab")).toBe("completed");
      expect(params.has("q")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens with the tab from the URL, drops an old q and ignores a bad tab", () => {
    window.history.replaceState(
      null,
      "",
      "/counting?tab=completed&q=%E0%B8%82%E0%B8%B2%E0%B8%94"
    );
    const { unmount } = render(<Counting />);
    expect(
      screen.getByRole("textbox", { name: "ค้นหารอบนับเงิน" })
    ).toHaveValue("");
    expect(
      screen.getByRole("button", { name: /ปิดรอบเสร็จสมบูรณ์/, pressed: true })
    ).toBeTruthy();
    expect(new URLSearchParams(window.location.search).has("q")).toBe(false);
    unmount();
    window.history.replaceState(null, "", "/counting?tab=hack");
    render(<Counting />);
    expect(
      screen.getByRole("button", { name: /ทั้งหมด/, pressed: true })
    ).toBeTruthy();
  });

  it("'/' focuses the search and Esc clears it", () => {
    render(<Counting />);
    const box = screen.getByRole("textbox", { name: "ค้นหารอบนับเงิน" });
    fireEvent.keyDown(document.body, { key: "/" });
    expect(box).toHaveFocus();
    fireEvent.change(box, { target: { value: "รอบ" } });
    fireEvent.keyDown(box, { key: "Escape" });
    expect(box).toHaveValue("");
  });
});
