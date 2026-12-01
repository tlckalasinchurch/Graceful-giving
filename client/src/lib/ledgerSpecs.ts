import {
  EXPENSE_CATEGORY_IDS,
  OFFERING_CATEGORY_IDS,
} from "@shared/categories";
import { LEDGER_PERIOD_OPTIONS } from "@/lib/datePeriod";
import {
  acceptsFundId,
  acceptsOneOf,
  assertSpec,
  type LedgerUrlSpec,
} from "@/lib/ledgerUrl";

/**
 * What each list page keeps in its URL. A value outside these lists falls
 * back to its default, so a hand-edited URL cannot reach a query.
 */

const period = {
  default: "all",
  accepts: acceptsOneOf(LEDGER_PERIOD_OPTIONS.map(o => o.id)),
};
const fund = { default: "all", accepts: acceptsFundId };

// The search can be a person's name (a donor, a payee, a member), so no list
// page puts it in the URL (`searchInUrl: false`). An address ends up in
// browser history, shared links and request logs.
export const TRANSACTIONS_URL_SPEC: LedgerUrlSpec = {
  paged: true,
  searchInUrl: false,
  cursorHasType: true,
  filters: {
    type: {
      default: "all",
      accepts: acceptsOneOf(["all", "income", "expense"]),
    },
    fund,
    period,
  },
};

export const OFFERINGS_URL_SPEC: LedgerUrlSpec = {
  paged: true,
  searchInUrl: false,
  filters: {
    category: {
      default: "all",
      accepts: acceptsOneOf(["all", ...OFFERING_CATEGORY_IDS]),
    },
    period,
  },
};

export const EXPENSES_URL_SPEC: LedgerUrlSpec = {
  paged: true,
  searchInUrl: false,
  filters: {
    category: {
      default: "all",
      accepts: acceptsOneOf(["all", ...EXPENSE_CATEGORY_IDS]),
    },
    period,
  },
};

export const MEMBERS_URL_SPEC: LedgerUrlSpec = {
  paged: false,
  searchInUrl: false,
  filters: {
    status: {
      default: "all",
      accepts: acceptsOneOf(["all", "active", "pending", "inactive"]),
    },
  },
};

export const COUNTING_URL_SPEC: LedgerUrlSpec = {
  paged: false,
  searchInUrl: false,
  filters: {
    tab: {
      default: "all",
      accepts: acceptsOneOf(["all", "pending", "completed"]),
    },
  },
};

/** The statement of one fund: the fund comes from the route, not the URL query. */
export const FUND_DETAIL_URL_SPEC: LedgerUrlSpec = {
  paged: true,
  cursorHasType: true,
  filters: {},
};

for (const spec of [
  TRANSACTIONS_URL_SPEC,
  OFFERINGS_URL_SPEC,
  EXPENSES_URL_SPEC,
  FUND_DETAIL_URL_SPEC,
  MEMBERS_URL_SPEC,
  COUNTING_URL_SPEC,
]) {
  assertSpec(spec);
}
