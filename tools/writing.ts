/**
 * Sinh 2 trang riêng:
 *   cong-thuc/writing.html        — công thức (không chứa từ vựng)
 *   cong-thuc/tu-vung-writing.html — từ vựng Writing (tách riêng theo yêu cầu)
 */
import { writeFileSync, mkdirSync } from "node:fs";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CSS = `
:root{--ink:#182a3a;--muted:#6b7c8f;--line:#e2e8ef;--accent:#0f6ea8;--accent2:#0e8f74;--bg:#f6f8fb}
*{box-sizing:border-box}
body{font-family:-apple-system,"Segoe UI",Arial,sans-serif;line-height:1.65;margin:0;color:var(--ink);background:var(--bg)}
a{color:var(--accent)}
.wrap{max-width:1080px;margin:0 auto;padding:0 18px 60px}
header.top{background:linear-gradient(135deg,#7b3fa0,#0f6ea8);color:#fff;padding:26px 0 18px;margin-bottom:26px}
header.top.vocab{background:linear-gradient(135deg,#0e8f74,#0f6ea8)}
header.top .wrap{padding-bottom:0}
header.top h1{margin:0 0 6px;font-size:1.45rem}
header.top p{margin:0;opacity:.92;font-size:.92rem}
nav.books{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
nav.books a{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.5);padding:4px 11px;border-radius:999px;font-size:.85rem}
nav.books a:hover{background:rgba(255,255,255,.2)}
nav.books a.cur{background:#fff;color:#0f6ea8;font-weight:700;border-color:#fff}
h2{font-size:1.18rem;margin:34px 0 10px;padding-bottom:6px;border-bottom:2px solid #dbe7f0}
h3{font-size:1rem;margin:22px 0 8px;color:var(--accent2)}
p{margin:8px 0}
table{border-collapse:collapse;width:100%;font-size:13.8px;margin:10px 0 4px;background:#fff}
th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}
th{background:#eef4f9;font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
tr:nth-child(even) td{background:#fbfcfd}
.formula{background:#0f172a;color:#e8f1f8;border-radius:10px;padding:14px 16px;font-family:ui-monospace,Consolas,monospace;font-size:13px;line-height:1.75;overflow-x:auto;margin:10px 0 16px;white-space:pre-wrap}
.formula b{color:#7dd3a8;font-weight:600}
.formula i{color:#f0b37e;font-style:normal}
.tip{background:#fff;border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:8px;padding:10px 14px;margin:12px 0;font-size:.94rem}
.badge{display:inline-block;background:#fff3cd;color:#8a6d3b;border:1px solid #ffe08a;padding:3px 10px;border-radius:999px;font-size:.8rem;font-weight:700;margin-left:8px;vertical-align:middle}
.note{color:var(--muted);font-size:12.6px;font-style:italic}
.grid2{display:grid;grid-template-columns:1fr;gap:14px}
@media(min-width:860px){.grid2{grid-template-columns:1fr 1fr}}
ul,ol{margin:8px 0 8px 20px;padding:0}
li{margin:5px 0}
footer{border-top:1px solid var(--line);margin-top:36px;padding-top:16px;color:var(--muted);font-size:.82rem}
`;

const NAV = (cur: string) => `<nav class="books">
  <a href="../index.html">Tất cả sách</a>
  <a href="index.html"${cur === "ct" ? ' class="cur"' : ""}>🧮 Công thức 6.0</a>
  <a href="writing.html"${cur === "w" ? ' class="cur"' : ""}>✍️ Writing</a>
  <a href="tu-vung-writing.html"${cur === "v" ? ' class="cur"' : ""}>📚 Từ vựng Writing</a>
  <a href="dang-bai.html">🧩 Dạng bài</a>
  ${[10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((b) => `<a href="../cam-${b}.html">Cam ${b}</a>`).join("")}
</nav>`;

