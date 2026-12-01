import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Members from "./Members";

/** Members keeps its search and status in the URL and offers "clear filters". */
const members = [
  {
    id: 1,
    name: "สมชาย ใจดี",
    status: "active",
    envelopeNo: "10",
    phone: null,
    email: null,
  },
  {
    id: 2,
    name: "สมหญิง รักดี",
    status: "pending",
    envelopeNo: "11",
    phone: null,
    email: null,
  },
  {
    id: 3,
    name: "มานะ",
    status: "inactive",
    envelopeNo: null,
    phone: null,
    email: null,
  },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ members: { list: { invalidate: vi.fn() } } }),
    members: {
      list: {
        useQuery: () => ({ data: members, isLoading: false, isError: false }),
      },
      create: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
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

const box = () => screen.getByRole("searchbox");

describe("Members URL state", () => {
  beforeEach(() => window.history.replaceState(null, "", "/members"));

  it("filters at once and writes the search to the URL after typing stops", () => {
    vi.useFakeTimers();
    try {
      render(<Members />);
      fireEvent.change(box(), { target: { value: "สมหญิง" } });
      expect(screen.queryByText("สมชาย ใจดี")).toBeNull();
      expect(screen.getByText("สมหญิง รักดี")).toBeTruthy();
      expect(window.location.search).not.toContain("q=");
      act(() => vi.advanceTimersByTime(250));
      expect(new URLSearchParams(window.location.search).get("q")).toBe(
        "สมหญิง"
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("restores search and status from the URL", () => {
    window.history.replaceState(
      null,
      "",
      "/members?status=pending&q=%E0%B8%AA%E0%B8%A1"
    );
    render(<Members />);
    expect(box()).toHaveValue("สม");
    expect(screen.getByText("สมหญิง รักดี")).toBeTruthy();
    expect(screen.queryByText("สมชาย ใจดี")).toBeNull();
  });

  it("falls back to 'all' for a status it does not know", () => {
    window.history.replaceState(null, "", "/members?status=hacked");
    render(<Members />);
    expect(screen.getByText("มานะ")).toBeTruthy();
    expect(screen.getByText("สมชาย ใจดี")).toBeTruthy();
  });

  it("offers 'clear filters' when nothing matches", () => {
    window.history.replaceState(
      null,
      "",
      "/members?q=%E0%B9%84%E0%B8%A1%E0%B9%88%E0%B8%A1%E0%B8%B5"
    );
    render(<Members />);
    expect(screen.getByText("ไม่พบสมาชิกตามคำค้นหา")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ล้างตัวกรอง" }));
    expect(box()).toHaveValue("");
    expect(screen.getByText("สมชาย ใจดี")).toBeTruthy();
    expect(window.location.search).toBe("");
  });

  it("'/' focuses the search and Esc clears it", () => {
    render(<Members />);
    fireEvent.keyDown(document.body, { key: "/" });
    expect(box()).toHaveFocus();
    fireEvent.change(box(), { target: { value: "ก" } });
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(box()).toHaveValue("");
  });
});
