import React, { useMemo, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { useLedgerUrlState } from "@/hooks/useLedgerUrlState";
import { LEDGER_PAGE_SIZES } from "@shared/ledgerPaging";
import { TRANSACTIONS_URL_SPEC } from "@/lib/ledgerSpecs";
import { Link, useLocation } from "wouter";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  ErrorState,
  EmptyState,
  FilterBar,
  LedgerPagination,
  LoadingSkeleton,
  MoneyDisplay,
  StatusBadge,
} from "@/components/common/CommonUI";
import {
  Download,
  Plus,
  HandCoins,
  CreditCard,
  Wallet,
  Calendar,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { formToast } from "@/lib/formFeedback";
import { formatThaiDate } from "@/lib/format";
import { saveCsvFile } from "@/lib/csvDownload";
import { csvExportErrorMessage, friendlyErrorMessage } from "@/lib/errors";
import {
  expenseCategoryLabel,
  offeringCategoryLabel,
} from "@shared/categories";
import { useAuth } from "@/_core/hooks/useAuth";
import { canManageFinance } from "@shared/roles";
import {
  getPeriodDateRange,
  LEDGER_PERIOD_OPTIONS,
  type LedgerPeriod,
} from "@/lib/datePeriod";

const TOAST_KEY = "transactions-list";

type TransactionItem = RouterOutputs["transactions"]["paged"]["items"][number];

export default function Transactions() {
  const utils = trpc.useUtils();
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const canCreate = canManageFinance(user);
  const [isExporting, setIsExporting] = useState(false);

  // Search, filters, page size and cursor live in the URL (see the hook).
  const {
    search,
    searchTerm,
    setSearchTerm,
    searchPending,
    filters,
    size,
    cursor: activeCursor,
    pageIndex,
    hasPrev,
    isFiltered,
    setFilter,
    setSize,
    clearFilters,
    nextPage,
    prevPage,
    firstPage,
  } = useLedgerUrlState(TRANSACTIONS_URL_SPEC);
  const typeFilter = filters.type;
  const fundFilter = filters.fund;
  const periodFilter = filters.period as LedgerPeriod;

  const periodRange = useMemo(
    () => getPeriodDateRange(periodFilter),
    [periodFilter]
  );

  const selectedFundId = fundFilter !== "all" ? Number(fundFilter) : undefined;

  const handlePeriodChange = (p: LedgerPeriod) => setFilter("period", p);
  const handleTypeChange = (t: string) => setFilter("type", t);
  const handleFundChange = (f: string) => setFilter("fund", f);

  const { data: accountsData } = trpc.finance.accounts.useQuery(undefined, {
    retry: false,
    staleTime: 60_000,
  });

  // 1. Complete Server-Side Aggregation (Sums & Counts across full DB)
  const {
    data: summaryData,
    isLoading: loadingSummary,
    isError: isSummaryError,
    isPlaceholderData: summaryIsPlaceholder,
    error: summaryError,
  } = trpc.transactions.summary.useQuery(
    {
      fromDate: periodRange.fromDate,
      toDate: periodRange.toDate,
      fundId: selectedFundId,
      type: typeFilter as any,
      search: search || undefined,
    },
    { retry: false, placeholderData: keepPreviousData }
  );

  // 2. Server-side Cursor Paginated Transactions
  const {
    data: pagedData,
    isLoading: loadingPaged,
    isError: isPagedError,
    isPlaceholderData: pagedIsPlaceholder,
    error: pagedError,
    refetch,
  } = trpc.transactions.paged.useQuery(
    {
      limit: size,
      // The spec for this page makes every cursor carry its `type`.
      cursor:
        (activeCursor as {
          date: Date;
          id: number;
          type: "income" | "expense";
        } | null) ?? undefined,
      fromDate: periodRange.fromDate,
      toDate: periodRange.toDate,
      fundId: selectedFundId,
      type: typeFilter as any,
      search: search || undefined,
    },
    { retry: false, placeholderData: keepPreviousData }
  );

  // A figure is shown only when it belongs to the filters on screen. While a
  // new filter loads, the old rows stay (dimmed) but the totals show a dash.
  const summaryReady =
    summaryData !== undefined && !summaryIsPlaceholder && !isSummaryError;
  const isUpdating = pagedIsPlaceholder || summaryIsPlaceholder;
  const totalIncome = summaryReady ? summaryData.totalIncome : null;
  const totalExpense = summaryReady ? summaryData.totalExpense : null;
  const netTotal = summaryReady ? summaryData.netTotal : null;
  // Pagination keeps the last known count while updating (buttons are off).
  const totalCount = summaryData?.totalCount ?? 0;
  const filterTotalCount = summaryReady ? summaryData.totalCount : undefined;
  const incomeCount = summaryReady ? summaryData.incomeCount : null;
  const expenseCount = summaryReady ? summaryData.expenseCount : null;

  const transactions = pagedData?.items ?? [];
  const hasMore = pagedData?.hasMore ?? false;

  // 3. Complete Server-Side CSV Export
  const handleExport = async () => {
    try {
      setIsExporting(true);
      const res = await utils.transactions.exportCsv.fetch({
        fromDate: periodRange.fromDate,
        toDate: periodRange.toDate,
        fundId: selectedFundId,
        type: typeFilter as any,
        search: search || undefined,
      });
      if (res.rowCount === 0) {
        toast.info("ไม่มีรายการที่ตรงกับเงื่อนไข จึงไม่มีข้อมูลให้ส่งออก");
        return;
      }
      saveCsvFile(
        res.csv,
        `transactions-${periodFilter}-${new Date().toISOString().slice(0, 10)}.csv`
      );
      formToast.success(
        TOAST_KEY,
        `ส่งออกข้อมูลครบถ้วนแล้ว (${res.rowCount} รายการ)`
      );
    } catch (err) {
      formToast.error(TOAST_KEY, "ส่งออกข้อมูลไม่สำเร็จ", {
        description: csvExportErrorMessage(err),
      });
    } finally {
      setIsExporting(false);
    }
  };

  const feedByDay = useMemo(() => {
    const days: { label: string; items: TransactionItem[] }[] = [];
    for (const tx of transactions) {
      const label = formatThaiDate(tx.date);
      const last = days[days.length - 1];
      if (last && last.label === label) last.items.push(tx);
      else days.push({ label, items: [tx] });
    }
    return days;
  }, [transactions]);

  const isLoading = loadingSummary || loadingPaged;
  const isError = isSummaryError || isPagedError;

  return (
    <AppLayout
      activeRoute="/transactions"
      title="รายการธุรกรรม"
      subtitle="บันทึกการรับถวายและค่าใช้จ่ายทั้งหมดของคริสตจักร"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExport}
            disabled={isExporting || searchPending}
            aria-label="ส่งออก CSV"
            className="btn-secondary min-h-11 px-3.5 text-sm disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {isExporting ? (
              <Loader2
                className="size-4 animate-spin text-ink"
                aria-hidden="true"
              />
            ) : (
              <Download className="size-4 text-ink" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isExporting ? "กำลังส่งออก…" : "ส่งออก CSV"}
            </span>
          </button>
          {canCreate && (
            <>
              <button
                onClick={() => setLocation("/expenses/new")}
                className="btn-secondary flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>บันทึกรายจ่าย</span>
              </button>
              <button
                onClick={() => setLocation("/offerings/new")}
                className="btn-primary flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-medium"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>บันทึกการถวาย</span>
              </button>
            </>
          )}
        </div>
      }
    >
      {/* Eyebrow + Period & Fund Scope Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-ink-2">
            สมุดรายการ · การเงิน
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="กรองตามช่วงเวลา"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-surface p-1"
          >
            <Calendar
              className="ml-2 size-3.5 text-brand shrink-0"
              aria-hidden="true"
            />
            {LEDGER_PERIOD_OPTIONS.map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePeriodChange(opt.id)}
                aria-pressed={periodFilter === opt.id}
                className={`min-h-9 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  periodFilter === opt.id
                    ? "bg-accent text-accent-foreground border border-brand/40"
                    : "text-ink-2 hover:bg-paper-2"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <select
            aria-label="กรองตามกองทุน"
            value={fundFilter}
            onChange={e => handleFundChange(e.target.value)}
            className="neo-input min-h-11 w-auto px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">ทุกกองทุน</option>
            {(accountsData ?? []).map(a => (
              <option key={a.id} value={String(a.id)}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 1. Summary KPI cards — scoped to the exact same period & filter */}
      <section
        aria-label="สรุปรายการที่เลือก"
        className="grid gap-4 sm:grid-cols-3"
      >
        {[
          {
            label: `รายรับ (${periodRange.label})`,
            amount: totalIncome,
            type: "income" as const,
            note:
              incomeCount === null
                ? "—"
                : `${incomeCount.toLocaleString()} รายการ`,
            tone: "income",
          },
          {
            label: `รายจ่าย (${periodRange.label})`,
            amount: totalExpense,
            type: "expense" as const,
            note:
              expenseCount === null
                ? "—"
                : `${expenseCount.toLocaleString()} รายการ`,
            tone: "expense",
          },
          {
            label: `ดุลสุทธิ (${periodRange.label})`,
            amount: netTotal,
            type: "neutral" as const,
            note: "รายรับหักรายจ่ายในช่วงเวลาที่เลือก",
            tone: "neutral",
          },
        ].map(c => (
          <div key={c.label} className="bento-card p-5 sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-ink-3">{c.label}</p>
                <p className="text-xs font-medium text-ink-3 mt-0.5">
                  {c.note}
                </p>
              </div>
              <div
                className={`size-9 shrink-0 rounded-lg border border-line flex items-center justify-center ${
                  c.tone === "income"
                    ? "bg-tile-mint text-tile-mint-ink"
                    : c.tone === "expense"
                      ? "bg-tile-peach text-tile-peach-ink"
                      : "bg-accent text-accent-foreground"
                }`}
              >
                {c.tone === "income" ? (
                  <HandCoins className="size-4" aria-hidden="true" />
                ) : c.tone === "expense" ? (
                  <CreditCard className="size-4" aria-hidden="true" />
                ) : (
                  <Wallet className="size-4" aria-hidden="true" />
                )}
              </div>
            </div>
            <MoneyDisplay
              amount={c.amount}
              type={c.type}
              size="xl"
              className="mt-2 block"
            />
          </div>
        ))}
      </section>

      {/* 2. Filter Bar */}
      <div className="bento-card-static p-4 md:p-5">
        <FilterBar
          searchPlaceholder="ค้นหารายการ, ชื่อผู้ถวาย, ผู้รับเงิน, กองทุน หรือเลขอ้างอิง…"
          searchValue={searchTerm}
          onSearchChange={setSearchTerm}
          filters={[
            { id: "all", label: "ทั้งหมด", count: filterTotalCount },
            {
              id: "income",
              label: "รายรับ (ถวาย)",
              count: incomeCount ?? undefined,
            },
            {
              id: "expense",
              label: "รายจ่าย",
              count: expenseCount ?? undefined,
            },
          ]}
          activeFilter={typeFilter}
          onFilterChange={handleTypeChange}
        />
      </div>

      {/* 3. Transaction List & Table */}
      {isLoading ? (
        <LoadingSkeleton count={5} />
      ) : isError ? (
        <ErrorState
          title="โหลดรายการธุรกรรมไม่สำเร็จ"
          description={friendlyErrorMessage(pagedError ?? summaryError)}
          onRetry={() => {
            // A cursor the server refused cannot be retried: start at page 1.
            if (activeCursor) firstPage();
            else void refetch();
          }}
        />
      ) : transactions.length === 0 ? (
        <EmptyState
          title="ไม่พบรายการธุรกรรม"
          description="ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา ลองเปลี่ยนช่วงเวลา คำค้นหา หรือเลือกหมวดหมู่อื่น"
          actionText={canCreate ? "บันทึกการถวายใหม่" : undefined}
          onAction={canCreate ? () => setLocation("/offerings/new") : undefined}
          secondaryActionText={isFiltered ? "ล้างตัวกรอง" : undefined}
          onSecondaryAction={isFiltered ? clearFilters : undefined}
        />
      ) : (
        <div
          // `overflow-clip` rounds the corners like `overflow-hidden`, but it does not
          // make a scroll container, so the table header can stick to the page.
          className={`bento-card-static overflow-clip transition-opacity ${isUpdating ? "opacity-60" : ""}`}
          aria-busy={isUpdating}
        >
          {/* DESKTOP TABLE VIEW (Hidden on Mobile) */}
          <div className="hidden md:block relative overflow-x-auto xl:overflow-x-clip">
            <table className="w-full text-left text-xs sm:text-sm">
              <caption className="sr-only">
                รายการธุรกรรมรับถวายและรายจ่ายของคริสตจักร
              </caption>
              <thead className="border-b border-line bg-paper-2 text-xs font-semibold text-ink xl:sticky xl:top-0 xl:z-10">
                <tr>
                  <th scope="col" className="p-4">
                    วันที่
                  </th>
                  <th scope="col" className="p-4">
                    รายการ / ผู้ถวาย-ผู้รับเงิน
                  </th>
                  <th scope="col" className="p-4">
                    ประเภท
                  </th>
                  <th scope="col" className="p-4">
                    กองทุน
                  </th>
                  <th scope="col" className="p-4 text-right">
                    จำนวนเงิน
                  </th>
                  <th scope="col" className="p-4 text-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {transactions.map(tx => (
                  <tr
                    key={tx.id}
                    className="transition-colors hover:bg-paper-2"
                  >
                    <td className="p-4 text-ink-2 font-medium whitespace-nowrap">
                      {formatThaiDate(tx.date)}
                    </td>
                    {/* `w-full max-w-0` lets this column take the room that is
                        left and cut a long name with "…" instead of growing. */}
                    <th
                      scope="row"
                      className="w-full max-w-0 p-4 text-left font-medium text-ink"
                    >
                      <Link
                        href={`/transactions/${tx.id}`}
                        title={tx.title}
                        className="block truncate rounded-md underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                      >
                        {tx.title}
                      </Link>
                      {tx.donorOrPayee && (
                        <p
                          title={tx.donorOrPayee}
                          className="mt-0.5 truncate text-xs font-medium text-ink-3"
                        >
                          {tx.donorOrPayee}
                          {tx.reference && tx.reference !== "-"
                            ? ` · #${tx.reference}`
                            : ""}
                        </p>
                      )}
                    </th>
                    <td className="p-4 text-ink-2 font-medium">
                      {tx.categoryLabel}
                    </td>
                    <td className="p-4 text-ink-2 font-medium">
                      <div
                        className="max-w-[12rem] truncate"
                        title={tx.fundName}
                      >
                        {tx.fundName}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <MoneyDisplay
                        amount={tx.amount}
                        type={tx.type}
                        size="base"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <StatusBadge status={tx.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* MOBILE FEED (grouped by day) */}
          <div className="md:hidden">
            {feedByDay.map(day => (
              <section key={day.label} aria-label={day.label}>
                <h3 className="sticky top-0 z-10 border-y border-line bg-paper-2 px-4 py-2 text-xs font-semibold text-ink-2">
                  {day.label}
                </h3>
                <ul className="divide-y divide-line">
                  {day.items.map(tx => (
                    <li key={tx.id}>
                      <Link
                        href={`/transactions/${tx.id}`}
                        aria-label={`ดูรายละเอียด ${tx.title} วันที่ ${day.label} จำนวนเงิน ${tx.amount} บาท`}
                        className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 active:bg-paper-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                      >
                        <div className="flex min-w-0 items-center">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">
                              {tx.title}
                            </p>
                            <p className="truncate text-xs font-medium text-ink-2 pt-0.5">
                              {tx.donorOrPayee ? `${tx.donorOrPayee} · ` : ""}
                              {tx.categoryLabel} · {tx.fundName}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 space-y-1 text-right">
                          <MoneyDisplay
                            amount={tx.amount}
                            type={tx.type}
                            size="base"
                          />
                          <div>
                            <StatusBadge status={tx.status} />
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <LedgerPagination
            pageIndex={pageIndex}
            totalCount={totalCount}
            hasPrev={hasPrev}
            hasNext={hasMore}
            loading={isUpdating}
            pageSize={size}
            pageSizes={LEDGER_PAGE_SIZES}
            onPageSizeChange={setSize}
            onPrev={prevPage}
            onNext={() => nextPage(pagedData?.nextCursor)}
            className="border-t border-line bg-paper-2 p-4"
          />
        </div>
      )}
    </AppLayout>
  );
}
