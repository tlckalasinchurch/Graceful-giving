import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Members from "./Members";

/**
 * Members keeps its status in the URL and offers "clear filters". The search
 * is a member's name, so it never goes into the URL.
 */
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

  it("filters at once and never writes the name to the URL", () => {
    vi.useFakeTimers();
    try {
      render(<Members />);
      fireEvent.change(box(), { target: { value: "สมหญิง" } });
      expect(screen.queryByText("สมชาย ใจดี")).toBeNull();
      expect(screen.getByText("สมหญิง รักดี")).toBeTruthy();
      act(() => vi.advanceTimersByTime(250));
      expect(screen.getByText("สมหญิง รักดี")).toBeTruthy();
      expect(window.location.search).not.toContain("q=");
      expect(decodeURIComponent(window.location.href)).not.toContain("สมหญิง");
    } finally {
      vi.useRealTimers();
    }
  });

  it("restores the status from the URL, and ignores and removes an old q", () => {
    window.history.replaceState(
      null,
      "",
      "/members?status=pending&q=%E0%B8%AA%E0%B8%A1"
    );
    render(<Members />);
    expect(box()).toHaveValue("");
    expect(screen.getByText("สมหญิง รักดี")).toBeTruthy();
    expect(screen.queryByText("สมชาย ใจดี")).toBeNull();
    expect(screen.queryByText("มานะ")).toBeNull();
    const params = new URLSearchParams(window.location.search);
    expect(params.has("q")).toBe(false);
    expect(params.get("status")).toBe("pending");
  });

  it("falls back to 'all' for a status it does not know", () => {
    window.history.replaceState(null, "", "/members?status=hacked");
    render(<Members />);
    expect(screen.getByText("มานะ")).toBeTruthy();
    expect(screen.getByText("สมชาย ใจดี")).toBeTruthy();
  });

  it("offers 'clear filters' when nothing matches", () => {
    vi.useFakeTimers();
    try {
      render(<Members />);
      fireEvent.change(box(), { target: { value: "ไม่มี" } });
      act(() => vi.advanceTimersByTime(250));
    } finally {
      vi.useRealTimers();
    }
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