const HEAD = (title: string, sub: string, cur: string, vocab = false) => `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<style>${CSS}</style>
</head>
<body>
<header class="top${vocab ? " vocab" : ""}"><div class="wrap">
  <h1>${esc(title)} <span class="badge">0đ — miễn phí</span></h1>
  <p>${esc(sub)}</p>
  ${NAV(cur)}
</div></header>
<div class="wrap">`;

const FOOT = `<footer>
  Trang phương pháp — không chứa đề, không chứa bài mẫu của Cambridge. Đáp án tra tại <a href="../index.html">mục lục Cam 10–20</a>.<br>
  Từ vựng Writing nằm riêng ở <a href="tu-vung-writing.html">tu-vung-writing.html</a>; công thức nằm ở <a href="writing.html">writing.html</a>.
</footer></div></body></html>`;

/* ============================ 1. CÔNG THỨC WRITING ============================ */

const T1 = `        <h3>Công thức 4 đoạn (Academic Task 1)</h3>
<div class="formula"><b>Đoạn 1 — Mở bài (1 câu):</b>
The <i>[chart type]</i> <b>illustrates / compares / shows</b> <i>[what]</i> <b>in / between</b> <i>[place]</i> <b>from</b> <i>[year]</i> <b>to</b> <i>[year]</i>.

<b>Đoạn 2 — Overview (2 câu, KHÔNG có số liệu):</b>
<b>Overall,</b> it is clear that <i>[xu hướng chung 1]</i>. <b>In addition,</b> <i>[xu hướng chung 2]</i>.

<b>Đoạn 3 — Chi tiết nhóm A:</b>
<b>In</b> <i>[năm]</i>, <i>[đối tượng 1]</i> <b>stood at</b> <i>[số]</i>, <b>while</b> <i>[đối tượng 2]</i> <b>accounted for</b> <i>[số]</i>. <b>By</b> <i>[năm sau]</i>, <i>[đối tượng 1]</i> <b>had risen to</b> <i>[số]</i>, <b>a rise of</b> <i>[số]%</i>.

<b>Đoạn 4 — Chi tiết nhóm B:</b>
<b>By contrast,</b> <i>[đối tượng 3]</i> <b>fell from</b> <i>[số]</i> <b>to</b> <i>[số]</i>. <b>The most striking feature is that</b> <i>[điểm nổi bật]</i>.</div>
<p class="note">Quy tắc: 160–180 từ; overview bắt buộc có (thiếu overview là mất điểm Task Achievement ngay); body chia theo NHÓM, không kể lần lượt từng năm.</p>

        <h3>Công thức riêng cho từng loại biểu đồ</h3>
<table>
  <tr><th style="width:22%">Loại</th><th>Câu khung</th></tr>
  <tr><td><strong>Có thời gian</strong><br><span class="note">line, bar theo năm, table</span></td>
      <td>Dùng thì quá khứ + <em>had + V3</em> cho mốc sau: “In 1990, X stood at 20%. By 2010, it <strong>had doubled</strong> to 40%.” Bắt buộc có: <em>rose / fell / remained stable / fluctuated / peaked at / hit a low of</em>.</td></tr>
  <tr><td><strong>Không thời gian</strong><br><span class="note">pie, bar so sánh</span></td>
      <td>Hiện tại đơn + so sánh: “X <strong>accounts for</strong> the largest share (45%), <strong>followed by</strong> Y at 30%.” Không dùng <em>increased</em> khi đề không có mốc thời gian.</td></tr>
  <tr><td><strong>Process / Diagram</strong></td>
      <td>Bị động + trình tự: “First, the beans <strong>are harvested</strong>. They <strong>are then dried</strong> before <strong>being roasted</strong>. Finally, the product <strong>is packaged</strong>.” Đếm số bước, chia 2 đoạn theo nửa quy trình.</td></tr>
  <tr><td><strong>Map</strong></td>
      <td>So sánh 2 bản đồ, bị động + vị trí: “The farmland <strong>in the north</strong> <strong>has been replaced by</strong> a housing estate. A new road <strong>was built</strong> <strong>to the east of</strong> the river.”</td></tr>
</table>`;

