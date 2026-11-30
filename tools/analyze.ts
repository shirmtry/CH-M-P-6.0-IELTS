/**
 * Sinh trang "cong-thuc/index.html": cách làm nhanh + từ vựng tìm đáp án.
 * Đọc data/keys.json để lấy danh sách từ vựng đáp án lặp lại (đếm thật từ 3.520 đáp án).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

type Ans = { q: number; ans: string; note?: string; other?: string };
type Block = { n: number; answers: Ans[] };
type Entry = { book: number; test: number; passages: Block[]; sections: Block[] };

const entries: Entry[] = JSON.parse(readFileSync("data/keys.json", "utf8"));

/* ---------- từ vựng đáp án lặp lại (số liệu thật, không phải cảm tính) ---------- */
const SKIP = new Set(["true", "false", "not given", "yes", "no"]);
const freq = new Map<string, { n: number; skills: Set<string> }>();

for (const e of entries) {
  const groups: [string, Block[]][] = [
    ["R", e.passages],
    ["L", e.sections],
  ];
  for (const [skill, blocks] of groups) {
    for (const b of blocks) {
      for (const a of b.answers) {
        const v = a.ans.trim().toLowerCase().replace(/\s+/g, " ");
        if (!v || SKIP.has(v)) continue;
        /* bỏ đáp án dạng lựa chọn: "b", "b, d", "viii", số/ngày/giá */
        if (/^[a-h](\s*[,/&]\s*[a-h])*$/.test(v)) continue;
        if (/^[ivx]+$/.test(v) || /^[\d.,£$%/-]+$/.test(v)) continue;
        if (v.split(" ").length > 2) continue;
        const rec = freq.get(v) ?? { n: 0, skills: new Set<string>() };
        rec.n++;
        rec.skills.add(skill);
        freq.set(v, rec);
      }
    }
  }
}

const topWords = [...freq.entries()]
  .filter(([, r]) => r.n >= 4)
  .sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]))
  .slice(0, 60);

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ---------------------------------- dữ liệu tĩnh (nội dung phương pháp) ---------------------------------- */

const BANDS = [
  ["5.0", "16", "15"],
  ["6.0", "23", "23"],
  ["7.0", "30", "30"],
  ["8.0", "35", "35"],
];

const STEPS: [string, string][] = [
  ["1. Đọc câu hỏi trước, đọc bài sau", "Không bao giờ đọc bài trước. Mỗi câu hỏi lấy 1–2 từ khoá rồi mới quay vào bài tìm."],
  ["2. Gạch từ khoá KHÔNG thể paraphrase", "Tên riêng, số, năm, thuật ngữ viết hoa, danh từ riêng — đây là mỏ neo để scan."],
  ["3. Đoán trước câu trả lời trông thế nào", "Chỗ trống cần danh từ / số / động từ? Câu hỏi hỏi ai, ở đâu, bao nhiêu? Đoán sai loại từ là mất 20 giây."],
  ["4. Scan theo mỏ neo, đọc đúng 2–3 câu quanh nó", "Tìm được mỏ neo thì đọc cả câu chứa nó + câu trước/sau, rồi so khớp ý — không đọc cả đoạn."],
  ["5. So khớp ý, không so khớp từ", "Đáp án gần như luôn diễn đạt lại (paraphrase). Thấy y nguyên từ trong câu hỏi → thường là bẫy."],
];

