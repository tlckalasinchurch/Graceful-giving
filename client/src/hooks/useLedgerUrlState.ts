import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { normalisePageSize } from "@shared/ledgerPaging";
import {
  buildLedgerSearch,
  defaultFilters,
  parseLedgerUrl,
  sanitiseSearch,
  type LedgerCursorValue,
  type LedgerUrlSpec,
} from "@/lib/ledgerUrl";

/** Wait this long after the last key before the search reaches the URL. */
export const SEARCH_DEBOUNCE_MS = 250;

/** What a list page leaves in `history.state` so Back and Prev agree. */
type PageMark = { lp?: number; deep?: boolean } | null;

/**
 * Keeps a list page's search, filters, page size and cursor in the URL.
 *
 * - Refresh restores the same view. Back and Forward walk through the views.
 * - A change of search, filter or page size drops the cursor in the same
 *   step, so the server never gets a cursor made for other filters.
 * - A cursor in the URL is checked. A bad or foreign cursor is removed and
 *   the first page loads.
 * - Typing updates the input at once. The URL (and so the query) follows
 *   after `SEARCH_DEBOUNCE_MS`. Typing replaces the history entry, so Back
 *   does not step through each letter.
 */
export function useLedgerUrlState(spec: LedgerUrlSpec, scope = "") {
  const search = useSearch();
  const [path, navigate] = useLocation();
  const state = useMemo(
    () => parseLedgerUrl(search, spec, scope),
    [search, spec, scope]
  );

  const mark: PageMark =
    typeof window === "undefined"
      ? null
      : ((window.history.state as PageMark) ?? null);
  const relativePage = mark?.lp ?? 0;
  const deepLinked = state.cursor !== null && (mark?.deep ?? true);
  /** 0-based page number. `null` when the person arrived on a later page. */
  const pageIndex: number | null =
    state.cursor === null ? 0 : deepLinked ? null : relativePage;

  const go = useCallback(
    (
      patch: Partial<{
        q: string;
        filters: Record<string, string>;
        size: number;
        cursor: LedgerCursorValue | null;
      }>,
      options?: { replace?: boolean; state?: PageMark }
    ) => {
      const qs = buildLedgerSearch(
        spec,
        {
          q: state.q,
          filters: state.filters,
          size: state.size,
          cursor: null,
          ...patch,
        },
        scope
      );
      const target = qs ? `${path}?${qs}` : path;
      const current = search ? `${path}?${search}` : path;
      if (target === current) return;
      navigate(target, {
        replace: options?.replace,
        state: options?.state ?? null,
      });
    },
    [spec, state, path, search, navigate, scope]
  );
  const goRef = useRef(go);
  goRef.current = go;

  // A cursor that failed the checks is removed from the URL.
  useEffect(() => {
    if (state.cursorRejected)
      goRef.current({ cursor: null }, { replace: true });
  }, [state.cursorRejected, search]);

  // ── Search box ──────────────────────────────────────────────────────────
  const [searchTerm, setTerm] = useState(state.q);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urlQuery = useRef(state.q);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  // Back, Forward or "clear filters" changed the search in the URL.
  useEffect(() => {
    if (state.q !== urlQuery.current) {
      urlQuery.current = state.q;
      clearTimer();
      setTerm(state.q);
    }
  }, [state.q]);

  useEffect(() => clearTimer, []);

  const commitQuery = useCallback((value: string) => {
    const q = sanitiseSearch(value);
    if (q === urlQuery.current) return;
    urlQuery.current = q;
    goRef.current({ q, cursor: null }, { replace: true });
  }, []);

  const setSearchTerm = useCallback(
    (value: string) => {
      setTerm(value);
      clearTimer();
      if (sanitiseSearch(value) === "") {
        commitQuery(value); // clearing the box applies at once
      } else {
        timer.current = setTimeout(
          () => commitQuery(value),
          SEARCH_DEBOUNCE_MS
        );
      }
    },
    [commitQuery]
  );

  // ── Filters, size, pages ────────────────────────────────────────────────
  const setFilter = useCallback(
    (name: string, value: string) => {
      const f = spec.filters[name];
      if (!f || !f.accepts(value)) return;
      go({ filters: { ...state.filters, [name]: value }, cursor: null });
    },
    [spec, state.filters, go]
  );

  const setSize = useCallback(
    (size: number) => go({ size: normalisePageSize(size), cursor: null }),
    [go]
  );

  const clearFilters = useCallback(() => {
    clearTimer();
    urlQuery.current = "";
    setTerm("");
    go({ q: "", filters: defaultFilters(spec), cursor: null });
  }, [go, spec]);

  const nextPage = useCallback(
    (cursor: LedgerCursorValue | null | undefined) => {
      if (!cursor) return;
      go(
        { cursor },
        {
          state: {
            lp: (state.cursor ? relativePage : 0) + 1,
            deep: state.cursor ? deepLinked : false,
          },
        }
      );
    },
    [go, state.cursor, relativePage, deepLinked]
  );

  const firstPage = useCallback(() => go({ cursor: null }), [go]);

  const prevPage = useCallback(() => {
    if (!state.cursor) return;
    // We pushed the page we came from, so Back returns to it. If the person
    // arrived on this page by URL there is nothing to go back to: show page 1.
    if (relativePage > 0) window.history.back();
    else go({ cursor: null });
  }, [go, state.cursor, relativePage]);

  const isFiltered =
    state.q !== "" ||
    Object.entries(spec.filters).some(
      ([name, f]) => state.filters[name] !== f.default
    );

  return {
    /** Search text that the query uses (the URL value). */
    search: state.q,
    /** What the input shows. */
    searchTerm,
    setSearchTerm,
    /** True while typed text has not reached the URL yet. */
    searchPending: sanitiseSearch(searchTerm) !== state.q,
    filters: state.filters,
    size: state.size,
    cursor: state.cursor,
    pageIndex,
    hasPrev: state.cursor !== null,
    isFiltered,
    setFilter,
    setSize,
    clearFilters,
    nextPage,
    prevPage,
    firstPage,
  };
}