const T1GT = `        <h3>Công thức lá thư (General Training Task 1)</h3>
<div class="formula"><b>Đoạn 1 — Chào + lý do viết (2 câu):</b>
Dear <i>[Sir/Madam | Mr Smith | Anna]</i>,
I am writing <b>to</b> <i>[complain about / ask for information about / thank you for]</i> <i>[việc gì]</i>.

<b>Đoạn 2 — Chi tiết 1 (3–4 câu):</b> nêu tình huống cụ thể (khi nào, ở đâu, chuyện gì).

<b>Đoạn 3 — Chi tiết 2 + yêu cầu (2–3 câu):</b>
<b>I would be grateful if you could</b> <i>[yêu cầu]</i>. <b>I look forward to</b> <i>[hearing from you / your reply]</i>.

<b>Đoạn 4 — Kết (1 câu):</b>
<b>Yours faithfully,</b> <i>[Sir/Madam]</i> · <b>Yours sincerely,</b> <i>[có tên]</i> · <b>Best wishes,</b> <i>[thân mật]</i></div>
<p class="note">150+ từ, 3 bullet của đề phải được trả lời đủ — thiếu 1 bullet là mất điểm Task Achievement.</p>`;

const T2TYPES: [string, string][] = [
  [
    "Opinion — Agree / Disagree",
    `Mở: “<b>While some people argue that</b> [quan điểm], <b>I believe that</b> [quan điểm của bạn] <b>because</b> [lý do 1] <b>and</b> [lý do 2].<br>
     Body 1: “<b>The main reason why I support this view is that</b> …” → giải thích → ví dụ.<br>
     Body 2: “<b>In addition,</b> …” → giải thích → ví dụ.<br>
     Kết: “<b>In conclusion, although</b> [nhượng bộ], <b>I firmly believe that</b> [khẳng định lại].”`,
  ],
  [
    "Discussion — Bàn cả hai quan điểm",
    `Mở: “<b>Some people think</b> [view A], <b>whereas others believe</b> [view B]. <b>This essay will discuss both views before giving my own opinion.</b>”<br>
     Body 1: “<b>On the one hand, supporters of</b> [A] <b>argue that</b> …” (2 lý do + ví dụ).<br>
     Body 2: “<b>On the other hand,</b> …” (2 lý do + ví dụ).<br>
     Kết: “<b>In conclusion, while both views have merit, I tend to side with</b> [A/B] <b>because</b> …”`,
  ],
  [
    "Advantages / Disadvantages",
    `Mở: “<b>This essay will examine the main benefits and drawbacks of</b> [chủ đề].”<br>
     Body 1: “<b>The most significant advantage is that</b> …” + ví dụ.<br>
     Body 2: “<b>However, this also brings certain drawbacks, the most obvious being that</b> …” + ví dụ.<br>
     Kết: “<b>Overall, the benefits outweigh the drawbacks, provided that</b> …” (hoặc ngược lại — phải chọn một bên).`,
  ],
  [
    "Problem / Solution",
    `Mở: “<b>It is true that</b> [vấn đề]. <b>This essay will outline the main causes of this problem and suggest some practical solutions.</b>”<br>
     Body 1: 2 nguyên nhân, mỗi nguyên nhân 1 ví dụ.<br>
     Body 2: 2 giải pháp, mỗi giải pháp nói RÕ ai làm (governments / schools / individuals).<br>
     Kết: “<b>In conclusion, unless</b> [điều kiện], <b>the situation is unlikely to improve.</b>”`,
  ],
  [
    "Two-part question (2 câu hỏi)",
    `Mở: paraphrase 2 câu hỏi thành 1 câu + “<b>This essay will answer both questions.</b>”<br>
     Body 1 trả lời câu hỏi 1 (2 lý do + ví dụ).<br>
     Body 2 trả lời câu hỏi 2 (2 lý do + ví dụ).<br>
     Kết: tóm 2 câu trả lời trong 1–2 câu.`,
  ],
];

