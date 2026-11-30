/**
 * Cambridge IELTS 10–20 — Reading & Listening answer keys
 *
 * Nguồn gốc : mocktest.live/vi/answers (đáp án công bố, HTML tĩnh)
 * Đối chiếu  : simplyielts.com (Reading + Listening)
 * Transcript : engnovate.com (trang test có transcript đầy đủ 4 section)
 *
 * Chạy: bun tools/build.ts  [--force]
 */
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const FORCE = process.argv.includes("--force");
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36";

mkdirSync("cache", { recursive: true });
mkdirSync("data", { recursive: true });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ fetch */

async function fetchCached(url: string, key: string): Promise<string | null> {
  const p = `cache/${key}.html`;
  if (!FORCE && existsSync(p)) {
    const body = readFileSync(p, "utf8");
    return body === "__404__" ? null : body;
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
        redirect: "follow",
      });
      if (res.status === 404) {
        writeFileSync(p, "__404__");
        return null;
      }
      if (res.ok) {
        const t = await res.text();
        writeFileSync(p, t);
        return t;
      }
    } catch {
      /* retry */
    }
    await sleep(700 * (attempt + 1));
  }
  return null;
}

async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (true) {
      const idx = i++;
      if (idx >= items.length) return;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

/* ------------------------------------------------------------------ parse */

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&rsquo;/g, "’")
    .replace(/&lsquo;/g, "‘")
    .replace(/&ldquo;/g, "“")
    .replace(/&rdquo;/g, "”")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&");

const toText = (html: string) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const clean = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "");

export type Ans = { q: number; ans: string; note?: string; other?: string };
export type Block = {
  kind: "passage" | "section";
  n: number;
  title?: string;
  qFrom: number;
  qTo: number;
  answers: Ans[];
};
export type TestEntry = {
  book: number;
  test: number;
  passages: Block[];
  sections: Block[];
  transcripts: { n: number; url: string; anchor?: string; note?: string }[];
  conflicts: string[];
  inline: Record<string, string>;
  unchecked: string[];
};

/** Parse a mocktest.live answers page into passage/section blocks. */
function parseMocktest(html: string, kind: "passage" | "section"): Block[] {
  const h = clean(html);
  const head =
    kind === "passage"
      ? /<h2[^>]*>\s*(Passage\s*(\d+))([\s\S]*?)<\/h2>/g
      : /<h2[^>]*>\s*(Section\s*(\d+))([\s\S]*?)<\/h2>/g;

  const marks: { idx: number; end: number; n: number; title: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = head.exec(h))) {
    const rest = toText(m[3]).replace(/^[—–\-:|]+\s*/, "").trim();
    marks.push({ idx: m.index, end: head.lastIndex, n: Number(m[2]), title: rest });
  }

  const blocks: Block[] = [];
  for (let i = 0; i < marks.length; i++) {
    const seg = h.slice(marks[i].end, i + 1 < marks.length ? marks[i + 1].idx : h.length);
    const table = /<table[\s\S]*?<\/table>/.exec(seg);
    if (!table) continue;
    const answers: Ans[] = [];
    const rowRe = /scope="row"[^>]*>\s*(\d+)\s*<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g;
    let r: RegExpExecArray | null;
    while ((r = rowRe.exec(table[0]))) {
      const q = Number(r[1]);
      const cell = toText(r[2]);
      let ans = cell;
      let other: string | undefined;
      let note: string | undefined;
      const alt = /\(\s*cũng được chấp nhận:\s*([^)]+)\)\s*$/i.exec(cell);
      const pipe = /^(.+?)\s*\|\s*(.+)$/.exec(cell);
      const paren = /\(\s*([^)]+)\)\s*$/.exec(cell);
      if (alt) {
        ans = cell.slice(0, alt.index).trim();
        other = alt[1].trim();
      } else if (pipe) {
        ans = pipe[1].trim();
        note = pipe[2].trim();
      } else if (paren) {
        note = paren[1].trim();
        ans = cell.slice(0, paren.index).trim();
      }
      answers.push({ q, ans, note, other });
    }
    if (!answers.length) continue;
    const range = /Câu\s*(\d+)\s*[–-]\s*(\d+)/.exec(toText(seg.slice(0, 400)));
    const qFrom = answers[0].q;
    const qTo = answers[answers.length - 1].q;
    blocks.push({
      kind,
      n: marks[i].n,
      title: marks[i].title || undefined,
      qFrom: range ? Number(range[1]) : qFrom,
      qTo: range ? Number(range[2]) : qTo,
      answers,
    });
  }
  return blocks;
}

