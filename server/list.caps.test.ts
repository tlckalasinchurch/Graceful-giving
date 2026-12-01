import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { LIST_CAPS, mayBeCut } from "@shared/listCaps";

/**
 * The browser tells a person that a list may be cut at LIST_CAPS. These
 * numbers must be the ones the server accepts, or the notice would be wrong.
 */
type User = NonNullable<TrpcContext["user"]>;
const admin: User = {
  id: 1,
  openId: "admin",
  email: "a@example.com",
  name: "Admin",
  loginMethod: "manus",
  role: "admin",
  churchRole: "SUPER_ADMIN",
  churchRoles: "SUPER_ADMIN",
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};
const caller = appRouter.createCaller({
  user: admin,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: { clearCookie: () => undefined } as TrpcContext["res"],
});

/** True when the input passes validation (a later error is not a validation error). */
async function passesValidation(call: () => Promise<unknown>) {
  try {
    await call();
    return true;
  } catch (e) {
    return (e as { code?: string }).code !== "BAD_REQUEST";
  }
}

describe("list limits", () => {
  it("are the values the lists were built with", () => {
    expect(LIST_CAPS).toEqual({
      members: 500,
      countingSessions: 52,
      withdrawalRequests: 50,
      notifications: 50,
      lineSlips: 100,
      memberGiving: 500,
    });
  });

  it("slip list: the browser asks for the limit and the server accepts it, but no more", async () => {
    expect(
      await passesValidation(() =>
        caller.givingInbox.list({ limit: LIST_CAPS.lineSlips })
      )
    ).toBe(true);
    expect(
      await passesValidation(() =>
        caller.givingInbox.list({ limit: LIST_CAPS.lineSlips + 1 })
      )
    ).toBe(false);
  });

  it("member giving: the server accepts the limit the page asks for", async () => {
    expect(
      await passesValidation(() =>
        caller.offerings.list({ limit: LIST_CAPS.memberGiving })
      )
    ).toBe(true);
  });

  it("mayBeCut is true from the limit upward and false below it", () => {
    expect(mayBeCut(49, 50)).toBe(false);
    expect(mayBeCut(50, 50)).toBe(true);
    expect(mayBeCut(51, 50)).toBe(true);
    expect(mayBeCut(0, 50)).toBe(false);
  });
});