const T2 = `        <h3>Công thức 4 đoạn (Task 2 — dùng cho mọi dạng)</h3>
<div class="formula"><b>Đoạn 1 — Mở bài (2 câu):</b>
Câu 1 paraphrase đề (đổi 3 từ: danh từ → động từ, đổi chủ ngữ, đổi trật tự).
Câu 2 = thesis: <b>This essay will</b> <i>[discuss both views / argue that … / outline the causes and solutions]</i>.

<b>Đoạn 2 — Body 1 (5–6 câu):</b>
<b>Topic sentence:</b> <i>[1 lý do bạn mạnh nhất]</i> ·
<b>Giải thích:</b> <i>[tại sao đúng]</i> ·
<b>Ví dụ:</b> <b>For example,</b> <i>[ví dụ cụ thể]</i> ·
<b>Hệ quả:</b> <b>As a result,</b> <i>[kết quả]</i> ·
<b>Nối:</b> <b>This is particularly true for</b> <i>[nhóm nào]</i>.

<b>Đoạn 3 — Body 2 (5–6 câu):</b> cấu trúc y hệt, mở bằng <b>Another reason / On the other hand / A further advantage is</b> …

<b>Đoạn 4 — Kết bài (2 câu):</b>
<b>In conclusion,</b> <i>[tóm ý, KHÔNG thêm ý mới]</i>. <b>I believe that</b> <i>[quan điểm rõ ràng]</i>.</div>
<p class="note">260–290 từ. 4–5 đoạn. Mỗi body paragraph phải có ĐÚNG 1 ý chính + 1 ví dụ — nhồi 3 ý vào 1 đoạn là mất điểm Coherence.</p>`;

const T2ROWS = T2TYPES.map(
  ([name, body]) => `<tr><td><strong>${esc(name)}</strong></td><td>${body}</td></tr>`
).join("\n");

const TIMING = `<table>
  <tr><th style="width:16%">Thời gian</th><th>Việc</th></tr>
  <tr><td>0–3 phút</td><td>Task 2: đọc đề, gạch 3 ý, viết dàn bài 4 đoạn bằng 6–8 từ khoá (không viết câu).</td></tr>
  <tr><td>3–33 phút</td><td>Task 2: viết thẳng, không sửa câu trong lúc viết.</td></tr>
  <tr><td>33–37 phút</td><td>Task 2: đếm từ, kiểm tra mạo từ / số ít–nhiều / thì.</td></tr>
  <tr><td>37–57 phút</td><td>Task 1: 2 phút đọc số liệu → viết 4 đoạn.</td></tr>
  <tr><td>57–60 phút</td><td>Rà cả 2 bài: chính tả, dấu câu, viết tắt, đếm từ lần cuối.</td></tr>
</table>`;

const CHECK = [
  "Đếm từ: Task 1 ≥ 150, Task 2 ≥ 250 (thiếu từ bị trừ điểm Task Response, đừng mạo hiểm viết 245).",
  "Mỗi đoạn body có đúng 1 ý chính, không lan man sang ý thứ hai.",
  "Không viết tắt (don't → do not), không dùng “etc.”, không gạch đầu dòng, không viết số ở đầu câu — viết chữ.",
  "Task 1: có overview, không đưa số liệu vào overview, không nêu nguyên nhân (đề không cho dữ kiện để giải thích).",
  "Task 2: quan điểm phải xuất hiện ở mở bài VÀ kết bài, giống nhau.",
  "Kiểm 5 lỗi mất điểm rẻ nhất: mạo từ (a/an/the), số ít–nhiều (information không có s), giới từ (depend ON), thì trong câu có 'since', chủ ngữ–động từ (people IS → are).",
  "Không học thuộc bài mẫu: giám khảo nhận ra ngay và bài không khớp đề là 5.0.",
];

const checkItems = CHECK.map((c) => `<li>${esc(c)}</li>`).join("\n");

