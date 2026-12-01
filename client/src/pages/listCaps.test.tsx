import { render, screen, within } from "@testing-library/react";
import { Route } from "wouter";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LIST_CAPS } from "@shared/listCaps";
import Approvals from "./Approvals";
import Counting from "./Counting";
import GivingInbox from "./GivingInbox";
import MemberDetail from "./MemberDetail";
import Members from "./Members";
import Notifications from "./Notifications";

/**
 * A list that was cut at its limit says so (audit F-11, F-05). It says
 * nothing for a shorter list. The limits are the server's own numbers.
 */
const results = vi.hoisted(() => ({}) as Record<string, unknown>);

vi.mock("@/lib/trpc", () => {
  const chain = (): any =>
    new Proxy(function () {}, {
      get: () => chain(),
      apply: () => Promise.resolve(),
    });
  const mutation = {
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    reset: vi.fn(),
  };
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
    user: {
      id: 1,
      role: "admin",
      churchRole: "SUPER_ADMIN",
      isBankSigner: true,
    },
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

const day = "2026-11-01T00:00:00.000Z";
const rows = <T,>(n: number, make: (i: number) => T) =>
  Array.from({ length: n }, (_, i) => make(i + 1));

const member = (i: number) => ({
  id: i,
  name: `สมาชิก ${i}`,
  status: "active",
  envelopeNo: null,
  phone: null,
  email: null,
});
const session = (i: number) => ({
  id: i,
  serviceDate: day,
  serviceRound: 1,
  status: "posted",
  notes: null,
  varianceNote: null,
  createdAt: day,
});
// The shape of listWithdrawalRequests: the request columns, plus these.
const withdrawal = (i: number) => ({
  id: i,
  status: "pending",
  amount: "100.00",
  purpose: "ค่าไฟ",
  fundId: 1,
  createdAt: day,
  requestedBy: 2,
  requesterName: "ผู้ขอ",
  signatures: [],
  approval: { outcome: "pending", approvals: 0, required: 2, missing: [] },
});
const notification = (i: number) => ({
  id: i,
  title: `แจ้งเตือน ${i}`,
  description: "",
  link: null,
  readAt: null,
  createdAt: day,
});
const slip = (i: number) => ({
  id: i,
  status: "pending",
  createdAt: day,
  lineDisplayName: `ผู้โอน ${i}`,
  extractedSenderName: null,
  matchedMemberName: null,
  typedDonorName: null,
  submittedByName: null,
  extractedRef: null,
  extractedAmount: "100.00",
  declaredAmount: null,
  signedImageUrl: "",
  aiData: null,
});
const giving = (i: number) => ({
  id: i,
  amount: "10.00",
  category: "tithe",
  receiptDate: day,
  method: "cash",
  fundId: null,
  reference: null,
  notes: null,
  donorName: "ผู้ถวาย",
});

const notice = () => screen.queryAllByRole("status");
const hasNotice = (re: RegExp) =>
  notice().some(n => re.test(n.textContent ?? ""));

beforeEach(() => {
  for (const k of Object.keys(results)) delete results[k];
  results["finance.accounts"] = [];
  window.history.replaceState(null, "", "/");
});

describe("the limits are the server's numbers", () => {
  it("keeps the values the lists were built with", () => {
    expect(LIST_CAPS).toEqual({
      members: 500,
      countingSessions: 52,
      withdrawalRequests: 50,
      notifications: 50,
      lineSlips: 100,
      memberGiving: 500,
    });
  });
});

type ListCase = [
  name: string,
  Page: React.ComponentType,
  key: string,
  make: (i: number) => object,
  cap: number,
  text: RegExp,
];
const listCases: ListCase[] = [
  [
    "Members",
    Members,
    "members.list",
    member,
    LIST_CAPS.members,
    /สมาชิก 500 คนแรกตามลำดับชื่อ/,
  ],
  [
    "Counting",
    Counting,
    "counting.list",
    session,
    LIST_CAPS.countingSessions,
    /52 รอบล่าสุด/,
  ],
  [
    "Notifications",
    Notifications,
    "notifications.list",
    notification,
    LIST_CAPS.notifications,
    /50 การแจ้งเตือนล่าสุด/,
  ],
  [
    "Approvals",
    Approvals,
    "withdrawals.list",
    withdrawal,
    LIST_CAPS.withdrawalRequests,
    /50 คำขอล่าสุด/,
  ],
];

describe.each(listCases)("%s", (_name, Page, key, make, cap, text) => {
  it("says nothing for a list shorter than the limit", () => {
    results[key] = rows(cap - 1, make);
    render(<Page />);
    expect(hasNotice(text)).toBe(false);
  });

  it("says the list may be cut when it holds exactly the limit", () => {
    results[key] = rows(cap, make);
    render(<Page />);
    expect(hasNotice(text)).toBe(true);
  });

  it("says nothing for an empty list", () => {
    results[key] = [];
    render(<Page />);
    expect(hasNotice(text)).toBe(false);
  });
});

describe("Approvals tab counts", () => {
  it("shows the exact number when the list is short", () => {
    results["withdrawals.list"] = rows(3, withdrawal);
    render(<Approvals />);
    expect(screen.getByText("รอดำเนินการ (3)")).toBeTruthy();
    expect(screen.queryByText(/\+\)/)).toBeNull();
  });

  it("shows 'N+' on every tab when the list may be cut", () => {
    results["withdrawals.list"] = rows(
      LIST_CAPS.withdrawalRequests,
      withdrawal
    );
    render(<Approvals />);
    expect(screen.getByText("รอดำเนินการ (50+)")).toBeTruthy();
    expect(screen.getByText("อนุมัติแล้ว (0+)")).toBeTruthy();
  });
});

describe("GivingInbox", () => {
  const text = /100 สลิปล่าสุด/;
  it("says nothing below the limit", () => {
    results["givingInbox.list"] = rows(LIST_CAPS.lineSlips - 1, slip);
    render(<GivingInbox />);
    expect(hasNotice(text)).toBe(false);
  });
  it("says the list may be cut at the limit", () => {
    results["givingInbox.list"] = rows(LIST_CAPS.lineSlips, slip);
    render(<GivingInbox />);
    expect(hasNotice(text)).toBe(true);
  });
});

describe("MemberDetail giving history", () => {
  const open = () => {
    window.history.replaceState(null, "", "/members/5");
    return render(
      <Route path="/members/:id">
        <MemberDetail />
      </Route>
    );
  };
  beforeEach(() => {
    results["members.getById"] = {
      id: 5,
      name: "สมาชิก 5",
      status: "active",
      envelopeNo: null,
      phone: null,
      email: null,
      notes: null,
    };
  });

  it("keeps the label 'ยอดถวายสะสม' when the list is complete", () => {
    results["offerings.list"] = rows(LIST_CAPS.memberGiving - 1, giving);
    open();
    expect(screen.getByText("ยอดถวายสะสม")).toBeTruthy();
    expect(hasNotice(/รายการถวายล่าสุด/)).toBe(false);
  });

  it("does not call a partial sum the total when the list may be cut", () => {
    results["offerings.list"] = rows(LIST_CAPS.memberGiving, giving);
    open();
    expect(screen.queryByText("ยอดถวายสะสม")).toBeNull();
    expect(screen.getByText("ยอดจาก 500 รายการล่าสุด")).toBeTruthy();
    expect(hasNotice(/ยอดด้านบนไม่รวม/)).toBe(true);
  });
});