const TYPES: { name: string; signal: string; steps: string[]; ok: string; trap: string }[] = [
  {
    name: "True / False / Not Given (Reading)",
    signal: "Câu khẳng định về THÔNG TIN trong bài",
    steps: [
      "Gạch 3 thành phần của câu hỏi: chủ ngữ – động từ – tân ngữ. Khoanh 1 từ khoá riêng không thể paraphrase (số, năm, tên, thuật ngữ).",
      "Scan từ khoá đó trong bài — nó chỉ nằm ở 1 đoạn, đừng đọc cả bài.",
      "Đọc câu chứa từ khoá + 1 câu trước + 1 câu sau. Viết lại ý của bài bằng 3–4 từ của chính bạn.",
      "So ý bài với ý câu hỏi: CÙNG ý → TRUE; NGƯỢC ý → FALSE; bài KHÔNG nói tới → NOT GIVEN.",
      "Nếu phải suy luận 2 bước mới ra đáp án → gần như chắc chắn là NOT GIVEN.",
    ],
    ok: "Chỉ ra được đúng 1 câu trong bài làm bằng chứng cho TRUE/FALSE. Không chỉ ra được câu nào → NOT GIVEN.",
    trap: "Câu hỏi có all / only / always / never / every mà bài không có → FALSE. Bài nói cùng chủ đề nhưng khác đối tượng hoặc khác thời gian → NOT GIVEN. Tuyệt đối không dùng kiến thức ngoài bài.",
  },
  {
    name: "Yes / No / Not Given (Reading)",
    signal: "Câu hỏi về QUAN ĐIỂM / Ý KIẾN của tác giả",
    steps: [
      "Xác định câu hỏi đang nói về ý kiến, không phải dữ kiện: tìm các từ như argue, claim, believe, should, it is clear that.",
      "Tìm đoạn có từ khoá của câu hỏi, rồi tìm câu thể hiện thái độ của tác giả trong đoạn đó.",
      "So thái độ: tác giả đồng ý → YES; phản đối → NO; không nêu thái độ → NOT GIVEN.",
      "Cẩn thận với từ của người khác được tác giả trích dẫn: ý đó không phải ý tác giả.",
    ],
    ok: "Chỉ ra được câu thể hiện thái độ của tác giả (không phải câu nêu dữ kiện).",
    trap: "Bài nêu sự thật nhưng tác giả không bình luận → NOT GIVEN. Câu trích dẫn của chuyên gia không đồng nghĩa tác giả đồng ý.",
  },
  {
    name: "Matching Headings (Reading)",
    signal: "Chọn tiêu đề cho từng đoạn",
    steps: [
      "Đọc danh sách headings trước, gạch từ khoá của mỗi heading (1–2 từ).",
      "Với mỗi đoạn: đọc câu ĐẦU + câu CUỐI + câu đầu của đoạn sau (chỗ này chứa ý chính).",
      "Tự viết 3–4 từ tóm ý đoạn bằng tiếng Việt/Anh của bạn, rồi tìm heading gần nghĩa nhất.",
      "Làm trước những đoạn dễ (có từ khoá rõ), loại dần heading đã dùng — số heading luôn nhiều hơn số đoạn.",
      "Đoạn nào còn 2 heading: chọn cái bao trùm cả đoạn, không chọn cái chỉ đúng 1 chi tiết.",
    ],
    ok: "Heading bạn chọn diễn đạt được ý của cả đoạn, không phải chỉ 1 câu trong đoạn.",
    trap: "Heading nhắc lại y nguyên một từ trong đoạn thường là bẫy. Heading quá hẹp (chỉ nói 1 ví dụ) cũng là bẫy.",
  },
  {
    name: "Matching Information / Features / Names (Reading)",
    signal: "Tìm đoạn chứa thông tin X, hoặc ghép tên người với phát biểu",
    steps: [
      "Dạng này KHÔNG theo thứ tự câu hỏi → để làm SAU CÙNG, sau khi đã quen bài.",
      "Mỗi câu chọn 1 mỏ neo riêng: số liệu, năm, tên riêng, thuật ngữ — mỏ neo càng lạ càng dễ scan.",
      "Scan mỏ neo trong toàn bài (dùng ngón tay/chuột kéo theo dòng), đánh dấu đoạn tìm được.",
      "Đọc câu quanh mỏ neo để xác nhận đúng ý câu hỏi, không chỉ đúng từ khoá.",
      "Với dạng ghép tên: gạch tên trong bài trước, mỗi tên thường xuất hiện 1–3 lần.",
    ],
    ok: "Mỗi đáp án truy được về 1 đoạn cụ thể và câu chứng minh nằm trong đoạn đó.",
    trap: "Một đoạn có thể dùng cho 2 câu — đừng loại đoạn chỉ vì đã dùng. Đề có thể cho dùng lại đáp án (NB You may use any letter more than once).",
  },
  {
    name: "Multiple Choice (Reading)",
    signal: "Chọn A/B/C/D, thường hỏi ý chính hoặc chi tiết",
    steps: [
      "Đọc CÂU HỎI trước, chưa đọc phương án; xác định câu hỏi hỏi cái gì (lý do? ý chính? chi tiết?).",
      "Đọc 4 phương án, gạch đúng 1 điểm KHÁC nhau giữa chúng (đây là chỗ đề sẽ đánh lừa).",
      "Tìm đoạn chứa nội dung câu hỏi, đọc cả câu và câu tiếp theo.",
      "Loại phương án sai vì: (a) đúng nhưng không được bài nêu, (b) đúng một nửa, (c) quá tuyệt đối (all/only/never).",
    ],
    ok: "Phương án bạn chọn paraphrase được trong bài, và 3 phương án kia bị loại vì lý do rõ ràng.",
    trap: "Phương án lặp lại y nguyên từ trong bài là bẫy. Phương án đúng thường dùng từ đồng nghĩa.",
  },
  {
    name: "Sentence / Note / Table / Summary Completion (Reading)",
    signal: "Điền từ vào chỗ trống, có giới hạn từ",
    steps: [
      "Đọc kỹ giới hạn từ: NO MORE THAN TWO WORDS (AND/OR A NUMBER) — viết quá là 0 điểm.",
      "Đọc câu chứa chỗ trống, xác định chỗ trống cần loại từ gì (danh từ? số? động từ? tính từ?).",
      "Dùng từ đứng trước/sau chỗ trống + từ khoá của cả câu để scan đúng đoạn.",
      "Chép NGUYÊN VĂN từ trong bài — không chia lại động từ, không đổi số nhiều, không thêm mạo từ.",
      "Đọc lại cả câu sau khi điền: có đúng ngữ pháp và đúng nghĩa không.",
    ],
    ok: "Câu sau khi điền đúng ngữ pháp, đúng nghĩa, và từ lấy nguyên văn từ bài.",
    trap: "Tự nghĩ ra từ đồng nghĩa (bài ghi 'costly', bạn điền 'expensive') → sai. Đổi dạng từ (bài 'produce', bạn điền 'production') → sai.",
  },
  {
    name: "Form / Note / Table Completion (Listening Part 1–2)",
    signal: "Điền vào form/ghi chú, thường là tên, số, ngày, giá",
    steps: [
      "Trước khi nghe: đọc hết form, xác định mỗi chỗ trống cần gì (tên? số điện thoại? giá? ngày?).",
      "Đoán trước: giá thì phải có £/$; ngày thì có tháng; tên thì sẽ được đánh vần.",
      "Trong lúc nghe: viết ngay chữ cái đầu của tên, đánh vần xong mới viết đủ.",
      "Nghe thấy 2 con số → lấy con số ĐÚNG sau khi người nói sửa (sorry, I mean / actually).",
      "Sau khi nghe: kiểm tra giới hạn từ và chính tả từng chỗ trống.",
    ],
    ok: "Mỗi chỗ trống có 1 từ/cụm từ đúng chính tả, đúng số nhiều, đúng giới hạn từ.",
    trap: "Bẫy 'miễn phí hay tính phí', 'giá gốc hay giá giảm'. Đánh vần sai 1 chữ cái là mất điểm cả câu.",
  },
  {
    name: "Multiple Choice (Listening)",
    signal: "Chọn A/B/C, thường ở Part 2–3",
    steps: [
      "Trước khi nghe: đọc câu hỏi + 3 phương án, gạch điểm khác nhau giữa chúng.",
      "Nghe và bám theo câu hỏi: người nói sẽ nhắc lần lượt các phương án rồi LOẠI bớt.",
      "Chỉ chốt đáp án khi nghe được câu khẳng định cuối cùng (but / actually / in the end).",
      "Nếu lỡ mất 1 câu: bỏ luôn, đánh dấu, tập trung câu tiếp — nghe liền mạch quan trọng hơn.",
    ],
    ok: "Đáp án bạn chọn là điều người nói KHẲNG ĐỊNH, không phải điều bị phủ định giữa chừng.",
    trap: "Phương án được nhắc đến đầu tiên gần như luôn sai (đó là ý bị bác bỏ). Từ 'but/however' đổi đáp án.",
  },
  {
    name: "Map / Plan / Diagram Labelling (Listening Part 2)",
    signal: "Chỉ vị trí trên bản đồ",
    steps: [
      "Trước khi nghe: xác định hướng trên hình (north ở trên? entrance ở đâu?), đọc tên các địa điểm đã in sẵn.",
      "Xác định vị trí xuất phát của người nói (you are here / entrance / main gate).",
      "Bám theo cụm chỉ đường: go past, turn left, at the end of, opposite, next to, behind, on your right.",
      "Điền xong đọc lại: chỗ đó có đúng là 'bên trái lối vào' như bạn nghe không.",
    ],
    ok: "Vị trí bạn điền khớp với 1 cụm chỉ đường cụ thể trong bài nghe.",
    trap: "left/right phụ thuộc hướng người nói đang đứng. 'Opposite' khác 'next to'; 'at the end of' khác 'on the corner'.",
  },
  {
    name: "Matching (Listening Part 3–4)",
    signal: "Ghép ý/người với phương án A–G",
    steps: [
      "Trước khi nghe: đọc phương án, gạch từ khoá; đoán chủ đề từng nhóm.",
      "Nghe theo thứ tự câu hỏi (dạng này thường theo thứ tự) — mỗi câu ứng với 1 lượt nói.",
      "Chú ý người nói đổi ý: 'I thought A, but actually B' → đáp án là B.",
      "Phương án không dùng hết là bình thường — đừng cố dùng cho đủ.",
    ],
    ok: "Mỗi đáp án gắn với 1 câu khẳng định rõ ràng của người nói.",
    trap: "Nhiều phương án nghe rất giống nhau (cùng chủ đề) — phải phân biệt bằng động từ/thái độ, không bằng danh từ.",
  },
];
const PARAPHRASE: [string, string][] = [
  ["increase", "rise / grow / climb / go up"],
  ["decrease", "fall / drop / decline / reduce"],
  ["important", "crucial / vital / key / significant"],
  ["difficult", "hard / challenging / tough / demanding"],
  ["easy", "simple / straightforward"],
  ["cause", "lead to / result in / give rise to"],
  ["solve", "tackle / address / deal with / resolve"],
  ["buy", "purchase"],
  ["need", "require / demand"],
  ["help", "assist / support / aid"],
  ["show", "demonstrate / reveal / indicate / suggest"],
  ["think", "argue / claim / believe / maintain"],
  ["find out", "discover / establish / identify"],
  ["a lot of", "numerous / a great deal of / plenty of"],
  ["old", "ancient / elderly / long-established"],
  ["new", "novel / recent / modern / innovative"],
  ["people", "individuals / the public / residents / citizens"],
  ["children", "youngsters / pupils / kids"],
  ["company", "firm / business / enterprise / organisation"],
  ["job", "occupation / profession / career / post"],
  ["money", "funds / finance / capital / budget"],
  ["research", "study / investigation / survey / experiment"],
  ["advantage", "benefit / strength / positive aspect"],
  ["disadvantage", "drawback / weakness / downside / limitation"],
  ["expensive", "costly / pricey / high-priced"],
  ["cheap", "affordable / inexpensive / low-cost"],
  ["fast", "rapid / quick / swift"],
  ["big", "large / huge / enormous / substantial"],
  ["small", "minor / slight / modest / tiny"],
  ["before", "previously / prior to / earlier"],
  ["after", "subsequently / following / afterwards"],
  ["because", "due to / owing to / as a result of"],
  ["but", "however / although / whereas / nevertheless"],
  ["for example", "for instance / such as / e.g."],
  ["often", "frequently / regularly / commonly"],
  ["rarely", "seldom / hardly ever / infrequently"],
  ["everyone", "all / the whole / universally"],
  ["stop", "cease / halt / put an end to"],
  ["keep", "retain / preserve / maintain"],
  ["choose", "select / opt for / pick"],
];