const writingHtml =
  HEAD("Công thức chém đẹp Writing", "Công thức từng đoạn, từng dạng đề · không có từ vựng ở trang này", "w") +
  `
<div class="tip"><strong>Trang này chỉ có công thức.</strong> Từ vựng, linking words, collocation nằm ở
<a href="tu-vung-writing.html">tu-vung-writing.html</a> — mở song song khi viết.</div>

<h2>1. Band 6.0 Writing cần gì (4 tiêu chí, mỗi cái 25%)</h2>
<table>
  <tr><th style="width:26%">Tiêu chí</th><th>Mức 6.0 nghĩa là</th><th style="width:34%">Cách ăn điểm nhanh</th></tr>
  <tr><td><strong>Task Response</strong></td><td>Trả lời ĐỦ các phần của đề, có quan điểm rõ, có ý phát triển nhưng có chỗ chung chung.</td><td>Đọc đề 3 lần, gạch đúng số câu hỏi/bullet. Đề 2 câu hỏi → 2 body, mỗi body trả lời 1 câu.</td></tr>
  <tr><td><strong>Coherence &amp; Cohesion</strong></td><td>Chia đoạn hợp lý (4–5 đoạn), có từ nối nhưng đôi chỗ máy móc.</td><td>Mỗi đoạn 1 ý. Dùng 5–7 từ nối, không nhồi 15 từ nối.</td></tr>
  <tr><td><strong>Lexical Resource</strong></td><td>Đủ vốn từ cho chủ đề, có lỗi nhưng không cản nghĩa.</td><td>Mỗi body 2–3 cụm collocation đúng chủ đề (xem file từ vựng).</td></tr>
  <tr><td><strong>Grammatical Range</strong></td><td>Có câu đơn + câu phức, lỗi ngữ pháp không gây hiểu nhầm.</td><td>Mỗi đoạn ít nhất 1 câu có <em>although / which / because / if</em>.</td></tr>
</table>

<h2>2. Task 1 — Academic (150+ từ, 20 phút)</h2>
${T1}

<h2>3. Task 1 — General Training: lá thư (150+ từ, 20 phút)</h2>
${T1GT}

<h2>4. Task 2 — 250+ từ, 40 phút: công thức chung</h2>
${T2}

<h2>5. Công thức riêng cho 5 dạng đề Task 2</h2>
<table>
  <tr><th style="width:22%">Dạng đề</th><th>Khung câu</th></tr>
  ${T2ROWS}
</table>

<h2>6. Phân bổ 60 phút</h2>
${TIMING}

<h2>7. Checklist trước khi nộp</h2>
<ul>
${checkItems}
</ul>

<div class="tip"><strong>Cách luyện để 6.0 là chắc:</strong> viết 1 bài Task 2 trong 40 phút → tự chấm theo 4 tiêu chí ở mục 1 → sửa đúng 1 lỗi lặp lại nhiều nhất → viết lại cùng đề đó. Viết lại cùng đề hiệu quả hơn viết 10 đề mới.</div>
` +
  FOOT +
  "\n";

/* ============================ 2. TỪ VỰNG WRITING ============================ */

const LINKING: [string, string, string][] = [
  ["Thêm ý", "In addition, Moreover, Furthermore, What is more", "Đừng dùng 3 từ này liên tiếp trong 1 đoạn — mỗi đoạn 1 lần là đủ."],
  ["Đối lập", "However, Nevertheless, By contrast, On the other hand, Whereas, While", "However + dấu phẩy. Whereas/While nối 2 mệnh đề trong 1 câu."],
  ["Nguyên nhân", "because of, due to, owing to, as a result of", "due to + danh từ/V-ing, KHÔNG + mệnh đề."],
  ["Kết quả", "therefore, consequently, as a result, this leads to, which means that", "As a result, + mệnh đề."],
  ["Ví dụ", "For example, For instance, such as, A case in point is", "For example, + mệnh đề; such as + danh từ."],
  ["Nhượng bộ", "Although, Even though, Despite, In spite of, Admittedly", "Although + mệnh đề; Despite + danh từ/V-ing."],
  ["Trình tự", "First, Next, Then, After that, Finally", "Chỉ dùng cho process/map, không dùng cho essay."],
  ["Kết luận", "In conclusion, To sum up, Overall", "Chỉ 1 lần, ở đoạn cuối. Không dùng 'In a nutshell' (quá informal)."],
  ["Nhấn mạnh", "In particular, Especially, Above all, Indeed", "Đặt đầu câu khi muốn làm nổi bật ý quan trọng nhất."],
];

