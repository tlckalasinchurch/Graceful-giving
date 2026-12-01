#!/usr/bin/env node
/**
 * Browser check of the list layout (audit T-17): sticky table header, long
 * names, horizontal overflow and nested scroll, at 375, 768, 1024 and 1280 px.
 *
 * It serves the built client (`pnpm exec vite build` -> dist/public) from a
 * small static server and answers every `/api/trpc/*` call itself.
 *
 * THE DATA HERE IS A SYNTHETIC TEST FIXTURE. It is made up for this check. It
 * is not production data and it is never sent to or read from any database.
 *
 * Needs Playwright with Chromium. It is not a dependency of the project.
 * Run:  node scripts/verify-table-layout.cjs [--assert]
 * With --assert the exit code is 1 when a check fails.
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "dist", "public");
const ASSERT = process.argv.includes("--assert");
const STICKY_MIN = 1280;
const LONG =
  "ชื่อยาวมากสำหรับทดสอบการตัดข้อความในตารางที่แสดงรายการธุรกรรมของคริสตจักรเพื่อดูว่าคอลัมน์จำนวนเงินยังเห็นอยู่";

// ─── Synthetic fixture ───────────────────────────────────────────────────────
const NOW = new Date("2026-11-15T03:00:00.000Z");
const day = i => new Date(NOW.getTime() - i * 86_400_000);
const fund = {
  id: 1,
  name: "กองทุนทั่วไป (ข้อมูลทดสอบ)",
  type: "general",
  balance: "1000.00",
  isActive: true,
};

const txRows = Array.from({ length: 20 }, (_, i) => ({
  id: `offering-${i + 1}`,
  rawId: i + 1,
  title: i === 3 ? LONG : "ถวายทั่วไป",
  donorOrPayee: i === 3 ? LONG : `ผู้ถวายทดสอบ ${i + 1}`,
  reference: null,
  notes: null,
  date: day(i),
  type: i % 4 === 0 ? "expense" : "income",
  category: "general",
  categoryLabel: "ถวายทั่วไป",
  fundId: 1,
  fundName: i === 3 ? LONG : fund.name,
  amount: 1565.5,
  status: "completed",
}));
const expenseRows = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  amount: 250.75,
  category: "utilities",
  description: i === 3 ? LONG : `ค่าไฟทดสอบ ${i + 1}`,
  details: null,
  expenseDate: day(i),
  payee: i === 3 ? LONG : "การไฟฟ้า (ทดสอบ)",
  status: "approved",
  fundId: 1,
  receiptRef: null,
  receiptUrl: null,
}));
const slips = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  status: "pending",
  createdAt: day(i),
  lineDisplayName: `ผู้โอนทดสอบ ${i + 1}`,
  extractedSenderName: null,
  matchedMemberName: null,
  typedDonorName: null,
  submittedByName: null,
  extractedRef: null,
  extractedAmount: "100.00",
  declaredAmount: null,
  signedImageUrl: "",
  aiData: null,
}));

const summary = {
  totalIncome: 31310,
  totalExpense: 1253.75,
  netTotal: 30056.25,
  incomeCount: 15,
  expenseCount: 5,
  totalCount: 20,
  totalAmount: 5015,
};
const answers = {
  "auth.me": {
    id: 1,
    openId: "line:synthetic",
    name: "ผู้ทดสอบ",
    email: null,
    role: "admin",
    churchRole: "SUPER_ADMIN",
    churchRoles: "SUPER_ADMIN",
    status: "active",
    isBankSigner: false,
    createdAt: NOW,
    updatedAt: NOW,
    lastSignedIn: NOW,
  },
  "finance.accounts": [fund],
  "notifications.unreadCount": 0,
  "church.getProfile": { name: "คริสตจักรทดสอบ", setupCompleted: true },
  "transactions.summary": summary,
  "transactions.paged": {
    items: txRows,
    hasMore: true,
    nextCursor: { date: day(20), id: 20, type: "income" },
  },
  "expenses.summary": summary,
  "expenses.paged": {
    items: expenseRows,
    hasMore: true,
    nextCursor: { date: day(20), id: 20 },
  },
  "givingInbox.list": slips,
  "givingInbox.stats": { pending: 30, matched: 0, approved: 0, rejected: 0 },
  "members.list": [],
};

// ─── Servers ─────────────────────────────────────────────────────────────────
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".json": "application/json",
};
function serveStatic() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    let file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (
      !file.startsWith(ROOT) ||
      !fs.existsSync(file) ||
      fs.statSync(file).isDirectory()
    ) {
      file = path.join(ROOT, "index.html"); // single-page app fallback
    }
    res.writeHead(200, {
      "content-type": MIME[path.extname(file)] || "application/octet-stream",
    });
    fs.createReadStream(file).pipe(res);
  });
}

// ─── Checks ──────────────────────────────────────────────────────────────────
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${JSON.stringify(detail)}`);
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, "index.html"))) {
    console.error("dist/public is missing. Run: pnpm exec vite build");
    process.exit(2);
  }
  const { chromium } = require("playwright");
  const superjson = (await import("superjson")).default;
  const server = serveStatic();
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const log = process.env.VERIFY_DEBUG ? console.log : () => {};
  const unknown = new Set();

  async function open(width, route) {
    const context = await browser.newContext({
      viewport: { width, height: 800 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.on("pageerror", e => log("pageerror:", String(e).slice(0, 300)));
    await page.route("**/api/trpc/**", async r => {
      const names = decodeURIComponent(
        new URL(r.request().url()).pathname.split("/api/trpc/")[1]
      ).split(",");
      const body = names.map(n => {
        if (!(n in answers)) unknown.add(n);
        const value = n in answers ? answers[n] : null;
        return { result: { data: superjson.serialize(value) } };
      });
      await r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    });
    await page.goto(base + route);
    return { page, context };
  }

  const measureTable = async page =>
    page.evaluate(() => {
      const table = document.querySelector("table");
      const thead = table && table.querySelector("thead");
      const wrapper = table && table.parentElement;
      const doc = document.documentElement;
      const cs = thead && getComputedStyle(thead);
      return {
        hasTable: Boolean(table),
        theadPosition: cs && cs.position,
        pageOverflowX: doc.scrollWidth - doc.clientWidth,
        wrapperOverflowX: wrapper
          ? wrapper.scrollWidth - wrapper.clientWidth
          : null,
      };
    });

  const theadTopAfterScroll = async page =>
    page.evaluate(async () => {
      const thead = document.querySelector("table thead");
      window.scrollTo(0, 0);
      const startTop = thead.getBoundingClientRect().top;
      window.scrollTo(0, startTop + 600);
      await new Promise(r =>
        requestAnimationFrame(() => requestAnimationFrame(r))
      );
      return {
        startTop: Math.round(startTop),
        scrolledBy: Math.round(window.scrollY),
        topAfter: Math.round(thead.getBoundingClientRect().top),
      };
    });

  const longRow = async page =>
    page.evaluate(long => {
      const rows = Array.from(document.querySelectorAll("table tbody tr"));
      const row = rows.find(r => r.textContent.includes(long.slice(0, 20)));
      if (!row) return null;
      const wrapper = row
        .closest("table")
        .parentElement.getBoundingClientRect();
      const cells = Array.from(row.children);
      const last = cells[cells.length - 1].getBoundingClientRect();
      const amount = cells.find(c => /1,565|250/.test(c.textContent));
      const a = amount && amount.getBoundingClientRect();
      const titled = Array.from(row.querySelectorAll("[title]")).some(e =>
        (e.getAttribute("title") || "").includes(long.slice(0, 20))
      );
      return {
        rowHeight: Math.round(row.getBoundingClientRect().height),
        amountVisible:
          Boolean(a) && a.right <= wrapper.right + 1 && a.width > 40,
        lastCellInside: last.right <= wrapper.right + 1,
        fullNameInTitle: titled,
      };
    }, LONG);

  for (const { route, label } of [
    { route: "/transactions", label: "Transactions" },
    { route: "/expenses", label: "Expenses" },
  ]) {
    // The header sticks from this width. Below it the table scrolls sideways
    // inside its card, because clipping there would hide columns.
    for (const width of [1440, 1280, 1024, 768]) {
      const { page, context } = await open(width, route);
      await page.waitForSelector("table", { timeout: 8000 }).catch(() => {});
      const m = await measureTable(page);
      const tag = `${label} @${width}`;
      check(`${tag}: table rendered`, m.hasTable, {});
      if (!m.hasTable) {
        if (process.env.VERIFY_DEBUG) {
          console.log("DEBUG url:", page.url());
          console.log(
            "DEBUG text:",
            (await page.evaluate(() => document.body.innerText)).slice(0, 400)
          );
        }
        await context.close();
        continue;
      }
      check(`${tag}: no horizontal scroll of the page`, m.pageOverflowX <= 0, {
        pageOverflowX: m.pageOverflowX,
      });
      if (width >= STICKY_MIN) {
        check(`${tag}: header is sticky`, m.theadPosition === "sticky", {
          position: m.theadPosition,
        });
        const s = await theadTopAfterScroll(page);
        check(
          `${tag}: header stays at the top after scrolling 600px`,
          s.topAfter >= -1 && s.topAfter <= 2,
          s
        );
        check(
          `${tag}: table fits without being cut (no hidden columns)`,
          m.wrapperOverflowX <= 0,
          {
            wrapperOverflowX: m.wrapperOverflowX,
          }
        );
      } else {
        // Below the sticky width the table may be wider than the card. It must
        // scroll inside the card, not be cut.
        const scrolls = await page.evaluate(() => {
          const w = document.querySelector("table").parentElement;
          return getComputedStyle(w).overflowX;
        });
        check(
          `${tag}: a wide table scrolls inside its card`,
          scrolls === "auto" || m.wrapperOverflowX <= 0,
          {
            overflowX: scrolls,
            wrapperOverflowX: m.wrapperOverflowX,
          }
        );
      }
      const lr = await longRow(page);
      check(`${tag}: long name row found`, Boolean(lr), {});
      if (lr) {
        check(
          `${tag}: long name does not stretch the row`,
          lr.rowHeight <= 110,
          { rowHeight: lr.rowHeight }
        );
        if (width >= STICKY_MIN) {
          check(
            `${tag}: amount column stays visible`,
            lr.amountVisible && lr.lastCellInside,
            lr
          );
        }
        check(`${tag}: full name is kept in a title`, lr.fullNameInTitle, {});
      }
      await context.close();
    }
    // Phone width: the feed replaces the table. The page must not scroll sideways.
    const { page, context } = await open(375, route);
    await page.waitForTimeout(800);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth
    );
    check(`${label} @375: no horizontal scroll of the page`, overflow <= 0, {
      overflow,
    });
    if (label === "Transactions") {
      // The day headings of the phone feed stick to the top while their day scrolls.
      const stuck = await page.evaluate(async () => {
        const heads = Array.from(document.querySelectorAll("h3")).filter(
          h => getComputedStyle(h).position === "sticky"
        );
        if (!heads.length) return { sticky: 0 };
        window.scrollTo(
          0,
          heads[0].getBoundingClientRect().top + window.scrollY + 400
        );
        await new Promise(r =>
          requestAnimationFrame(() => requestAnimationFrame(r))
        );
        return {
          sticky: heads.length,
          tops: heads
            .map(h => Math.round(h.getBoundingClientRect().top))
            .filter(t => t >= -1 && t <= 2).length,
        };
      });
      check(
        `${label} @375: a day heading sticks to the top while scrolling`,
        stuck.sticky > 0 && stuck.tops >= 1,
        stuck
      );
    }
    await context.close();
  }

  // GivingInbox: the slip list scrolls inside itself only where the screen has
  // two columns (lg and wider).
  for (const width of [1280, 375]) {
    const { page, context } = await open(width, "/giving/inbox");
    await page.waitForTimeout(1200);
    const info = await page.evaluate(() => {
      const el = Array.from(document.querySelectorAll("div")).find(d => {
        const c = d.className && String(d.className);
        return c.includes("space-y-2.5") && c.includes("overflow-y");
      });
      if (!el) return null;
      return {
        overflowY: getComputedStyle(el).overflowY,
        maxHeight: getComputedStyle(el).maxHeight,
      };
    });
    check(
      `GivingInbox @${width}: slip list container found`,
      Boolean(info),
      info || {}
    );
    if (info) {
      if (width >= 1024)
        check(
          "GivingInbox @1280: slip list scrolls inside its column",
          info.overflowY === "auto",
          info
        );
      else
        check(
          "GivingInbox @375: slip list does not scroll inside the page",
          info.overflowY === "visible",
          info
        );
    }
    await context.close();
  }

  await browser.close();
  server.close();
  if (unknown.size)
    console.log(
      "INFO  tRPC calls answered with null:",
      Array.from(unknown).join(", ")
    );
  const failed = results.filter(r => !r.ok);
  console.log(
    `\n${results.length - failed.length} passed, ${failed.length} failed`
  );
  if (ASSERT && failed.length) process.exit(1);
}

main().catch(e => {
  console.error(e);
  process.exit(2);
});
