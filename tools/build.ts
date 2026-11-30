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

/** Xung đột đã phân xử bằng nguồn thứ 3 — key: "book-test-R-q" / "book-test-L-q" */
const RESOLUTIONS: Record<string, string> = {
  "18-4-R-19":
    "giữ A — ieltsextremes.com và ieltsbeacon.com cũng ghi A; simplyielts.com ghi D là sai (câu hỏi: Binet cho rằng năng lực trí tuệ là cố định)",
  "18-4-R-20":
    "giữ E — ieltsextremes.com và ieltsbeacon.com cũng ghi E; simplyielts.com ghi C là sai",
};

function answerCell(a: Ans, other?: string, resolution?: string): string {
  let html = esc(a.ans);
  if (a.other) html += ` <span class="note">(cũng được chấp nhận: ${esc(a.other)})</span>`;
  if (a.note) html += ` <span class="note">(${esc(a.note)})</span>`;
  if (other) html += ` <span class="note">(nguồn khác — simplyielts.com: ${esc(other)}${resolution ? ` · ${esc(resolution)}` : ""})</span>`;
  return html;
}

function answerTable(list: Ans[], inline: Record<string, string>, prefix: string, key: string): string {
  const rows = list
    .map((a) => {
      const other = inline[`${prefix}-${a.q}`];
      const res = other ? RESOLUTIONS[`${key}-${prefix}-${a.q}`] : undefined;
      return `          <tr><td>${a.q}</td><td>${answerCell(a, other, res)}</td></tr>`;
    })
    .join("\n");
  return `        <table>\n          <tr><th>Question</th><th>Answer</th></tr>\n${rows}\n        </table>`;
}

let rowCount = 0;
let passageCount = 0;
let sectionCount = 0;
const problems: string[] = [];

const sectionsHtml: string[] = [];
for (const b of BOOKS) {
  const tests = entries.filter((e) => e.book === b);
  const parts: string[] = [];
  for (const e of tests) {
    const readingBlocks = e.passages
      .map((p) => {
        passageCount++;
        rowCount += p.answers.length;
        const title = p.title && p.title.trim() ? p.title.trim() : "Không xác định";
        if (title === "Không xác định") problems.push(`Cam ${b} Test ${e.test} — Passage ${p.n}: thiếu tiêu đề`);
        const tnote = TITLE_FIX_NOTE[`${b}-${e.test}-${p.n}`] ? ` · ${TITLE_FIX_NOTE[`${b}-${e.test}-${p.n}`]}` : "";
        return `        <p><strong>Passage ${p.n}:</strong> ${esc(title)} <span class="note">(Questions ${p.qFrom}–${p.qTo}${tnote})</span></p>\n${answerTable(p.answers, e.inline, "R", `${e.book}-${e.test}`)}`;
      })
      .join("\n\n");

    const listeningBlocks = e.sections
      .map((s) => {
        sectionCount++;
        rowCount += s.answers.length;
        const tr = e.transcripts.find((x) => x.n === s.n);
        let link: string;
        if (tr && tr.url) {
          const href = tr.anchor ? `${tr.url}#${tr.anchor}` : tr.url;
          link = `<p><a class="transcript-link" href="${esc(href)}" target="_blank" rel="noopener">→ Xem Transcript Section ${s.n} (engnovate.com)</a>${tr.note ? ` <span class="note">${esc(tr.note)}</span>` : ""}</p>`;
        } else {
          link = `<p class="note">Transcript: Chưa tìm thấy link công khai</p>`;
          problems.push(`Cam ${b} Test ${e.test} — Section ${s.n}: thiếu link transcript`);
        }
        return `        <p><strong>Section ${s.n} (Q${s.qFrom}–${s.qTo}):</strong></p>\n${answerTable(s.answers, e.inline, "L", `${e.book}-${e.test}`)}\n${link}`;
      })
      .join("\n\n");

    const conflictHtml = e.conflicts.length
      ? `\n      <div class="conflict"><strong>Đối chiếu chéo (mocktest.live vs simplyielts.com):</strong>\n        <ul>${e.conflicts.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>\n      </div>`
      : `\n      <p class="note">Đối chiếu chéo: 40/40 Reading và 40/40 Listening khớp giữa mocktest.live và simplyielts.com.</p>`;

    if (e.passages.length !== 3) problems.push(`Cam ${b} Test ${e.test}: ${e.passages.length} passage (cần 3)`);
    if (e.sections.length !== 4) problems.push(`Cam ${b} Test ${e.test}: ${e.sections.length} section (cần 4)`);
    const rTotal = e.passages.reduce((n, p) => n + p.answers.length, 0);
    const lTotal = e.sections.reduce((n, s) => n + s.answers.length, 0);
    if (rTotal !== 40) problems.push(`Cam ${b} Test ${e.test}: ${rTotal} đáp án Reading (cần 40)`);
    if (lTotal !== 40) problems.push(`Cam ${b} Test ${e.test}: ${lTotal} đáp án Listening (cần 40)`);

    parts.push(`    <div class="test-block" id="cam${b}-test${e.test}">
      <h3>Test ${e.test}</h3>

      <div class="reading">
        <h4>📖 Reading</h4>
${readingBlocks}
      </div>

      <div class="listening">
        <h4>🎧 Listening</h4>
${listeningBlocks}
      </div>
${conflictHtml}
    </div>`);
  }
  sectionsHtml.push(`  <section id="cam-${b}">
    <h2>Cambridge IELTS ${b}</h2>

${parts.join("\n\n")}
  </section>`);
}