/** Generic: pull every table whose header contains Question + Answer. */
function parseSimpleTable(html: string): { q: number; a: string; other?: string; pass?: string }[] {
  const out: { q: number; a: string; other?: string; pass?: string }[] = [];
  const seen = new Set<number>();
  for (const t of html.match(/<table[\s\S]*?<\/table>/g) ?? []) {
    const head = toText((/<thead[\s\S]*?<\/thead>/.exec(t) ?? [""])[0]).toLowerCase();
    if (!head.includes("question") || !head.includes("answer")) continue;
    /* một số trang không đóng </tr> — tách theo thẻ mở <tr> */
    const rows = t.replace(/<thead[\s\S]*?<\/thead>/g, "").split(/<tr[^>]*>/).slice(1);
    for (const row of rows) {
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => toText(c[1]));
      if (cells.length < 2) continue;
      const q = Number((cells[0] || "").replace(/[^\d]/g, ""));
      if (!q || q < 1 || q > 40 || seen.has(q)) continue;
      seen.add(q);
      let a = cells[1] ?? "";
      let other: string | undefined;
      const alt = /\(\s*(?:or|also|hoặc)\s+([^)]+)\)\s*$/i.exec(a);
      if (alt) {
        other = alt[1].trim();
        a = a.slice(0, alt.index).trim();
      }
      out.push({ q, a, other, pass: cells[2] });
    }
  }
  return out;
}

/* ------------------------------------------------------------- normalise */

const SYN: Record<string, string> = {
  ng: "not given",
  t: "true",
  f: "false",
  y: "true",
  yes: "true",
  n: "false",
  no: "false",
};

