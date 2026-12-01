/**
 * How many rows each list returns at most. These are the limits the server
 * applies. The browser uses the same numbers to tell a person when a list may
 * have been cut. Changing a number here changes what the server returns.
 *
 * Each list is cut at the end of its own order:
 * - members: the first 500 by name
 * - counting rounds, withdrawal requests, notifications, slips, a member's
 *   giving: the newest rows
 */
export const LIST_CAPS = {
  members: 500,
  countingSessions: 52,
  withdrawalRequests: 50,
  notifications: 50,
  lineSlips: 100,
  memberGiving: 500,
} as const;

/**
 * A list with this many rows may have been cut. It may also hold exactly this
 * many rows. The browser cannot tell the two apart.
 */
export function mayBeCut(rowCount: number, cap: number): boolean {
  return rowCount >= cap;
}