const SIGNALS: [string, string][] = [
  ["but / however / actually / in fact", "Đáp án gần như luôn nằm SAU chỗ này — người nói đổi ý."],
  ["so / therefore / that's why", "Câu kết luận, hay chứa đáp án phần nguyên nhân–kết quả."],
  ["the thing is / the problem is", "Đang giải thích lý do → chỗ điền 'reason'."],
  ["first / then / after that / finally", "Đánh dấu thứ tự — dùng để bám câu tiếp theo trong Part 2."],
  ["about / around / roughly", "Số liệu ước lượng, hay gặp ở Part 1 khi điền giá/giờ."],
  ["not … but …", "Bẫy kinh điển: nghe thấy phương án A, nhưng đáp án là B."],
  ["sorry / I mean / rather", "Người nói tự sửa — lấy con số/từ phía SAU."],
  ["on the left / opposite / next to / at the end of", "Toàn bộ từ vựng bản đồ Part 2."],
  ["the majority / most / mainly", "Diễn đạt lại của 'a lot of' trong câu hỏi."],
  ["free / included / extra charge", "Bẫy giá tiền: cái gì miễn phí, cái gì tính thêm."],
];

const SPELLING: [string, string][] = [
  ["Giới hạn từ", "NO MORE THAN TWO WORDS = tối đa 2 từ. Viết 3 từ là 0 điểm dù đúng ý. Số đếm ('2020') tính là 1 từ; 'a' / 'the' vẫn tính 1 từ."],
  ["Gạch nối", "self-employed, part-time, well-known: tính là MỘT từ. Đừng bỏ gạch nối nếu đáp án có."],
  ["Anh – Mỹ", "centre/center, colour/color, programme/program: cả hai đều được chấp nhận khi đề không nói gì."],
  ["Số nhiều", "Đáp án gốc là 'beach' mà bạn viết 'beaches' vẫn được tính (đề cho phép) — nhưng ngược lại thì không. Nghe kỹ -s."],
  ["Viết hoa", "Không bắt buộc. Tên riêng nên viết hoa cho sạch, không ảnh hưởng điểm."],
  ["Đánh vần tên", "Nghe từng chữ cái và viết ngay; các cặp hay lẫn: B/V, M/N, A/E/I, G/J, double letters (LL, SS)."],
  ["Ngày & giờ", "Viết đúng định dạng đề cho (16th March / 16 March). Không thêm 'of' nếu không cần."],
  ["Giá tiền", "£14.50 — viết đúng số thập phân; 'fourteen pounds fifty' có thể chỉ cần 14.50."],
];