const TREND: [string, string][] = [
  ["Tăng", "rise, increase, grow, climb, go up, surge (mạnh), soar (rất mạnh)"],
  ["Giảm", "fall, decrease, decline, drop, go down, plummet (mạnh), dip (nhẹ)"],
  ["Không đổi", "remain stable, stay constant, level off, plateau"],
  ["Dao động", "fluctuate, vary, oscillate"],
  ["Đỉnh / đáy", "peak at, reach a peak of, hit a low of, bottom out"],
  ["Mức độ", "slightly, gradually, steadily, significantly, sharply, dramatically, marginally"],
  ["Gấp bội", "double, triple, quadruple, halve"],
  ["Danh từ đi kèm", "a rise of 10%, a sharp fall in, a steady increase in, a slight drop"],
];

const T1WORDS: [string, string][] = [
  ["Số liệu", "stand at, account for, constitute, make up, represent, comprise"],
  ["So sánh hơn", "higher than, twice as many as, three times the figure for, compared with"],
  ["So sánh nhất", "the highest, the largest share, the most popular, the lowest figure"],
  ["Vị trí thứ", "followed by, respectively, in second place, the remainder"],
  ["Tổng", "in total, overall, a total of, just under / just over, approximately, roughly"],
];

const ESSAY: [string, string][] = [
  ["Nêu quan điểm", "I believe that, In my view, From my perspective, I would argue that"],
  ["Đồng ý một phần", "While I accept that …, I would argue that …"],
  ["Phản đối", "This argument is unconvincing because …, I disagree with the view that …"],
  ["Nêu lý do", "The main reason is that, This is largely because, One explanation is that"],
  ["Nêu hệ quả", "As a result, This means that, The consequence is that, which ultimately leads to"],
  ["Đưa ví dụ", "For example, For instance, A clear example is, This can be seen in"],
  ["Nhượng bộ rồi bác", "Admittedly, … However, …; It is true that …, but …"],
  ["Kết luận", "In conclusion, To conclude, On balance, I therefore believe that"],
];

const TOPICS: [string, string][] = [
  ["Education", "compulsory education, curriculum, academic performance, critical thinking, rote learning, tuition fees, vocational training, lifelong learning"],
  ["Environment", "carbon emissions, renewable energy, fossil fuels, climate change, waste disposal, sustainable development, biodiversity, pollution levels"],
  ["Technology", "artificial intelligence, automation, digital literacy, data privacy, screen time, social media platforms, remote working, technological advances"],
  ["Health", "public healthcare, sedentary lifestyle, mental well-being, obesity rates, preventative care, life expectancy, chronic illness, health insurance"],
  ["Work & economy", "job satisfaction, work-life balance, unemployment rate, living standards, minimum wage, skilled labour, career prospects, economic growth"],
  ["City & transport", "public transport, traffic congestion, urban sprawl, infrastructure, pedestrian zones, commuting, air quality, housing shortage"],
  ["Family & society", "nuclear family, extended family, gender equality, social cohesion, ageing population, birth rate, community spirit, upbringing"],
];

const MISTAKES: [string, string][] = [
  ["kids / children", "Trong writing dùng children, youngsters. “kids” quá informal."],
  ["a lot of", "Dùng numerous, a great deal of, a significant number of."],
  ["stuff / things", "Gọi tên cụ thể: equipment, factors, aspects, issues."],
  ["get", "obtain, receive, acquire, become (tùy nghĩa)."],
  ["gonna / wanna / don't", "Không viết tắt trong writing học thuật."],
  ["very big / very important", "substantial, enormous / crucial, vital."],
  ["Nowadays, … (mở bài)", "Sáo rỗng, giám khảo thấy hàng nghìn lần. Paraphrase đề thay vì mở bằng Nowadays."],
  ["In a nutshell / Last but not least", "Quá informal cho Task 2."],
];

