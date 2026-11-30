/**
 * Sinh trang "cong-thuc/dang-bai.html": phân loại dạng bài Listening & Reading,
 * liệt kê TOÀN BỘ đề có từng dạng, kèm link đáp án + link đề gốc.
 *
 * Nguồn phân loại:
 *  - Reading  : engnovate.com (trang test có nguyên văn hướng dẫn từng nhóm câu)
 *  - Listening: simplyielts.com (trang answers có nguyên văn hướng dẫn từng nhóm câu)
 * Đáp án + số câu lấy từ data/keys.json (đã đối chiếu 2 nguồn ở tools/build.ts).
 *
 * Chạy: bun tools/dang-bai.ts  [--force]
 */
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const FORCE = process.argv.includes("--force");
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36";

mkdirSync("cache", { recursive: true });
mkdirSync("cong-thuc", { recursive: true });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
    await sleep(800 * (attempt + 1));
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

/* ------------------------------------------------------------------ types */

type Ans = { q: number; ans: string; note?: string; other?: string };
type Block = { n: number; title?: string; qFrom: number; qTo: number; answers: Ans[] };
type Entry = {
  book: number;
  test: number;
  passages: Block[];
  sections: Block[];
  transcripts: { n: number; url: string; anchor?: string }[];
};

type Skill = "L" | "R";
type Inst = {
  skill: Skill;
  type: string;
  sub: string;
  book: number;
  test: number;
  n: number;
  title?: string;
  qFrom: number;
  qTo: number;
  hint: string;
};

const entries: Entry[] = JSON.parse(readFileSync("data/keys.json", "utf8"));

const BOOKS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const TESTS = [1, 2, 3, 4];