const CHECKLIST = [
  "Đếm lại số câu đã điền — thiếu câu nào chưa?",
  "Kiểm tra giới hạn từ ở MỌI chỗ trống (1 từ hay 2 từ?).",
  "Câu T/F/NG nào phân vân: nếu bài KHÔNG nhắc tới → NOT GIVEN, đừng đoán TRUE/FALSE.",
  "Chính tả: số nhiều, gạch nối, tên riêng.",
  "Không bỏ trống câu nào — sai vẫn 0, đoán vẫn có cơ hội.",
  "Reading: chuyển đáp án sang answer sheet đúng số (lệch 1 số là mất cả loạt).",
];

/* ---------------------------------------------------------------- render */

const CSS = `
:root{--ink:#182a3a;--muted:#6b7c8f;--line:#e2e8ef;--accent:#0f6ea8;--accent2:#0e8f74;--bg:#f6f8fb}
*{box-sizing:border-box}
body{font-family:-apple-system,"Segoe UI",Arial,sans-serif;line-height:1.65;margin:0;color:var(--ink);background:var(--bg)}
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
h2{font-size:1.18rem;margin:34px 0 10px;padding-bottom:6px;border-bottom:2px solid #dbe7f0}
h3{font-size:1rem;margin:22px 0 8px;color:var(--accent2)}
p{margin:8px 0}
table{border-collapse:collapse;width:100%;font-size:13.8px;margin:10px 0 4px;background:#fff}
th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}
th{background:#eef4f9;font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
tr:nth-child(even) td{background:#fbfcfd}
.steps{counter-reset:s;list-style:none;padding:0;margin:12px 0}
.steps li{background:#fff;border:1px solid var(--line);border-left:4px solid var(--accent2);border-radius:8px;padding:10px 14px;margin-bottom:8px}
.steps b{color:var(--accent2)}
.badge{display:inline-block;background:#fff3cd;color:#8a6d3b;border:1px solid #ffe08a;padding:3px 10px;border-radius:999px;font-size:.8rem;font-weight:700;margin-left:8px;vertical-align:middle}
.tip{background:#fff;border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:8px;padding:10px 14px;margin:12px 0;font-size:.94rem}
.grid2{display:grid;grid-template-columns:1fr;gap:14px}
@media(min-width:860px){.grid2{grid-template-columns:1fr 1fr}}
.note{color:var(--muted);font-size:12.6px;font-style:italic}
.words{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.words span{background:#fff;border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:13px}
.words span b{color:var(--accent);font-weight:600}
.words span i{color:var(--muted);font-style:normal;font-size:11.5px}
.qtype{background:#fff;border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin:0 0 14px}
.qtype h3{margin:0 0 2px;color:var(--accent2);font-size:1.02rem}
.qtype ol{margin:8px 0;padding-left:20px}
.qtype li{margin:5px 0}
.ok,.trap{margin:8px 0 0;font-size:.92rem;padding:8px 12px;border-radius:8px}
.ok{background:#eefaf3;border-left:3px solid #0e8f74}
.trap{background:#fff7ed;border-left:3px solid #d97706}
footer{border-top:1px solid var(--line);margin-top:36px;padding-top:16px;color:var(--muted);font-size:.82rem}
`;