const PARA = [
  "Đổi loại từ: “the rise of technology” → “as technology rises”.",
  "Đổi chủ ngữ: “Many people think” → “It is widely believed that”.",
  "Đổi trật tự: đưa cụm điều kiện/nhượng bộ lên đầu câu.",
  "Giữ nguyên thuật ngữ chuyên môn của đề (đừng paraphrase tên riêng, số liệu, khái niệm kỹ thuật).",
];

const li = (arr: string[]) => arr.map((x) => `<li>${esc(x)}</li>`).join("\n");
const rows3 = (arr: [string, string, string][]) =>
  arr.map(([a, b, c]) => `<tr><td><strong>${esc(a)}</strong></td><td>${esc(b)}</td><td class="note">${esc(c)}</td></tr>`).join("\n");
const rows2 = (arr: [string, string][]) =>
  arr.map(([a, b]) => `<tr><td><strong>${esc(a)}</strong></td><td>${esc(b)}</td></tr>`).join("\n");

const vocabHtml =
  HEAD("Từ vựng Writing", "Linking words · trend language · collocation theo chủ đề · lỗi cần tránh", "v", true) +
  `
<div class="tip">Trang này chỉ có <strong>từ vựng</strong>. Công thức viết từng đoạn, từng dạng đề nằm ở
<a href="writing.html">writing.html</a>.</div>

<h2>1. Linking words theo chức năng</h2>
<table>
  <tr><th style="width:16%">Chức năng</th><th style="width:44%">Cụm dùng</th><th>Lưu ý ngữ pháp</th></tr>
  ${rows3(LINKING)}
</table>

<h2>2. Ngôn ngữ mô tả số liệu (Task 1)</h2>
<div class="grid2">
  <table><tr><th style="width:26%">Nhóm</th><th>Từ / cụm</th></tr>${rows2(TREND)}</table>
  <table><tr><th style="width:26%">Nhóm</th><th>Từ / cụm</th></tr>${rows2(T1WORDS)}</table>
</div>

<h2>3. Cụm câu cho Task 2</h2>
<table>
  <tr><th style="width:22%">Mục đích</th><th>Cụm dùng</th></tr>
  ${rows2(ESSAY)}
</table>

<h2>4. Collocation theo 7 chủ đề hay ra</h2>
<table>
  <tr><th style="width:20%">Chủ đề</th><th>Cụm nên thuộc</th></tr>
  ${rows2(TOPICS)}
</table>
<p class="note">Mỗi bài chỉ cần 4–6 collocation đúng chủ đề là đủ ăn Lexical Resource 6.0. Đừng nhồi 20 cụm — sai ngữ cảnh còn tệ hơn.</p>

<h2>5. Cách paraphrase đề (bước bắt buộc của mở bài)</h2>
<ul>
${li(PARA)}
</ul>

<h2>6. Lỗi từ vựng mất điểm</h2>
<table>
  <tr><th style="width:30%">Đừng viết</th><th>Viết thay bằng</th></tr>
  ${rows2(MISTAKES)}
</table>

<div class="tip"><strong>Cách học:</strong> mỗi ngày chọn 1 chủ đề ở mục 4, viết 1 đoạn 5 câu dùng 4 cụm trong đó. Thuộc cụm trong câu mình tự viết nhanh hơn học danh sách.</div>
` +
  FOOT +
  "\n";

mkdirSync("cong-thuc", { recursive: true });
writeFileSync("cong-thuc/writing.html", writingHtml);
writeFileSync("cong-thuc/tu-vung-writing.html", vocabHtml);
console.log(
  `writing.html ${(writingHtml.length / 1024).toFixed(0)} KB · tu-vung-writing.html ${(vocabHtml.length / 1024).toFixed(0)} KB`
);