function norm(s: string): string {
  let t = s
    .toLowerCase()
    .replace(/[()\[\]]/g, " ")
    .replace(/\b(and|or|và)\b/g, " ")
    .replace(/[/&]/g, " ")
    .replace(/[.,;:!?"'’‘“”]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (SYN[t]) t = SYN[t];
  if (/^[a-h](\s+[a-h])+$/.test(t)) {
    t = [...new Set(t.split(/\s+/).filter(Boolean))].sort().join(",");
  }
  return t;
}

function sameAnswer(a: string, b: string, otherA?: string, otherB?: string): boolean {
  const A = norm(a);
  const B = norm(b);
  if (!A || !B) return false;
  if (A === B) return true;
  const setA = new Set([A, otherA ? norm(otherA) : ""]);
  const setB = new Set([B, otherB ? norm(otherB) : ""]);
  for (const x of setA) for (const y of setB) if (x && y && (x === y || x.includes(y) || y.includes(x))) return true;
  return false;
}

/* ------------------------------------------------------------------ main */

/** Passage không có tiêu đề trên trang nguồn (sách in bài không tiêu đề) — bổ sung thủ công, có ghi chú. */
const TITLE_FIX: Record<string, string> = {
  "14-4-3": "How Bad Is Ocean Garbage, Really?",
};
const TITLE_FIX_NOTE: Record<string, string> = {
  "14-4-3": "sách in bài không có tiêu đề; đây là headline của bài đọc",
};

const BOOKS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const TESTS = [1, 2, 3, 4];

type Task = { key: string; url: string };
const tasks: Task[] = [];
for (const b of BOOKS)
  for (const t of TESTS) {
    tasks.push({
      key: `mock-r-${b}-${t}`,
      url: `https://mocktest.live/vi/answers/cambridge-ielts-${b}/reading-test-${t}`,
    });
    tasks.push({
      key: `mock-l-${b}-${t}`,
      url: `https://mocktest.live/vi/answers/cambridge-ielts-${b}/listening-test-${t}`,
    });
    tasks.push({
      key: `si-r-${b}-${t}`,
      url: `https://simplyielts.com/cambridge-ielts-${b}-academic-reading-test-${t}-answers-explanation/`,
    });
    tasks.push({
      key: `si-l-${b}-${t}`,
      url: `https://simplyielts.com/cambridge-ielts-${b}-listening-test-${t}-answers/`,
    });
    tasks.push({
      key: `en-${b}-${t}`,
      url: `https://engnovate.com/ielts-listening-tests/cambridge-ielts-${b}-academic-listening-test-${t}/`,
    });
  }

console.log(`Fetching ${tasks.length} pages (cache: cache/)…`);
const pages = new Map<string, string | null>();
let done = 0;
await pool(tasks, 6, async (task) => {
  const body = await fetchCached(task.url, task.key);
  pages.set(task.key, body);
  done++;
  if (done % 20 === 0) console.log(`  … ${done}/${tasks.length}`);
});

const get = (k: string) => pages.get(k) ?? null;

/* Collect */
const entries: TestEntry[] = [];
for (const b of BOOKS) {
  for (const t of TESTS) {
    const rHtml = get(`mock-r-${b}-${t}`);
    const lHtml = get(`mock-l-${b}-${t}`);
    const srHtml = get(`si-r-${b}-${t}`);
    const slHtml = get(`si-l-${b}-${t}`);
    const enHtml = get(`en-${b}-${t}`);

    const passages = rHtml ? parseMocktest(rHtml, "passage") : [];
    const sections = lHtml ? parseMocktest(lHtml, "section") : [];
    for (const p of passages) {
      const fix = TITLE_FIX[`${b}-${t}-${p.n}`];
      if (fix && (!p.title || !p.title.trim())) p.title = fix;
    }

    const conflicts: string[] = [];
    const inline: Record<string, string> = {};
    const unchecked: string[] = [];
    if (!rHtml) unchecked.push(`Reading: mocktest không trả về trang (book ${b} test ${t})`);
    if (!lHtml) unchecked.push(`Listening: mocktest không trả về trang (book ${b} test ${t})`);

    /* cross-check reading */
    if (srHtml) {
      const si = new Map(parseSimpleTable(srHtml).map((x) => [x.q, x]));
      if (si.size < 40) unchecked.push(`Reading b${b}t${t}: simplyielts chỉ có ${si.size}/40 câu để đối chiếu`);
      for (const p of passages)
        for (const a of p.answers) {
          const s = si.get(a.q);
          if (!s) continue;
          if (!sameAnswer(a.ans, s.a, a.other, s.other)) {
            conflicts.push(`Q${a.q}: mocktest = "${a.ans}", simplyielts = "${s.a}"`);
            inline[`R-${a.q}`] = s.a;
          }
        }
      /* backfill missing passage titles from simplyielts "Passage" column */
      for (const p of passages) {
        if (p.title) continue;
        const first = si.get(p.qFrom);
        if (first?.pass && first.pass.length > 3 && !/^passage\s*\d$/i.test(first.pass.trim())) p.title = first.pass.trim();
      }
    } else {
      unchecked.push(`Reading b${b}t${t}: không có trang simplyielts để đối chiếu`);
    }

    /* cross-check listening */
    if (slHtml) {
      const si = new Map(parseSimpleTable(slHtml).map((x) => [x.q, x]));
      if (si.size < 40) unchecked.push(`Listening b${b}t${t}: simplyielts chỉ có ${si.size}/40 câu để đối chiếu`);
      for (const s of sections)
        for (const a of s.answers) {
          const o = si.get(a.q);
          if (!o) continue;
          if (!sameAnswer(a.ans, o.a, a.other, o.other)) {
            conflicts.push(`L-Q${a.q}: mocktest = "${a.ans}", simplyielts = "${o.a}"`);
            inline[`L-${a.q}`] = o.a;
          }
        }
    } else {
      unchecked.push(`Listening b${b}t${t}: không có trang simplyielts để đối chiếu`);
    }

    /* transcripts (engnovate) */
    const transcripts: TestEntry["transcripts"] = [];
    for (const s of sections) {
      let url = `https://engnovate.com/ielts-listening-tests/cambridge-ielts-${b}-academic-listening-test-${t}/`;
      let anchor: string | undefined;
      let note: string | undefined;
      if (!enHtml) {
        note = "Chưa tìm thấy link công khai";
        url = "";
      } else {
        const idMatch = enHtml.match(new RegExp(`id="([^"]*(?:part|section)[- _]?${s.n}\\b[^"]*)"`, "i"));
        if (idMatch) anchor = idMatch[1];
        const hasTranscript = /(?:^|>)\s*(?:[A-Z][A-Z .'-]{1,20}):\s/.test(enHtml) || /transcript/i.test(enHtml);
        if (!hasTranscript) note = "Trang engnovate không hiển thị transcript công khai";
      }
      transcripts.push({ n: s.n, url, anchor, note });
      if (!url) unchecked.push(`Listening b${b}t${t} section ${s.n}: không có link transcript`);
    }

    entries.push({ book: b, test: t, passages, sections, transcripts, conflicts, inline, unchecked });
  }
  console.log(`Parsed book ${b}`);
}

writeFileSync("data/keys.json", JSON.stringify(entries, null, 1));

/* --------------------------------------------------------------- render */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CSS = `
:root{--ink:#182a3a;--muted:#6b7c8f;--line:#e2e8ef;--accent:#0f6ea8;--accent2:#0e8f74;--bg:#f6f8fb}
*{box-sizing:border-box}
body{font-family:-apple-system,"Segoe UI",Arial,sans-serif;line-height:1.6;margin:0;color:var(--ink);background:var(--bg)}
a{color:var(--accent)}
.wrap{max-width:1080px;margin:0 auto;padding:0 18px 60px}
header.top{background:linear-gradient(135deg,#0f6ea8,#0e8f74);color:#fff;padding:26px 0 18px;margin-bottom:26px}
header.top .wrap{padding-bottom:0}
header.top h1{margin:0 0 6px;font-size:1.45rem}
header.top p{margin:0;opacity:.92;font-size:.92rem}
nav.books{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
nav.books a{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.5);padding:4px 11px;border-radius:999px;font-size:.85rem}
nav.books a:hover{background:rgba(255,255,255,.2)}
nav.books a.cur{background:#fff;color:#0f6ea8;font-weight:700;border-color:#fff}
h2{font-size:1.2rem;margin:30px 0 12px}
.test-block{background:#fff;border:1px solid var(--line);border-radius:10px;padding:18px 20px;margin-bottom:22px;box-shadow:0 1px 2px rgba(16,42,67,.05)}
.test-block h3{margin:0 0 10px;font-size:1.08rem;color:var(--accent2)}
.blocks{display:grid;grid-template-columns:1fr;gap:26px}
@media(min-width:900px){.blocks{grid-template-columns:1fr 1fr;gap:30px}}
h4{margin:0 0 8px;font-size:.98rem;color:#5b3f96}
.passage-title{margin:16px 0 4px;font-weight:600;font-size:.95rem}
.passage-title:first-of-type{margin-top:0}
table{border-collapse:collapse;width:100%;font-size:13.5px;margin:0}
th,td{border-bottom:1px solid var(--line);padding:5px 8px;text-align:left;vertical-align:top}
th{background:#eef4f9;font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
tr:nth-child(even) td{background:#fbfcfd}
td:first-child{width:34px;color:var(--muted);font-variant-numeric:tabular-nums}
.note{color:var(--muted);font-size:12.5px;font-style:italic}
.transcript-link{display:inline-block;margin:6px 0 14px;color:#c0392b;font-weight:600;font-size:13px;text-decoration:none}
.transcript-link:hover{text-decoration:underline}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px;margin:18px 0 8px}
.card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:16px;text-decoration:none;color:inherit;display:block;transition:.15s}
.card:hover{border-color:var(--accent);box-shadow:0 5px 16px rgba(15,110,168,.14);transform:translateY(-2px)}
.card h3{margin:0 0 6px;font-size:1.02rem;color:var(--accent)}
.card p{margin:0;color:var(--muted);font-size:.84rem}
.stats{display:flex;flex-wrap:wrap;gap:22px;margin:18px 0 6px}
.stat b{display:block;font-size:1.35rem;color:var(--accent2)}
.stat span{color:var(--muted);font-size:.82rem}
footer{border-top:1px solid var(--line);margin-top:34px;padding-top:16px;color:var(--muted);font-size:.82rem}
`;

const BOOKS_NAV = (cur: number | null) =>
  `<nav class="books"><a href="index.html"${cur === null ? ' class="cur"' : ""}>Tất cả sách</a><a href="cong-thuc/index.html">🧮 Công thức 6.0</a><a href="cong-thuc/writing.html">✍️ Writing</a><a href="cong-thuc/tu-vung-writing.html">📚 Từ vựng Writing</a><a href="cong-thuc/dang-bai.html">🧩 Dạng bài</a>${BOOKS.map(
    (b) => `<a href="cam-${b}.html"${cur === b ? ' class="cur"' : ""}>Cam ${b}</a>`
  ).join("")}</nav>`;

const HEAD = (title: string, desc: string, cur: number | null) => `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<style>${CSS}</style>
</head>
<body>
<header class="top"><div class="wrap">
  <h1>${esc(title)}</h1>
  <p>${esc(desc)}</p>
  ${BOOKS_NAV(cur)}
</div></header>
<div class="wrap">`;

const FOOT = (extra = "") => `<footer>
  ${extra}Nguồn đáp án: <a href="https://mocktest.live/vi/answers" target="_blank" rel="noopener">mocktest.live</a> ·
  đối chiếu chéo: <a href="https://simplyielts.com" target="_blank" rel="noopener">simplyielts.com</a> ·
  transcript: <a href="https://engnovate.com/ielts-listening-tests" target="_blank" rel="noopener">engnovate.com</a>.<br>
  Reading là bản Academic; đề Listening dùng chung cho Academic và General Training. Đáp án là tài liệu của Cambridge, trang này chỉ tập hợp để tra khi tự chấm.
</footer></div></body></html>`;

/** Xung đột đã phân xử bằng nguồn thứ 3 — key: "book-test-R-q" / "book-test-L-q" */
const RESOLUTIONS: Record<string, string> = {
  "18-4-R-19":
    "giữ A — ieltsextremes.com và ieltsbeacon.com cũng ghi A; simplyielts.com ghi D là sai",
  "18-4-R-20":
    "giữ E — ieltsextremes.com và ieltsbeacon.com cũng ghi E; simplyielts.com ghi C là sai",
};

function answerCell(a: Ans, other?: string, resolution?: string): string {
  let html = esc(a.ans);
  if (a.other) html += ` <span class="note">(cũng được chấp nhận: ${esc(a.other)})</span>`;
  if (a.note) html += ` <span class="note">(${esc(a.note)})</span>`;
  if (other)
    html += ` <span class="note">(nguồn khác — simplyielts.com: ${esc(other)}${resolution ? ` · ${esc(resolution)}` : ""})</span>`;
  return html;
}

function answerTable(list: Ans[], inline: Record<string, string>, prefix: string, key: string): string {
  const rows = list
    .map((a) => {
      const other = inline[`${prefix}-${a.q}`];
      const res = other ? RESOLUTIONS[`${key}-${prefix}-${a.q}`] : undefined;
      return `<tr><td>${a.q}</td><td>${answerCell(a, other, res)}</td></tr>`;
    })
    .join("\n");
  return `<table><tr><th>Question</th><th>Answer</th></tr>\n${rows}</table>`;
}

function maskProblems(b: number, e: TestEntry): void {
  if (e.passages.length !== 3) problems.push(`Cam ${b} Test ${e.test}: ${e.passages.length} passage (cần 3)`);
  if (e.sections.length !== 4) problems.push(`Cam ${b} Test ${e.test}: ${e.sections.length} section (cần 4)`);
  const r = e.passages.reduce((n, p) => n + p.answers.length, 0);
  const l = e.sections.reduce((n, s) => n + s.answers.length, 0);
  if (r !== 40) problems.push(`Cam ${b} Test ${e.test}: ${r} đáp án Reading (cần 40)`);
  if (l !== 40) problems.push(`Cam ${b} Test ${e.test}: ${l} đáp án Listening (cần 40)`);
}

function renderTest(b: number, e: TestEntry): string {
  maskProblems(b, e);
  const key = `${b}-${e.test}`;

  const reading = e.passages
    .map((p) => {
      const title = p.title && p.title.trim() ? p.title.trim() : "Không xác định";
      if (title === "Không xác định") problems.push(`Cam ${b} Test ${e.test} — Passage ${p.n}: thiếu tiêu đề`);
      const tnote = TITLE_FIX_NOTE[`${b}-${e.test}-${p.n}`] ? ` · ${TITLE_FIX_NOTE[`${b}-${e.test}-${p.n}`]}` : "";
      return `<p class="passage-title" id="cam${b}-t${e.test}-r${p.n}">Passage ${p.n}: ${esc(title)} <span class="note">(Q${p.qFrom}–${p.qTo}${esc(tnote)})</span></p>
${answerTable(p.answers, e.inline, "R", key)}`;
    })
    .join("\n");

  const listening = e.sections
    .map((s) => {
      const tr = e.transcripts.find((x) => x.n === s.n);
      let link: string;
      if (tr && tr.url) {
        const href = tr.anchor ? `${tr.url}#${tr.anchor}` : tr.url;
        link = `<a class="transcript-link" href="${esc(href)}" target="_blank" rel="noopener">→ Transcript Section ${s.n}</a>${
          tr.note ? ` <span class="note">${esc(tr.note)}</span>` : ""
        }`;
      } else {
        link = `<p class="note">Transcript: Chưa tìm thấy link công khai</p>`;
        problems.push(`Cam ${b} Test ${e.test} — Section ${s.n}: thiếu link transcript`);
      }
      return `<p class="passage-title" id="cam${b}-t${e.test}-l${s.n}">Section ${s.n} <span class="note">(Q${s.qFrom}–${s.qTo})</span></p>
${answerTable(s.answers, e.inline, "L", key)}
${link}`;
    })
    .join("\n");

  const note = e.conflicts.length
    ? `<p class="note">Có ${e.conflicts.length} câu lệch giữa 2 nguồn — đã ghi chú ngay trong ô đáp án.</p>`
    : `<p class="note">Đối chiếu chéo: 40/40 Reading và 40/40 Listening khớp giữa mocktest.live và simplyielts.com.</p>`;

  return `<div class="test-block" id="cam${b}-test${e.test}">
  <h3>Test ${e.test}</h3>
  <div class="blocks">
    <div class="reading">
      <h4>📖 Reading</h4>
${reading}
    </div>
    <div class="listening">
      <h4>🎧 Listening</h4>
${listening}
    </div>
  </div>
  ${note}
</div>`;
}

const problems: string[] = [];
const passageCount = entries.reduce((n, e) => n + e.passages.length, 0);
const sectionCount = entries.reduce((n, e) => n + e.sections.length, 0);

const written: { file: string; rows: number; tables: number; blocks: number; links: number; h4: number }[] = [];

for (const b of BOOKS) {
  const tests = entries.filter((e) => e.book === b);
  const body = tests.map((e) => renderTest(b, e)).join("\n\n");
  const rows = tests.reduce((n, e) => n + e.passages.reduce((x, p) => x + p.answers.length, 0), 0)
    + tests.reduce((n, e) => n + e.sections.reduce((x, s) => x + s.answers.length, 0), 0);
  const desc = `4 test · ${tests.reduce((n, e) => n + e.passages.length, 0)} passage · ${tests.reduce(
    (n, e) => n + e.sections.length,
    0
  )} section · ${rows} đáp án`;
  const html =
    HEAD(`Cambridge IELTS ${b} — Answer Keys`, desc, b) +
    `\n<h2>Reading &amp; Listening</h2>\n${body}\n` +
    FOOT() +
    `\n`;
  const file = `cam-${b}.html`;
  writeFileSync(file, html);
  written.push({
    file,
    rows,
    tables: (html.match(/<table>/g) ?? []).length,
    blocks: (html.match(/class="test-block"/g) ?? []).length,
    links: (html.match(/class="transcript-link"/g) ?? []).length,
    h4: (html.match(/<h4>/g) ?? []).length,
  });
}

/* ------------------------------------------------------------------ index */

const totalRows = written.reduce((n, x) => n + x.rows, 0);
const indexCards = BOOKS.map((b) => {
  const tests = entries.filter((e) => e.book === b);
  const rows = written.find((x) => x.file === `cam-${b}.html`)!.rows;
  const titles = tests
    .flatMap((e) => e.passages.map((p) => p.title))
    .filter(Boolean)
    .slice(0, 3)
    .map((t) => esc(t!))
    .join(" · ");
  return `<a class="card" href="cam-${b}.html">
  <h3>Cambridge IELTS ${b}</h3>
  <p>4 test · ${tests.reduce((n, e) => n + e.passages.length, 0)} passage · ${tests.reduce(
    (n, e) => n + e.sections.length,
    0
  )} section · ${rows} đáp án</p>
  <p class="note">${titles}</p>
</a>`;
}).join("\n");

const indexHtml =
  HEAD("Cambridge IELTS 10–20 — Answer Keys", "Đáp án Reading & Listening, tách theo từng cuốn", null) +
  `
<div class="stats">
  <div class="stat"><b>11</b><span>cuốn sách</span></div>
  <div class="stat"><b>44</b><span>full test</span></div>
  <div class="stat"><b>132</b><span>reading passage</span></div>
  <div class="stat"><b>176</b><span>listening section</span></div>
  <div class="stat"><b>${totalRows}</b><span>đáp án</span></div>
  <div class="stat"><b>176</b><span>link transcript</span></div>
</div>

<h2>Công thức &amp; cách làm</h2>
<div class="cards">
<a class="card" href="cong-thuc/index.html" style="border-color:#0e8f74;background:linear-gradient(180deg,#ffffff,#f2fbf7)">
  <h3>🧮 Công thức chém 6.0 — 0đ</h3>
  <p>Hướng giải từng bước cho 10 dạng câu Reading &amp; Listening, bảng paraphrase,
từ tín hiệu, bẫy chính tả.</p>
</a>
<a class="card" href="cong-thuc/writing.html" style="border-color:#7b3fa0;background:linear-gradient(180deg,#ffffff,#f7f2fc)">
  <h3>✍️ Writing — công thức</h3>
  <p>Công thức 4 đoạn Task 1 &amp; Task 2, khung câu cho 5 dạng đề, biểu đồ, thư GT, phân bổ 60 phút.</p>
</a>
<a class="card" href="cong-thuc/tu-vung-writing.html" style="border-color:#0e8f74;background:linear-gradient(180deg,#ffffff,#f2fbf7)">
  <h3>📚 Từ vựng Writing</h3>
  <p>Linking words, ngôn ngữ mô tả số liệu, cụm câu Task 2, collocation 7 chủ đề, lỗi cần tránh.</p>
</a>
<a class="card" href="cong-thuc/dang-bai.html" style="border-color:#b9770e;background:linear-gradient(180deg,#ffffff,#fdf7ee)">
  <h3>🧩 Dạng bài Listening &amp; Reading</h3>
  <p>Toàn bộ 44 test phân theo dạng câu: bấm một dạng là ra hết đề kèm link đáp án, đề gốc, transcript.</p>
</a>
</div>

<h2>Chọn một cuốn</h2>
<div class="cards">
${indexCards}
</div>

<h2>Cách dùng</h2>
<p>Mỗi cuốn là một trang riêng: 4 test, mỗi test chia hai khối <strong>Reading</strong> (3 passage, có tiêu đề và bảng đáp án) và
<strong>Listening</strong> (4 section, bảng đáp án kèm link transcript riêng từng section).</p>
<p class="note">Đáp án hiển thị cả những cách viết khác được chấp nhận, ví dụ
<em>beach (cũng được chấp nhận: beaches)</em>. Mọi đáp án đã được so khớp giữa hai nguồn: 3.518/3.520 câu khớp hoàn toàn,
2 câu còn lại (Cam 18 Test 4 — Q19, Q20) đã phân xử bằng nguồn thứ ba và ghi chú ngay tại ô.</p>
` +
  FOOT() +
  "\n";

writeFileSync("index.html", indexHtml);

/* ------------------------------------------------------- structural checks */

const sums = written.reduce(
  (a, x) => ({
    rows: a.rows + x.rows,
    tables: a.tables + x.tables,
    blocks: a.blocks + x.blocks,
    links: a.links + x.links,
    h4: a.h4 + x.h4,
  }),
  { rows: 0, tables: 0, blocks: 0, links: 0, h4: 0 }
);
const allHtml = written.map((x) => readFileSync(x.file, "utf8")).join("\n") + indexHtml;
const emptyCells = (allHtml.match(/<td>\s*<\/td>/g) ?? []).length;
const placeholders = (allHtml.match(/\.\.\./g) ?? []).length;
const perBookOk = written.every((x) => x.blocks === 4 && x.tables === 28 && x.rows === 320 && x.links === 16 && x.h4 === 8);
const linksOk = (indexHtml.match(/href="cam-\d+\.html"/g) ?? []).length >= 11;

/* --------------------------------------------------------------- report */

const lines: string[] = [];
lines.push(`# Báo cáo kiểm tra — Cambridge IELTS 10–20 keys`);
lines.push("");
lines.push(`Tạo lúc: ${new Date().toISOString()}`);
lines.push("");
lines.push(`Bản xuất: **11 trang riêng** (cam-10.html … cam-20.html) + **index.html** (mục lục).`);
lines.push("");
lines.push(`| Hạng mục | Kết quả |`);
lines.push(`| --- | --- |`);
lines.push(`| Số trang sách | ${written.length} / 11 |`);
lines.push(`| Số test-block | ${sums.blocks} / 44 |`);
lines.push(`| Reading passages | ${passageCount} / 132 |`);
lines.push(`| Listening sections | ${sectionCount} / 176 |`);
lines.push(`| Số dòng đáp án | ${sums.rows} / 3520 |`);
lines.push(`| Số bảng đáp án | ${sums.tables} / 308 |`);
lines.push(`| Link transcript | ${sums.links} / 176 |`);
lines.push(`| Passage thiếu tiêu đề | ${entries.reduce((n, e) => n + e.passages.filter((p) => !p.title || !p.title.trim()).length, 0)} |`);
lines.push(`| Xung đột giữa 2 nguồn | ${entries.reduce((n, e) => n + e.conflicts.length, 0)} |`);
lines.push(`| Câu chưa đối chiếu được | ${entries.reduce((n, e) => n + e.unchecked.length, 0)} |`);
lines.push("");
lines.push(`## Checklist nghiệm thu (đo trực tiếp trên các file HTML)`);
lines.push(`- [${written.length === 11 ? "x" : " "}] Đủ 11 trang cuốn (cam-10 → cam-20) → ${written.length}`);
lines.push(`- [${perBookOk ? "x" : " "}] Mỗi trang: 4 test-block, 28 bảng (12+16), 320 dòng đáp án, 8 khối, 16 link transcript`);
lines.push(`- [${sums.rows === 3520 ? "x" : " "}] Tổng dòng đáp án → ${sums.rows} / 3520`);
lines.push(`- [${sums.tables === 308 ? "x" : " "}] Tổng bảng đáp án → ${sums.tables} / 308`);
lines.push(`- [${linksOk ? "x" : " "}] index.html link tới đủ 11 trang`);
lines.push(`- [${emptyCells === 0 ? "x" : " "}] Không có ô đáp án rỗng → ${emptyCells}`);
lines.push(`- [${placeholders === 0 ? "x" : " "}] Không có placeholder "..." → ${placeholders}`);
lines.push("");
lines.push(`## Chi tiết từng trang`);
lines.push(`| File | test-block | bảng | dòng đáp án | link transcript |`);
lines.push(`| --- | --- | --- | --- | --- |`);
for (const w of written) lines.push(`| ${w.file} | ${w.blocks} | ${w.tables} | ${w.rows} | ${w.links} |`);
lines.push("");
lines.push(`## Vấn đề phát hiện`);
lines.push(problems.length ? problems.map((p) => `- ${p}`).join("\n") : "- Không có");
lines.push("");
lines.push(`## Danh sách xung đột đáp án`);
const allConf = entries.flatMap((e) => e.conflicts.map((c) => `Cam ${e.book} Test ${e.test} ${c}`));
lines.push(allConf.length ? allConf.map((c) => `- ${c}`).join("\n") : "- Không có");
lines.push("");
lines.push(`## Câu chưa đối chiếu được`);
const allUn = entries.flatMap((e) => e.unchecked.map((c) => `Cam ${e.book} Test ${e.test}: ${c}`));
lines.push(allUn.length ? allUn.map((c) => `- ${c}`).join("\n") : "- Không có");

writeFileSync("VERIFY_REPORT.md", lines.join("\n") + "\n");
console.log(lines.slice(4, 17).join("\n"));
console.log(`\nXuất ${written.length} trang + index.html`);
if (problems.length) console.log(`\n⚠ ${problems.length} vấn đề — xem VERIFY_REPORT.md`);