const NAV = `<nav class="books">
  <a href="../index.html">Tất cả sách</a>
  <a href="index.html" class="cur">🧮 Công thức 6.0</a>
  <a href="writing.html">✍️ Writing</a>
  <a href="tu-vung-writing.html">📚 Từ vựng Writing</a>
  <a href="dang-bai.html">🧩 Dạng bài</a>
  ${[10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((b) => `<a href="../cam-${b}.html">Cam ${b}</a>`).join("")}
</nav>`;

const bandRows = BANDS.map(
  ([band, l, r]) => `<tr><td><strong>${band}</strong></td><td>${l}/40</td><td>${r}/40</td></tr>`
).join("\n");

const stepItems = STEPS.map(([t, d]) => `<li><b>${esc(t)}</b> — ${esc(d)}</li>`).join("\n");

const typeCards = TYPES.map(
  (t) => `<div class="qtype">
  <h3>${esc(t.name)}</h3>
  <p class="note">Dấu hiệu nhận biết: ${esc(t.signal)}</p>
  <ol>${t.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
  <p class="ok">✅ Giải xong khi: ${esc(t.ok)}</p>
  <p class="trap">⚠ Bẫy: ${esc(t.trap)}</p>
</div>`
).join("\n");

const paraRows = PARAPHRASE.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("\n");