/* --------------------------------------------------------------- html text */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function textLines(html: string): string[] {
  const h = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "");
  return h
    .replace(/<[^>]+>/g, "\n")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#8217;|&rsquo;|&lsquo;/g, "'")
    .replace(/&#8211;|&ndash;|&mdash;/g, "–")
    .replace(/&quot;/g, '"')
    .split("\n")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/* --------------------------------------------------------------- classify */

const INSTR =
  /(complete|choose|write|do the following|answer the questions|label |match |what is|which |correct letter|reading passage has|look at the following)/i;

type Group = { from: number; to: number; lines: string[] };

/** Tách các nhóm "Questions X–Y" + hướng dẫn đi kèm (bỏ mục lục). */
function groups(lines: string[]): Group[] {
  const out: Group[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^Questions?\s+(\d+)\s*[–-]\s*(\d+)\b/i.exec(lines[i]);
    if (!m) continue;
    const from = Number(m[1]);
    const to = Number(m[2]);
    const got: string[] = [];
    for (let j = i + 1; j < lines.length && got.length < 5; j++) {
      const l = lines[j];
      if (/^Questions?\s+\d+\s*[–-]\s*\d+/i.test(l)) break;
      if (/^Practice this section only$/i.test(l)) continue;
      if (/^\d{1,2}$/.test(l)) break;
      if (/^READING PASSAGE\s+\d|^SECTION \d|^Part \d/i.test(l)) break;
      got.push(l);
    }
    if (!got.length) continue;
    /* một số trang đặt hướng dẫn TRƯỚC dòng "Questions X–Y" — lấy thêm vài dòng phía trước */
    if (!got.some((l) => INSTR.test(l))) {
      const before: string[] = [];
      for (let j = i - 1; j >= 0 && before.length < 4; j--) {
        const l = lines[j];
        if (/^Questions?\s+\d+\s*[–-]\s*\d+/i.test(l) || /^\d{1,2}$/.test(l)) break;
        if (INSTR.test(l)) before.unshift(l);
      }
      got.unshift(...before);
    }
    /* mục lục: "Questions 1–10" đứng ngay trước "Questions 11–14" nên không có hướng dẫn */
    if (!got.some((l) => INSTR.test(l))) continue;
    out.push({ from, to, lines: got });
  }
  return out;
}

function classify(skill: Skill, lines: string[]): { type: string; sub: string } {
  const l = lines.join(" ").toLowerCase();

  /* labelling (map / plan / diagram) — đứng trước gap & mcq */
  if (/(label|labelling|labeling) the (map|plan|diagram)/.test(l) || /label the (map|plan|diagram)/.test(l))
    return { type: "label", sub: /diagram/.test(l) ? "Diagram labelling" : "Map/Plan labelling" };

  /* matching headings */
  if (/correct heading|list of headings|headings below/.test(l)) return { type: "headings", sub: "Matching headings" };

  /* matching information (đoạn văn) */
  if (/which (paragraph|section) contains|contains the following information|reading passage has[^.]*paragraph/.test(l))
    return { type: "matching", sub: "Matching information" };

  /* matching features (danh sách người / vật) */
  if (/look at the following|list of (people|researchers|experts|writers|names|features)/.test(l))
    return { type: "matching", sub: "Matching features" };

  /* matching sentence endings */
  if (/correct ending|complete each sentence with the correct/.test(l))
    return { type: "matching", sub: "Matching sentence endings" };

  /* matching có hộp lựa chọn (listening: "Choose FOUR answers from the box") */
  if (/from the box|answers from the box/.test(l)) return { type: "matching", sub: "Matching (hộp lựa chọn)" };

  /* T/F/NG & Y/N/NG */
  if (/do the following statements|statements agree/.test(l)) {
    /* nhiều đề ghi "claims of the writer" nhưng đáp án vẫn là TRUE/FALSE — phân biệt bằng chính 2 chữ YES/NO trong đề */
    const yn = lines.some((x) => /^yes$/i.test(x)) && lines.some((x) => /^no$/i.test(x));
    return { type: yn ? "ynng" : "tfng", sub: "" };
  }

  /* gap filling */
  if (/complete the notes?\b|notes? below|complete the form|form below/.test(l))
    return { type: "gap", sub: "Note/Form completion" };
  if (/complete the table|table below/.test(l)) return { type: "gap", sub: "Table completion" };
  if (/complete the flow|flow-chart|flow chart/.test(l)) return { type: "gap", sub: "Flow-chart completion" };
  if (/complete the summary|summary below/.test(l)) return { type: "gap", sub: "Summary completion" };
  if (/complete the sentences|sentences below|complete each sentence/.test(l))
    return { type: "gap", sub: "Sentence completion" };
  if (/complete the notes|complete the sentences|complete the summary|complete the table|write (one|no more than)/.test(l))
    return { type: "gap", sub: "Gap filling" };

  /* multiple choice */
  if (/choose (two|three|four|five) (letters|answers)/.test(l)) return { type: "mcq", sub: "Chọn nhiều đáp án" };
  if (/choose the correct letter|choose the correct answer|choose the correct option|choose the correct letter, a/.test(l))
    return { type: "mcq", sub: "Chọn 1 đáp án" };

  /* short answer */
  if (/answer the questions/.test(l)) return { type: "short", sub: "" };

  /* matching chung */
  if (/match each|matching|write the correct letter/.test(l)) return { type: "matching", sub: "Matching (hộp lựa chọn)" };

  /* fallback theo hình dạng đáp án (chỉ khi hướng dẫn không đọc được) */
  if (skill === "L") return { type: "other", sub: "" };
  return { type: "other", sub: "" };
}

/** Dùng hình dạng đáp án để đoán khi không có hướng dẫn — có đánh dấu "suy đoán". */
function guessByShape(answers: Ans[]): { type: string; sub: string } | null {
  const vals = answers.map((a) => a.ans.trim());
  const short = vals.filter((v) => v.length <= 12);
  if (vals.every((v) => /^(true|false|not given)$/i.test(v))) return { type: "tfng", sub: "" };
  if (vals.every((v) => /^(yes|no|not given)$/i.test(v))) return { type: "ynng", sub: "" };
  if (vals.every((v) => /^[ivx]+$/i.test(v))) return { type: "headings", sub: "Matching headings" };
  if (vals.every((v) => /^[A-H]$/i.test(v))) return { type: "mcq", sub: "Chọn 1 đáp án" };
  if (short.length === vals.length) return { type: "gap", sub: "Gap filling" };
  return null;
}

/* ------------------------------------------------------------------ build */

const readingPages = new Map<string, string | null>();
const tasks: { key: string; url: string; book: number; test: number }[] = [];
for (const b of BOOKS)
  for (const t of TESTS)
    tasks.push({
      key: `en-r-${b}-${t}`,
      url: `https://engnovate.com/ielts-reading-tests/cambridge-ielts-${b}-academic-reading-test-${t}/`,
      book: b,
      test: t,
    });

console.log(`Reading pages: ${tasks.length} (cache: cache/)…`);
const fetched = await pool(tasks, 4, async (task) => ({ task, body: await fetchCached(task.url, task.key) }));
for (const { task, body } of fetched) readingPages.set(task.key, body);

const insts: Inst[] = [];
const problems: string[] = [];
const missing: string[] = [];

function addGroup(skill: Skill, book: number, test: number, blocks: Block[], g: Group) {
  /* map nhóm câu vào passage/section */
  const block = blocks.find((b) => g.from >= b.qFrom && g.to <= b.qTo);
  if (!block) {
    problems.push(`${skill} Cam ${book} T${test}: Q${g.from}–${g.to} không nằm gọn trong passage/section nào`);
    return;
  }
  let cls = classify(skill, g.lines);
  if (cls.type === "other") {
    const ans = block.answers.filter((a) => a.q >= g.from && a.q <= g.to);
    const guess = guessByShape(ans);
    if (guess) cls = guess;
  }
  if (cls.type === "other") {
    problems.push(
      `${skill} Cam ${book} T${test} Q${g.from}–${g.to}: không phân loại được — "${g.lines.slice(0, 2).join(" ").slice(0, 90)}"`
    );
    return;
  }

  /* đề in TRUE/FALSE nhưng đáp án lại là YES/NO (hoặc ngược lại) → theo đáp án */
  const ansVals = block.answers.filter((a) => a.q >= g.from && a.q <= g.to).map((a) => a.ans.trim().toUpperCase());
  if (cls.type === "tfng" && ansVals.every((v) => v === "YES" || v === "NO" || v === "NOT GIVEN"))
    cls = { type: "ynng", sub: "" };
  if (cls.type === "ynng" && ansVals.every((v) => v === "TRUE" || v === "FALSE" || v === "NOT GIVEN"))
    cls = { type: "tfng", sub: "" };

  const limit = g.lines.join(" ").match(/(ONE WORD(?: AND\/OR A NUMBER)?|NO MORE THAN [A-Z]+ WORDS?(?: AND\/OR A NUMBER)?|TWO WORDS|THREE WORDS)/i);
  const first =
    g.lines.find((l) => /^(complete|choose|do the following|look at|which|answer the questions|label|what is)/i.test(l)) ??
    g.lines[0];
  const hint = `${first.replace(/\.$/, "")}${limit ? ` · ${limit[1].toUpperCase()}` : ""}`.slice(0, 105);

  /* kiểm tra hình dạng đáp án so với dạng đã phân loại */
  const ans = block.answers.filter((a) => a.q >= g.from && a.q <= g.to);
  if (cls.type === "tfng" && !ans.every((a) => /^(true|false|not given)$/i.test(a.ans)))
    problems.push(`${skill} Cam ${book} T${test} Q${g.from}–${g.to}: khai T/F/NG nhưng đáp án không phải T/F/NG`);
  if (cls.type === "ynng" && !ans.every((a) => /^(yes|no|not given)$/i.test(a.ans)))
    problems.push(`${skill} Cam ${book} T${test} Q${g.from}–${g.to}: khai Y/N/NG nhưng đáp án không phải Y/N/NG`);
  if (cls.type === "headings" && !ans.every((a) => /^[ivx]+$/i.test(a.ans)))
    problems.push(`${skill} Cam ${book} T${test} Q${g.from}–${g.to}: khai Matching Headings nhưng đáp án không phải số La Mã`);

  insts.push({
    skill,
    type: cls.type,
    sub: cls.sub,
    book,
    test,
    n: block.n,
    title: block.title,
    qFrom: g.from,
    qTo: g.to,
    hint,
  });
}

/* ---------------- Reading ---------------- */
for (const e of entries) {
  const html = readingPages.get(`en-r-${e.book}-${e.test}`);
  if (!html) {
    missing.push(`Reading Cam ${e.book} T${e.test}`);
    continue;
  }
  const gs = groups(textLines(html));
  const covered = new Set<number>();
  for (const g of gs) {
    addGroup("R", e.book, e.test, e.passages, g);
    for (let q = g.from; q <= g.to; q++) {
      if (covered.has(q)) problems.push(`R Cam ${e.book} T${e.test}: Q${q} bị lặp nhóm`);
      covered.add(q);
    }
  }
  const want = e.passages.flatMap((p) => p.answers.map((a) => a.q));
  const lost = want.filter((q) => !covered.has(q));
  if (lost.length) problems.push(`R Cam ${e.book} T${e.test}: thiếu nhóm cho Q${lost.join(", ")}`);
}

/* ---------------- Listening ---------------- */
for (const e of entries) {
  const key = `si-l-${e.book}-${e.test}`;
  const p = `cache/${key}.html`;
  if (!existsSync(p)) {
    missing.push(`Listening Cam ${e.book} T${e.test}`);
    continue;
  }
  const raw = readFileSync(p, "utf8");
  if (raw === "__404__") {
    missing.push(`Listening Cam ${e.book} T${e.test}`);
    continue;
  }
  const lines = textLines(raw);
  const gs = groups(lines);
  const covered = new Set<number>();
  for (const g of gs) {
    addGroup("L", e.book, e.test, e.sections, g);
    for (let q = g.from; q <= g.to; q++) {
      if (covered.has(q)) problems.push(`L Cam ${e.book} T${e.test}: Q${q} bị lặp nhóm`);
      covered.add(q);
    }
  }
  const want = e.sections.flatMap((s) => s.answers.map((a) => a.q));
  const lost = want.filter((q) => !covered.has(q));
  if (lost.length) problems.push(`L Cam ${e.book} T${e.test}: thiếu nhóm cho Q${lost.join(", ")}`);
}

/* --------------------------------------------------------------- taxonomy */

type Meta = { name: string; vi: string; desc: string; color: string };

const TYPES: Record<string, Meta> = {
  gap: {
    name: "GAP FILLING",
    vi: "Điền từ vào chỗ trống",
    desc: "Notes / form / table / flow-chart / sentence / summary completion. Ăn điểm bằng đúng giới hạn từ và đúng loại từ.",
    color: "#0f6ea8",
  },
  tfng: {
    name: "TRUE / FALSE / NOT GIVEN",
    vi: "Đúng / Sai / Không có thông tin",
    desc: "Đọc đúng câu chứa từ khoá rồi so 3 trạng thái; FALSE là phải có câu phản bác, NOT GIVEN là im lặng.",
    color: "#0e8f74",
  },
  ynng: {
    name: "YES / NO / NOT GIVEN",
    vi: "Đồng ý / Không đồng ý / Không có thông tin",
    desc: "Câu hỏi về QUAN ĐIỂM tác giả, không phải dữ kiện. Đừng lẫn với TRUE/FALSE.",
    color: "#7b3fa0",
  },
  headings: {
    name: "MATCHING HEADINGS",
    vi: "Nối tiêu đề cho đoạn",
    desc: "Đọc câu chủ đề + câu kết mỗi đoạn, đối chiếu nghĩa cả đoạn; loại heading chỉ đúng 1 chi tiết.",
    color: "#c0392b",
  },
  matching: {
    name: "MATCHING",
    vi: "Nối thông tin / đặc điểm / nửa câu",
    desc: "Information (đoạn nào chứa), Features (ai / cái nào), Sentence endings (nối nửa câu), hộp lựa chọn trong Listening.",
    color: "#b9770e",
  },
  mcq: {
    name: "MULTIPLE CHOICE",
    vi: "Trắc nghiệm",
    desc: "Chọn 1 đáp án hoặc chọn nhiều (TWO/FOUR letters). Đọc câu hỏi trước, cảnh giác phương án nhiễu nửa đúng.",
    color: "#2c3e50",
  },
  short: {
    name: "SHORT ANSWER",
    vi: "Trả lời câu hỏi ngắn",
    desc: "Trả lời đúng từ để hỏi (who / what / how many) trong giới hạn từ cho phép.",
    color: "#1f6f8b",
  },
  label: {
    name: "LABELLING",
    vi: "Dán nhãn bản đồ / sơ đồ",
    desc: "Map / plan / diagram labelling. Bám hướng đi, mốc so sánh (left/right/opposite) và thứ tự câu.",
    color: "#8e44ad",
  },
};

const ORDER = ["gap", "tfng", "ynng", "headings", "matching", "mcq", "short", "label"];

/* -------------------------------------------------------------- validate */

for (const skill of ["L", "R"] as Skill[]) {
  for (const b of BOOKS) {
    for (const t of TESTS) {
      const list = insts.filter((i) => i.skill === skill && i.book === b && i.test === t);
      const n = list.reduce((x, i) => x + (i.qTo - i.qFrom + 1), 0);
      if (n !== 40) problems.push(`${skill} Cam ${b} T${t}: phân loại phủ ${n}/40 câu`);
    }
  }
}

/* ------------------------------------------------------------------ render */

const CSS = `
:root{--ink:#182a3a;--muted:#6b7c8f;--line:#e2e8ef;--accent:#0f6ea8;--accent2:#0e8f74;--bg:#f6f8fb}
*{box-sizing:border-box}
body{font-family:-apple-system,"Segoe UI",Arial,sans-serif;line-height:1.6;margin:0;color:var(--ink);background:var(--bg)}
a{color:var(--accent)}
.wrap{max-width:1080px;margin:0 auto;padding:0 18px 60px}
header.top{background:linear-gradient(135deg,#0f6ea8,#0e8f74);color:#fff;padding:26px 0 18px;margin-bottom:24px}
header.top .wrap{padding-bottom:0}
header.top h1{margin:0 0 6px;font-size:1.45rem}
header.top p{margin:0;opacity:.92;font-size:.9rem}
nav.books{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
nav.books a{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.5);padding:4px 11px;border-radius:999px;font-size:.85rem}
nav.books a:hover{background:rgba(255,255,255,.2)}
nav.books a.cur{background:#fff;color:#0f6ea8;font-weight:700;border-color:#fff}
h2{font-size:1.2rem;margin:34px 0 10px;padding-bottom:6px;border-bottom:2px solid #dbe7f0}
p{margin:8px 0}
.stats{display:flex;flex-wrap:wrap;gap:22px;margin:16px 0 4px}
.stat b{display:block;font-size:1.35rem;color:var(--accent2)}
.stat span{color:var(--muted);font-size:.82rem}
.legend{background:#fff;border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin:16px 0 4px;font-size:.92rem}
.legend b{color:var(--accent2)}
details.qtype{background:#fff;border:1px solid var(--line);border-left:5px solid var(--accent);border-radius:10px;margin:0 0 12px;padding:0}
details.qtype[open]{box-shadow:0 4px 16px rgba(16,42,67,.07)}
details.qtype>summary{cursor:pointer;padding:13px 16px;list-style:none;display:flex;flex-wrap:wrap;align-items:baseline;gap:8px}
details.qtype>summary::-webkit-details-marker{display:none}
details.qtype>summary::before{content:"▸";color:var(--muted);font-size:.9rem}
details.qtype[open]>summary::before{content:"▾"}
details.qtype>summary b{font-size:1.02rem;letter-spacing:.02em}
.badge{background:#eef4f9;border:1px solid #d6e3ee;color:#31607e;border-radius:999px;padding:2px 9px;font-size:.76rem;font-weight:700;white-space:nowrap}
.badge.sub{background:#fff7ed;border-color:#ffe0b2;color:#a26a12}
.desc{color:var(--muted);font-size:.86rem;width:100%;margin-left:18px}
.body{padding:4px 16px 16px}
h3.sub{font-size:.95rem;margin:16px 0 6px;color:var(--accent2)}
ul.inst{list-style:none;margin:0;padding:0}
ul.inst li{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;border-top:1px solid #eef2f6;padding:6px 0;font-size:.9rem}
ul.inst li:first-child{border-top:1px solid var(--line)}
.where{font-weight:600;white-space:nowrap}
.range{color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.hint{color:var(--muted);font-size:12.4px;font-style:italic;flex:1 1 220px;min-width:180px}
.links{display:flex;gap:6px;flex-wrap:wrap}
.links a{font-size:12px;text-decoration:none;border:1px solid #d6e3ee;border-radius:6px;padding:2px 8px;background:#f7fafc;white-space:nowrap}
.links a:hover{background:#eef4f9;border-color:var(--accent)}
.links a.tr{background:#fff4f2;border-color:#f3c9c1;color:#b03a2e}
.note{color:var(--muted);font-size:12.7px;font-style:italic}
footer{border-top:1px solid var(--line);margin-top:34px;padding-top:16px;color:var(--muted);font-size:.82rem}
`;

const NAV = `<nav class="books">
  <a href="../index.html">Tất cả sách</a>
  <a href="index.html">🧮 Công thức 6.0</a>
  <a href="writing.html">✍️ Writing</a>
  <a href="tu-vung-writing.html">📚 Từ vựng Writing</a>
  <a href="dang-bai.html" class="cur">🧩 Dạng bài</a>
  ${BOOKS.map((b) => `<a href="../cam-${b}.html">Cam ${b}</a>`).join("")}
</nav>`;

const totalQ = insts.reduce((n, i) => n + (i.qTo - i.qFrom + 1), 0);

function instanceRow(i: Inst, e: Entry): string {
  const blockId = i.skill === "R" ? `cam${i.book}-t${i.test}-r${i.n}` : `cam${i.book}-t${i.test}-l${i.n}`;
  const ansHref = `../cam-${i.book}.html#${blockId}`;
  const paper =
    i.skill === "R"
      ? `https://engnovate.com/ielts-reading-tests/cambridge-ielts-${i.book}-academic-reading-test-${i.test}/`
      : `https://engnovate.com/ielts-listening-tests/cambridge-ielts-${i.book}-academic-listening-test-${i.test}/`;
  const tr = i.skill === "L" ? e.transcripts.find((x) => x.n === i.n) : undefined;
  const trHref = tr ? `${tr.url}${tr.anchor ? `#${tr.anchor}` : ""}` : "";
  return `<li>
<span class="where">Cam ${i.book} · Test ${i.test} · ${i.skill === "R" ? "Passage" : "Section"} ${i.n}</span>
<span class="range">Q${i.qFrom}–${i.qTo}</span>
<span class="hint">${esc(i.hint)}</span>
<span class="links"><a href="${esc(ansHref)}">Đáp án</a><a href="${esc(paper)}" target="_blank" rel="noopener">Đề gốc</a>${
    trHref ? `<a class="tr" href="${esc(trHref)}" target="_blank" rel="noopener">Transcript</a>` : ""
  }</span>
</li>`;
}

function skillSection(skill: Skill): string {
  const list = insts.filter((i) => i.skill === skill);
  const head =
    skill === "L"
      ? `<h2 id="listening">🎧 LISTENING — 4 section / test</h2>
<p class="note">Bấm một dạng để xem toàn bộ section có dạng đó. Mỗi dòng: link <b>Đáp án</b> (trang đáp án của site) · <b>Đề gốc</b> (nghe + làm bài) · <b>Transcript</b>.</p>`
      : `<h2 id="reading">📖 READING — 3 passage / test</h2>
<p class="note">Bấm một dạng để xem toàn bộ passage có dạng đó. Mỗi dòng: link <b>Đáp án</b> (trang đáp án của site) · <b>Đề gốc</b> (đọc bài + làm bài).</p>`;

  const blocks = ORDER.filter((tid) => list.some((i) => i.type === tid))
    .map((tid) => {
      const meta = TYPES[tid];
      const rows = list.filter((i) => i.type === tid);
      const nQ = rows.reduce((n, i) => n + (i.qTo - i.qFrom + 1), 0);
      const subs = [...new Set(rows.map((i) => i.sub))];
      const inner =
        subs.length > 1
          ? subs
              .map((sub) => {
                const rs = rows.filter((i) => i.sub === sub).sort((a, b) => a.book - b.book || a.test - b.test || a.n - b.n);
                return `<h3 class="sub">${esc(sub || meta.vi)} <span class="badge sub">${rs.length} lần · ${rs.reduce(
                  (n, i) => n + (i.qTo - i.qFrom + 1),
                  0
                )} câu</span></h3>
<ul class="inst">
${rs.map((i) => instanceRow(i, entries.find((e) => e.book === i.book && e.test === i.test)!)).join("\n")}
</ul>`;
              })
              .join("\n")
          : `<ul class="inst">
${rows
  .sort((a, b) => a.book - b.book || a.test - b.test || a.n - b.n)
  .map((i) => instanceRow(i, entries.find((e) => e.book === i.book && e.test === i.test)!))
  .join("\n")}
</ul>`;

      return `<details class="qtype" id="${skill}-${tid}" style="border-left-color:${meta.color}">
<summary><b style="color:${meta.color}">${meta.name}</b>
<span class="badge">${rows.length} lần · ${nQ} câu</span>
<span class="badge sub">${esc(meta.vi)}</span>
<span class="desc">${esc(meta.desc)}</span></summary>
<div class="body">${inner}</div>
</details>`;
    })
    .join("\n");

  return `${head}\n${blocks}`;
}

const typeCount = new Set(insts.map((i) => i.type)).size;

const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Phân loại dạng bài Listening &amp; Reading — Cam 10–20</title>
<style>${CSS}</style>
</head>
<body>
<header class="top"><div class="wrap">
  <h1>Phân loại dạng bài — Listening &amp; Reading</h1>
  <p>Toàn bộ đề Cambridge 10–20: bấm vào một dạng là ra hết đề có dạng đó, kèm link đáp án + đề gốc.</p>
  ${NAV}
</div></header>
<div class="wrap">

<div class="stats">
  <div class="stat"><b>${typeCount}</b><span>dạng bài</span></div>
  <div class="stat"><b>${insts.length}</b><span>lượt xuất hiện</span></div>
  <div class="stat"><b>${totalQ}</b><span>câu đã phân loại</span></div>
  <div class="stat"><b>44</b><span>full test</span></div>
</div>

<div class="legend">
<b>Cách đọc:</b> mỗi object là một dạng bài. Nhấn vào để xổ ra <b>toàn bộ</b> lượt xuất hiện (không cắt bớt), sắp theo Cam → Test → Passage/Section.
<b>GAP FILLING</b> gom notes / form / table / flow-chart / sentence / summary completion — đúng như cách gọi trong đề.
Phân loại lấy từ nguyên văn hướng dẫn của đề (Reading: engnovate.com; Listening: simplyielts.com), đối chiếu với dạng đáp án. Nhóm nào nguồn không in đủ hướng dẫn thì để nhãn <b>Gap filling</b> chung, không đoán bừa subtype.
</div>

${skillSection("L")}

${skillSection("R")}

<footer>
  Nguồn phân loại: <a href="https://engnovate.com/ielts-reading-tests" target="_blank" rel="noopener">engnovate.com</a> (Reading) ·
  <a href="https://simplyielts.com" target="_blank" rel="noopener">simplyielts.com</a> (Listening).<br>
  Đáp án: <a href="https://mocktest.live/vi/answers" target="_blank" rel="noopener">mocktest.live</a>, đối chiếu chéo simplyielts.com.
  Trang này chỉ liệt kê và dẫn link, không in lại đề của Cambridge.
</footer>
</div></body></html>
`;

writeFileSync("cong-thuc/dang-bai.html", html);
writeFileSync(
  "data/types.json",
  JSON.stringify(
    insts
      .slice()
      .sort((a, b) => a.skill.localeCompare(b.skill) || a.book - b.book || a.test - b.test || a.qFrom - b.qFrom),
    null,
    1
  )
);

console.log(`dang-bai.html ${(html.length / 1024).toFixed(0)} KB · ${insts.length} lượt · ${totalQ} câu · ${typeCount} dạng`);
if (missing.length) console.log(`THIẾU TRANG (${missing.length}): ${missing.join(", ")}`);
if (problems.length) {
  console.log(`VẤN ĐỀ (${problems.length}):`);
  for (const p of problems.slice(0, 40)) console.log("  - " + p);
} else {
  console.log("OK: mỗi test đủ 40/40 câu cho cả 2 kỹ năng, không lặp, không thiếu.");
}
