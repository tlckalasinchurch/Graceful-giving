import React, { useMemo, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { useLedgerUrlState } from "@/hooks/useLedgerUrlState";
import { LEDGER_PAGE_SIZES } from "@shared/ledgerPaging";
import { EXPENSES_URL_SPEC } from "@/lib/ledgerSpecs";
import { Link, useLocation } from "wouter";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  EmptyState,
  ErrorState,
  FilterBar,
  LedgerPagination,
  LoadingSkeleton,
  MoneyDisplay,
  StatusBadge,
} from "@/components/common/CommonUI";
import { formatThaiDate } from "@/lib/format";
import { saveCsvFile } from "@/lib/csvDownload";
import { csvExportErrorMessage, friendlyErrorMessage } from "@/lib/errors";
import {
  Calendar,
  Download,
  Loader2,
  Plus,
  Receipt,
  TrendingDown,
  Building,
  Zap,
  Users,
  Cross,
  GraduationCap,
  HeartHandshake,
  Paperclip,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import { formToast } from "@/lib/formFeedback";
import { EXPENSE_CATEGORIES, expenseCategoryLabel } from "@shared/categories";
import {
  VoucherModal,
  type VoucherData,
} from "@/components/finance/VoucherModal";
import { ReceiptPreviewModal } from "@/components/finance/ReceiptPreviewModal";
import { useAuth } from "@/_core/hooks/useAuth";
import { canManageFinance } from "@shared/roles";
import {
  getPeriodDateRange,
  LEDGER_PERIOD_OPTIONS,
  type LedgerPeriod,
} from "@/lib/datePeriod";

const TOAST_KEY = "expenses-list";

type ExpenseItem = RouterOutputs["expenses"]["paged"]["items"][number];

export default function Expenses() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const canCreate = canManageFinance(user);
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
  } = useLedgerUrlState(EXPENSES_URL_SPEC);
  const categoryFilter = filters.category;
  const setCategoryFilter = (id: string) => setFilter("category", id);
  const periodFilter = filters.period as LedgerPeriod;
  const setPeriodFilter = (id: LedgerPeriod) => setFilter("period", id);
  const [selectedVoucher, setSelectedVoucher] = useState<VoucherData | null>(
    null
  );
  const [previewReceipt, setPreviewReceipt] = useState<{
    url: string;
    ref: string;
    title: string;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const periodRange = useMemo(
    () => getPeriodDateRange(periodFilter),
    [periodFilter]
  );

  const fundsQuery = trpc.finance.accounts.useQuery(undefined, {
    retry: false,
  });
  const funds = fundsQuery.data ?? [];
  const fundName = (id: number | null) =>
    funds.find(f => f.id === id)?.name ?? "ไม่ระบุกองทุน";

  // 1. Server-side Summary Aggregates (Entire filtered dataset via PostgreSQL)
  const {
    data: summaryData,
    isLoading: loadingSummary,
    isError: isSummaryError,
    isPlaceholderData: summaryIsPlaceholder,
    error: summaryError,
  } = trpc.expenses.summary.useQuery(
    {
      fromDate: periodRange.fromDate,
      toDate: periodRange.toDate,
      category: categoryFilter !== "all" ? (categoryFilter as any) : undefined,
      search: search || undefined,
    },
    { retry: false, placeholderData: keepPreviousData }
  );

  // 2. Server-side Cursor Paginated Expenses
  const {
    data: pagedData,
    isLoading: loadingPaged,
    isError: isPagedError,
    isPlaceholderData: pagedIsPlaceholder,
    error: pagedError,
    refetch,
  } = trpc.expenses.paged.useQuery(
    {
      limit: size,
      cursor: activeCursor ?? undefined,
      fromDate: periodRange.fromDate,
      toDate: periodRange.toDate,
      category: categoryFilter !== "all" ? (categoryFilter as any) : undefined,
      search: search || undefined,
    },
    { retry: false, placeholderData: keepPreviousData }
  );

  // A figure is shown only when it belongs to the filters on screen. While a
  // new filter loads, the old rows stay (dimmed) but the totals show a dash.
  const summaryReady =
    summaryData !== undefined && !summaryIsPlaceholder && !isSummaryError;
  const isUpdating = pagedIsPlaceholder || summaryIsPlaceholder;
  const totalAmount = summaryReady ? summaryData.totalAmount : null;
  // Pagination keeps the last known count while updating (buttons are off).
  const totalCount = summaryData?.totalCount ?? 0;
  const readyCount = summaryReady ? summaryData.totalCount : null;

  const rawExpenses = pagedData?.items ?? [];
  const hasMore = pagedData?.hasMore ?? false;

  const expenses = useMemo(() => {
    return rawExpenses.map((e: ExpenseItem) => ({
      id: e.id,
      category: e.category,
      description: e.description,
      details: e.details ?? null,
      amount: Number(e.amount),
      date: e.expenseDate,
      payee: e.payee || "ทั่วไป",
      receiptRef: e.receiptRef || "-",
      fundId: e.fundId as number | null,
      status: e.status || "unknown",
      receiptUrl: e.receiptUrl || null,
    }));
  }, [rawExpenses]);

  const exportCSV = async () => {
    try {
      setIsExporting(true);
      const res = await utils.expenses.exportCsv.fetch({
        fromDate: periodRange.fromDate,
        toDate: periodRange.toDate,
        category:
          categoryFilter !== "all" ? (categoryFilter as any) : undefined,
        search: search || undefined,
      });

      if (res.rowCount === 0) {
        toast.info("ไม่มีรายการที่ตรงกับเงื่อนไข จึงไม่มีข้อมูลให้ส่งออก");
        return;
      }
      saveCsvFile(
        res.csv,
        `grace-giving-expenses-${new Date().toISOString().slice(0, 10)}.csv`
      );
      formToast.success(
        TOAST_KEY,
        `ส่งออกข้อมูลรายจ่ายสำเร็จ (${res.rowCount.toLocaleString()} รายการ)`
      );
    } catch (err: any) {
      formToast.error(TOAST_KEY, "ส่งออกข้อมูลไม่สำเร็จ", {
        description: csvExportErrorMessage(err),
      });
    } finally {
      setIsExporting(false);
    }
  };

  const toVoucher = (e: (typeof expenses)[number]): VoucherData => ({
    id: e.id,
    date: e.date,
    amount: e.amount,
    category: e.category,
    categoryLabel: expenseCategoryLabel(e.category),
    titleOrDescription: e.description,
    payeeOrDonor: e.payee,
    fundName: fundName(e.fundId),
    receiptRef: e.receiptRef,
    notes: e.details || undefined,
    receiptUrl: e.receiptUrl,
  });

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "utilities":
        return { icon: Zap, color: "bg-tile-sand text-tile-sand-ink" };
      case "ministry":
        return { icon: Users, color: "bg-tile-peach text-tile-peach-ink" };
      case "pastoral":
        return { icon: Cross, color: "bg-tile-mint text-tile-mint-ink" };
      case "admin":
        return { icon: Receipt, color: "bg-paper-2 text-ink" };
      case "building":
        return { icon: Building, color: "bg-tile-sand text-tile-sand-ink" };
      case "worship":
        return { icon: GraduationCap, color: "bg-tile-sky text-tile-sky-ink" };
      case "welfare":
        return {
          icon: HeartHandshake,
          color: "bg-tile-lilac text-tile-lilac-ink",
        };
      default:
        return { icon: Receipt, color: "bg-paper-2 text-ink" };
    }
  };

  const topCategory = useMemo(() => {
    const totals = new Map<string, number>();
    for (const e of expenses)
      totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount);
    const all = expenses.reduce((acc, e) => acc + e.amount, 0);
    let best: { id: string; amount: number } | null = null;
    totals.forEach((amount, id) => {
      if (!best || amount > best.amount) best = { id, amount };
    });
    const top = best as { id: string; amount: number } | null;
    return top && all > 0
      ? { label: expenseCategoryLabel(top.id), share: (top.amount / all) * 100 }
      : null;
  }, [expenses]);

  const withReceipt = expenses.filter(
    e => e.receiptUrl || e.receiptRef !== "-"
  ).length;

  const isLoading = loadingSummary || loadingPaged;
  const isError = isSummaryError || isPagedError;

  return (
    <AppLayout
      title="รายจ่าย"
      subtitle="บันทึกและตรวจสอบค่าใช้จ่ายของคริสตจักร พร้อมหลักฐานการจ่าย"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportCSV}
            disabled={isExporting || searchPending}
            className="btn-secondary min-h-11 px-4 text-sm inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2
                className="size-4 animate-spin text-ink"
                aria-hidden="true"
              />
            ) : (
              <Download className="size-4" />
            )}
            <span>{isExporting ? "กำลังส่งออก…" : "ส่งออก CSV"}</span>
          </button>
          {canCreate && (
            <button
              onClick={() => setLocation("/expenses/new")}
              className="btn-primary min-h-11 px-4 text-sm"
            >
              <Plus className="size-4" />
              บันทึกรายจ่าย
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Metric Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard
            label={`รวมรายจ่าย (${periodRange.label})`}
            icon={TrendingDown}
            note={
              readyCount === null
                ? "—"
                : `${readyCount.toLocaleString()} รายการทั้งหมด`
            }
            tone="expense"
          >
            <MoneyDisplay amount={totalAmount} type="expense" size="lg" />
          </MetricCard>
          <MetricCard
            label="หมวดที่ใช้จ่ายมากที่สุด (ในหน้านี้)"
            icon={Receipt}
            note={
              topCategory
                ? `${topCategory.share.toFixed(0)}% ของรายจ่ายในหน้านี้`
                : "ยังไม่มีข้อมูล"
            }
          >
            <p className="text-xl font-semibold text-ink">
              {topCategory?.label ?? "—"}
            </p>
          </MetricCard>
          <MetricCard
            label="มีหลักฐานการจ่าย"
            icon={Paperclip}
            note="มีเลขที่ใบเสร็จหรือไฟล์แนบ"
            tone="accent"
          >
            <p className="text-xl font-semibold tabular-nums text-ink">
              {withReceipt} / {expenses.length}{" "}
              <span className="text-sm font-semibold text-ink-3">
                รายการในหน้านี้
              </span>
            </p>
          </MetricCard>
        </div>

        <div className="bento-card-static p-4 md:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-2">
              ช่วงเวลาที่แสดงผล
            </span>
            <div
              role="group"
              aria-label="กรองตามช่วงเวลา"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-paper-2 p-1"
            >
              <Calendar
                className="ml-2 size-3.5 text-brand shrink-0"
                aria-hidden="true"
              />
              {LEDGER_PERIOD_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriodFilter(opt.id)}
                  aria-pressed={periodFilter === opt.id}
                  className={`min-h-9 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                    periodFilter === opt.id
                      ? "bg-accent text-accent-foreground border border-brand/40"
                      : "text-ink-2 hover:bg-surface"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <FilterBar
            searchPlaceholder="ค้นหารายการ, ผู้รับเงิน, กองทุน, เลขที่ใบเสร็จ…"
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            activeFilter={categoryFilter}
            onFilterChange={setCategoryFilter}
            filters={[
              {
                label: "ทุกหมวดหมู่",
                id: "all",
                count:
                  categoryFilter === "all"
                    ? (readyCount ?? undefined)
                    : undefined,
              },
              ...EXPENSE_CATEGORIES.map(c => ({
                label: c.label,
                id: c.id,
                count:
                  categoryFilter === c.id
                    ? (readyCount ?? undefined)
                    : undefined,
              })),
            ]}
          />
        </div>

        {/* Table & List */}
        {isLoading ? (
          <LoadingSkeleton count={5} />
        ) : isError ? (
          <ErrorState
            title="โหลดรายการรายจ่ายไม่สำเร็จ"
            description={friendlyErrorMessage(pagedError ?? summaryError)}
            onRetry={() => (activeCursor ? firstPage() : void refetch())}
          />
        ) : expenses.length === 0 ? (
          <EmptyState
            title="ไม่พบรายการรายจ่าย"
            description="ยังไม่มีรายการรายจ่ายที่ตรงกับเงื่อนไขการค้นหาของคุณ"
            actionText={canCreate ? "บันทึกรายจ่ายใหม่" : undefined}
            onAction={
              canCreate ? () => setLocation("/expenses/new") : undefined
            }
            secondaryActionText={isFiltered ? "ล้างตัวกรอง" : undefined}
            onSecondaryAction={isFiltered ? clearFilters : undefined}
          />
        ) : (
          <div className="space-y-4">
            <div
              // `overflow-clip` rounds the corners like `overflow-hidden`, but it does
              // not make a scroll container, so the table header can stick.
              className={`bento-card-static overflow-clip transition-opacity ${isUpdating ? "opacity-60" : ""}`}
              aria-busy={isUpdating}
            >
              {/* Desktop Table View */}
              <div className="hidden md:block relative overflow-x-auto xl:overflow-x-clip">
                <table className="w-full text-left text-sm text-ink">
                  <caption className="sr-only">
                    รายการรายจ่ายของคริสตจักร พร้อมสถานะและเอกสารประกอบ
                  </caption>
                  <thead className="border-b border-line bg-paper-2 text-xs font-semibold text-ink xl:sticky xl:top-0 xl:z-10">
                    <tr>
                      <th scope="col" className="py-3.5 px-5">
                        วันที่
                      </th>
                      <th scope="col" className="py-3.5 px-5">
                        รายการ
                      </th>
                      <th scope="col" className="py-3.5 px-5">
                        หมวดหมู่
                      </th>
                      <th scope="col" className="py-3.5 px-5 text-right">
                        จำนวนเงิน
                      </th>
                      <th scope="col" className="py-3.5 px-5">
                        สถานะ
                      </th>
                      <th scope="col" className="py-3.5 px-5 text-right">
                        <span className="sr-only">เอกสาร</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {expenses.map(e => {
                      const cat = getCategoryIcon(e.category);
                      const CatIcon = cat.icon;
                      return (
                        <tr
                          key={e.id}
                          className="transition-colors hover:bg-paper-2"
                        >
                          <td className="whitespace-nowrap py-3.5 px-5 font-medium text-ink-2">
                            {formatThaiDate(e.date)}
                          </td>
                          <th
                            scope="row"
                            className="w-full max-w-0 py-3.5 px-5 text-left"
                          >
                            <Link
                              href={`/transactions/expense-${e.id}`}
                              title={e.description}
                              className="block truncate rounded-md font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                            >
                              {e.description}
                            </Link>
                            <p
                              title={`${e.payee} · ${fundName(e.fundId)}`}
                              className="truncate text-xs font-medium text-ink-3"
                            >
                              {e.payee} · {fundName(e.fundId)}
                              {e.receiptRef !== "-" && (
                                <span className="font-mono">
                                  {" "}
                                  · {e.receiptRef}
                                </span>
                              )}
                            </p>
                          </th>
                          <td className="whitespace-nowrap py-3.5 px-5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium ${cat.color}`}
                            >
                              <CatIcon className="size-3.5" />
                              {expenseCategoryLabel(e.category)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-3.5 px-5 text-right">
                            <MoneyDisplay
                              amount={e.amount}
                              type="expense"
                              size="sm"
                            />
                          </td>
                          <td className="whitespace-nowrap py-3.5 px-5">
                            <StatusBadge status={e.status} />
                          </td>
                          <td
                            className="whitespace-nowrap py-2 px-5 text-right"
                            onClick={ev => ev.stopPropagation()}
                          >
                            <div className="inline-flex gap-1.5">
                              {e.receiptUrl && (
                                <button
                                  onClick={() =>
                                    setPreviewReceipt({
                                      url: e.receiptUrl!,
                                      ref: e.receiptRef || `EXP-${e.id}`,
                                      title: e.description,
                                    })
                                  }
                                  className="inline-flex size-11 items-center justify-center rounded-xl border border-brand/40 bg-tile-mint text-tile-mint-ink hover:bg-accent hover:text-accent-foreground"
                                  title="ดูสลิป/ใบเสร็จ"
                                  aria-label={`ดูสลิปของ ${e.description}`}
                                >
                                  <Paperclip className="size-4" />
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedVoucher(toVoucher(e))}
                                className="inline-flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-ink hover:bg-paper-2"
                                title="พิมพ์ใบสำคัญจ่าย"
                                aria-label={`พิมพ์ใบสำคัญจ่ายของ ${e.description}`}
                              >
                                <Printer className="size-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-line">
                {expenses.map(e => {
                  const cat = getCategoryIcon(e.category);
                  const CatIcon = cat.icon;
                  return (
                    <div
                      key={e.id}
                      className="p-4 space-y-2.5 active:bg-paper-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-line text-xs font-medium ${cat.color}`}
                            >
                              <CatIcon className="w-3 h-3" />
                              {expenseCategoryLabel(e.category)}
                            </span>
                            <span className="text-xs text-ink-3 font-mono">
                              {e.receiptRef}
                            </span>
                          </div>
                          <Link
                            href={`/transactions/expense-${e.id}`}
                            className="block rounded-md font-medium text-ink text-sm truncate underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                          >
                            {e.description}
                          </Link>
                          <p className="text-xs font-medium text-ink-3">
                            {e.payee} • {fundName(e.fundId)} •{" "}
                            {formatThaiDate(e.date)}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <MoneyDisplay
                            amount={e.amount}
                            type="expense"
                            size="sm"
                          />
                          <div className="mt-1">
                            <StatusBadge status={e.status} />
                          </div>
                        </div>
                      </div>

                      {/* Mobile Action Bar */}
                      <div
                        className="flex items-center justify-end gap-2 pt-2 border-t border-line"
                        onClick={ev => ev.stopPropagation()}
                      >
                        {e.receiptUrl && (
                          <button
                            onClick={() =>
                              setPreviewReceipt({
                                url: e.receiptUrl!,
                                ref: e.receiptRef || `EXP-${e.id}`,
                                title: e.description,
                              })
                            }
                            className="inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tile-mint text-tile-mint-ink border border-line text-xs font-medium"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>ดูสลิป</span>
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedVoucher(toVoucher(e))}
                          className="min-h-11 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface text-ink border border-line text-xs font-medium"
                        >
                          <Printer className="w-3.5 h-3.5 text-brand" />
                          <span>พิมพ์ใบสำคัญ</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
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
              className="pt-2"
            />
          </div>
        )}

        {/* Voucher Modal */}
        <VoucherModal
          isOpen={Boolean(selectedVoucher)}
          onClose={() => setSelectedVoucher(null)}
          type="expense"
          data={selectedVoucher}
        />

        {/* Receipt Preview Modal */}
        <ReceiptPreviewModal
          isOpen={Boolean(previewReceipt)}
          onClose={() => setPreviewReceipt(null)}
          receiptUrl={previewReceipt?.url ?? null}
          refCode={previewReceipt?.ref}
          title={previewReceipt?.title}
        />
      </div>
    </AppLayout>
  );
}

function MetricCard({
  label,
  icon: Icon,
  note,
  tone = "default",
  children,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  note: string;
  tone?: "default" | "expense" | "accent";
  children: React.ReactNode;
}) {
  return (
    <div className="bento-card p-5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-ink-3">{label}</span>
        <span
          className={`grid size-8 place-items-center rounded-lg border border-line ${
            tone === "expense"
              ? "bg-tile-peach text-tile-peach-ink"
              : tone === "accent"
                ? "bg-accent text-accent-foreground"
                : "bg-paper-2 text-ink"
          }`}
        >
          <Icon className="size-4" />
        </span>
      </div>
      {children}
      <p className="mt-1 text-xs font-medium text-ink-3">{note}</p>
    </div>
  );
}