const signalRows = SIGNALS.map(([s, m]) => `<tr><td><strong>${esc(s)}</strong></td><td>${esc(m)}</td></tr>`).join("\n");

const spellRows = SPELLING.map(([k, v]) => `<tr><td><strong>${esc(k)}</strong></td><td>${esc(v)}</td></tr>`).join("\n");

const wordChips = topWords
  .map(([w, r]) => `<span><b>${esc(w)}</b> <i>×${r.n}</i></span>`)
  .join("\n");

const checklist = CHECKLIST.map((c) => `<li>${esc(c)}</li>`).join("\n");

const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Công thức chém 6.0 — cách tìm đáp án nhanh &amp; từ vựng</title>
<style>${CSS}</style>
</head>
<body>
<header class="top"><div class="wrap">
  <h1>Công thức chém 6.0 <span class="badge">0đ — miễn phí</span></h1>
  <p>Cách làm từng dạng câu · từ vựng paraphrase để tìm đáp án nhanh · bẫy chính tả</p>
  ${NAV}
</div></header>
<div class="wrap">

<h2>1. Mốc cần đạt: 23/40 mỗi kỹ năng</h2>
<p>Cambridge chỉ công bố 4 mốc quy đổi. Muốn overall 6.0 thì mỗi kỹ năng Listening và Reading cần khoảng <strong>23/40</strong> (57,5%). Đây là con số duy nhất đáng nhớ.</p>
<table>
  <tr><th>Band</th><th>Listening</th><th>Reading (Academic)</th></tr>
  ${bandRows}