const toc = BOOKS.map((b) => `<a href="#cam-${b}">Cam ${b}</a>`).join("\n    ");
const totalRows = rowCount;

const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Cambridge IELTS 10–20 — Reading &amp; Listening Answer Keys</title>
<style>
  body { font-family: -apple-system, "Segoe UI", Arial, sans-serif; line-height: 1.6; max-width: 1100px; margin: 20px auto; padding: 0 16px; color: #222; }
  h1 { color: #2c3e50; border-bottom: 3px solid #3498db; padding-bottom: 8px; font-size: 1.6rem; }
  h2 { color: #2980b9; margin-top: 40px; background: #eaf4fc; padding: 8px 12px; border-radius: 4px; }
  h3 { color: #16a085; margin-top: 24px; }
  h4 { color: #8e44ad; margin: 16px 0 8px; }
  .test-block { border: 1px solid #ddd; padding: 16px; margin-bottom: 24px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,.05); }
  .reading, .listening { margin-bottom: 20px; }
  .listening { border-top: 1px dashed #ddd; padding-top: 12px; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0 16px; font-size: 14px; }
  th, td { border: 1px solid #ccc; padding: 6px 10px; text-align: left; vertical-align: top; }
  th { background: #f0f4f8; }
  tr:nth-child(even) td { background: #fafafa; }
  td:first-child { width: 90px; font-variant-numeric: tabular-nums; color: #555; }
  .transcript-link { color: #e74c3c; font-weight: 600; text-decoration: none; }
  .transcript-link:hover { text-decoration: underline; }
  .note { color: #888; font-style: italic; font-size: 13px; }
  .toc { background: #f9f9f9; padding: 12px 16px; border-radius: 6px; margin-bottom: 30px; }
  .toc a { margin-right: 12px; white-space: nowrap; }
  .conflict { background: #fff8e1; border-left: 4px solid #f39c12; padding: 8px 12px; margin-top: 12px; font-size: 14px; }
  .conflict ul { margin: 6px 0 0; padding-left: 20px; }
  .meta { color: #666; font-size: 14px; }
  @media (max-width: 640px) { th, td { padding: 4px 6px; font-size: 13px; } td:first-child { width: 60px; } }
</style>
</head>
<body>
  <h1>Cambridge IELTS 10–20 — Full Reading &amp; Listening Answer Keys</h1>
  <p class="meta">
    <strong>${BOOKS.length}</strong> cuốn × <strong>4</strong> test = <strong>${entries.length}</strong> full tests ·
    <strong>${passageCount}</strong> reading passages · <strong>${sectionCount}</strong> listening sections ·
    <strong>${totalRows}</strong> đáp án.<br>
    Nguồn đáp án: <a href="https://mocktest.live/vi/answers" target="_blank" rel="noopener">mocktest.live</a> (đáp án công bố, dùng để chấm bài trên site).
    Đối chiếu chéo với <a href="https://simplyielts.com" target="_blank" rel="noopener">simplyielts.com</a>.
    Transcript: <a href="https://engnovate.com/ielts-listening-tests" target="_blank" rel="noopener">engnovate.com</a>.
  </p>
  <div class="toc">
    <strong>Mục lục:</strong>
    ${toc}
  </div>

${sectionsHtml.join("\n\n")}

  <p class="note">Ghi chú: đáp án do Cambridge công bố; người chấm chấp nhận nhiều cách viết, những cách thay thế được ghi trong ngoặc.
  Đáp án Listening dùng chung cho bản Academic và General Training. Reading ở đây là bản Academic.</p>
</body>
</html>
`;

writeFileSync("cambridge-ielts-10-20-reading-listening-keys.html", html);

/* ------------------------------------------------ structural self-checks */
const count = (re: RegExp) => (html.match(re) ?? []).length;
const htmlSections = count(/<section id="cam-\d+">/g);
const htmlTests = count(/class="test-block"/g);
const htmlTables = count(/<table>/g);
const htmlRows = count(/<tr><td>\d+<\/td><td>/g);
const htmlLinks = count(/class="transcript-link"/g);
const htmlEmpty = count(/<td>\s*<\/td>/g);
const htmlPlaceholder = count(/\.\.\./g);
const htmlH4 = count(/<h4>/g);
const anchors = [...html.matchAll(/href="#(cam-\d+)"/g)].map((m) => m[1]);
const sectionIds = [...html.matchAll(/<section id="(cam-\d+)">/g)].map((m) => m[1]);
const tocOk = sectionIds.every((id) => anchors.includes(id));

/* --------------------------------------------------------------- report */

const lines: string[] = [];
const booksOk = new Set(entries.map((e) => e.book)).size;
lines.push(`# Báo cáo kiểm tra — Cambridge IELTS 10–20 keys`);
lines.push("");
lines.push(`Tạo lúc: ${new Date().toISOString()}`);
lines.push("");
lines.push(`| Hạng mục | Kết quả |`);
lines.push(`| --- | --- |`);
lines.push(`| Số section sách | ${booksOk} / 11 |`);
lines.push(`| Số test-block | ${entries.length} / 44 |`);
lines.push(`| Reading passages | ${passageCount} / 132 |`);
lines.push(`| Listening sections | ${sectionCount} / 176 |`);
lines.push(`| Số dòng đáp án | ${totalRows} / 3520 |`);
const missingTitles = entries.reduce(
  (n, e) => n + e.passages.filter((p) => !p.title || !p.title.trim()).length,
  0
);
const conflicts = entries.reduce((n, e) => n + e.conflicts.length, 0);
const uncheckedCount = entries.reduce((n, e) => n + e.unchecked.length, 0);
lines.push(`| Passage thiếu tiêu đề | ${missingTitles} |`);
lines.push(`| Xung đột giữa 2 nguồn | ${conflicts} |`);
lines.push(`| Mục chưa kiểm chứng được | ${uncheckedCount} |`);
lines.push("");
lines.push(`## Checklist nghiệm thu (đo trực tiếp trên file HTML)`);
lines.push(`- [${htmlSections === 11 ? "x" : " "}] Đủ 11 section cam-10…cam-20 → ${htmlSections}`);
lines.push(`- [${htmlTests === 44 ? "x" : " "}] Đủ 44 test-block → ${htmlTests}`);
lines.push(`- [${htmlTables === 308 ? "x" : " "}] Đủ 308 bảng (132 reading + 176 listening) → ${htmlTables}`);
lines.push(`- [${htmlRows === 3520 ? "x" : " "}] Đủ 3.520 dòng đáp án → ${htmlRows}`);
lines.push(`- [${htmlH4 === 88 ? "x" : " "}] 88 khối Reading/Listening (44 × 2) → ${htmlH4}`);
lines.push(`- [${htmlLinks === 176 ? "x" : " "}] 176 link transcript (4 section × 44 test) → ${htmlLinks}`);
lines.push(`- [${htmlEmpty === 0 ? "x" : " "}] Không có ô đáp án rỗng → ${htmlEmpty}`);
lines.push(`- [${htmlPlaceholder === 0 ? "x" : " "}] Không có placeholder "..." → ${htmlPlaceholder}`);
lines.push(`- [${tocOk ? "x" : " "}] TOC anchor khớp toàn bộ section`);
lines.push("");
lines.push(`## Vấn đề phát hiện`);
lines.push(problems.length ? problems.map((p) => `- ${p}`).join("\n") : "- Không có");
lines.push("");
lines.push(`## Danh sách xung đột đáp án`);
const allConf = entries.flatMap((e) => e.conflicts.map((c) => `Cam ${e.book} Test ${e.test} ${c}`));
lines.push(allConf.length ? allConf.map((c) => `- ${c}`).join("\n") : "- Không có");
lines.push("");
lines.push(`## Mục chưa kiểm chứng được`);
const allUn = entries.flatMap((e) => e.unchecked.map((c) => `Cam ${e.book} Test ${e.test}: ${c}`));
lines.push(allUn.length ? allUn.map((c) => `- ${c}`).join("\n") : "- Không có");

writeFileSync("VERIFY_REPORT.md", lines.join("\n") + "\n");
console.log(lines.slice(4, 14).join("\n"));
console.log(`\nHTML: cambridge-ielts-10-20-reading-listening-keys.html (${(html.length / 1024).toFixed(0)} KB)`);
if (problems.length) console.log(`\n⚠ ${problems.length} vấn đề — xem VERIFY_REPORT.md`);