</table>
<p class="note">36 mốc còn lại không được công bố — mọi bảng ghi đủ 40 mốc đều là tự suy ra. Các mốc trên đây là mốc chính thức, và số câu cần có thể lệch 1 câu giữa các đề.</p>

<h2>2. Quy trình 5 bước tìm đáp án</h2>
<ol class="steps">
${stepItems}
</ol>
<div class="tip"><strong>Ngân sách thời gian Reading:</strong> Passage 1 – 15 phút, Passage 2 – 20 phút, Passage 3 – 20 phút, 5 phút chuyển đáp án. Câu nào quá 90 giây → đánh dấu, đi tiếp, quay lại sau. 6.0 không cần làm hết, cần đúng 23 câu.</div>

<h2>3. Từng dạng câu — hướng giải từng bước</h2>
<p>Mỗi dạng gồm: <strong>dấu hiệu nhận biết</strong> → <strong>các bước giải</strong> → <strong>tiêu chí “giải xong”</strong> → <strong>bẫy hay mất điểm</strong>. Làm đúng 4 bước của dạng là câu đó OK.</p>
${typeCards}

<h2>4. Bảng paraphrase phải thuộc (từ trong bài ↔ từ trong câu hỏi)</h2>
<p>Đề không bao giờ dùng lại đúng từ. Nhìn thấy cột trái trong bài thì trong câu hỏi sẽ là cột phải — và ngược lại.</p>
<div class="grid2">
  <table><tr><th>Từ trong bài</th><th>Trong câu hỏi</th></tr>${paraRows}</table>
  <div>
    <h3>Từ tín hiệu Listening — nghe thấy là biết đáp án ở đâu</h3>
    <table><tr><th>Tín hiệu</th><th>Nghĩa với bạn</th></tr>${signalRows}</table>
  </div>
</div>

<h2>5. Từ vựng đáp án hay lặp lại</h2>
<p>Đếm trực tiếp từ <strong>3.520 đáp án</strong> của Cambridge 10–20: những từ dưới đây xuất hiện từ 4 lần trở lên trong phần điền từ. Học chính tả nhóm này là ăn điểm chắc nhất ở dạng completion.</p>
<div class="words">
${wordChips}
</div>
<p class="note">Chỉ tính đáp án dạng chữ (bỏ TRUE/FALSE/NOT GIVEN, chữ cái A–H, số la mã, số/ngày). Số nhỏ trong ngoặc là số lần xuất hiện.</p>

<h2>6. Bẫy chính tả &amp; giới hạn từ</h2>
<table>
  <tr><th style="width:22%">Điểm</th><th>Quy tắc</th></tr>
  ${spellRows}
</table>

<h2>7. Checklist 60 giây cuối giờ</h2>
<ul>
${checklist}
</ul>

<div class="tip"><strong>Cách dùng trang này:</strong> làm 1 test trong <a href="../index.html">bộ đáp án Cam 10–20</a> → chấm → mở lại mục 3 và mục 4 cho đúng dạng câu mình vừa sai. Sửa theo dạng câu hiệu quả hơn làm thêm 10 đề.</div>

<h2>Trang liên quan</h2>
<p>✍️ <a href="writing.html">Công thức chém đẹp Writing</a> — công thức từng đoạn, từng dạng đề Task 1 &amp; Task 2.<br>
📚 <a href="tu-vung-writing.html">Từ vựng Writing</a> — linking words, trend language, collocation theo chủ đề (file riêng, không nằm trong trang công thức).</p>

<footer>
  Trang phương pháp, không chứa đề hay đáp án. Đáp án tra tại <a href="../index.html">mục lục Cam 10–20</a>.<br>
  Từ vựng ở mục 5 được đếm từ chính 3.520 đáp án trong repo này; phần còn lại là hướng dẫn làm bài.
</footer>
</div></body></html>
`;

mkdirSync("cong-thuc", { recursive: true });
writeFileSync("cong-thuc/index.html", html);
console.log(`cong-thuc/index.html: ${(html.length / 1024).toFixed(0)} KB, ${topWords.length} từ vựng đáp án`);
