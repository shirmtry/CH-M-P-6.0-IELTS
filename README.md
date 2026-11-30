# CHÉM ĐẸP 6.0 IELTS — Cambridge IELTS 10–20 Answer Keys

Bộ **đáp án Reading & Listening** của Cambridge IELTS **10 → 20**, mỗi cuốn 4 test, xuất ra **một file HTML duy nhất** mở được bằng mọi trình duyệt.

## File chính

`cambridge-ielts-10-20-reading-listening-keys.html` — mở trực tiếp (double-click) là dùng được, không cần server, không cần mạng.

## Nội dung

| Hạng mục | Số lượng |
| --- | --- |
| Sách | 11 (Cam 10 → Cam 20) |
| Full test | 44 (11 cuốn × 4 test) |
| Reading passage (có tiêu đề) | 132 |
| Listening section | 176 |
| Đáp án | **3.520** (44 × 40 Reading + 44 × 40 Listening) |
| Link transcript | 176 (4 section × 44 test) |

- Mỗi test có 2 khối: **Reading** (3 passage, mỗi passage có tiêu đề + bảng đáp án) và **Listening** (4 section + link transcript riêng từng section).
- Đáp án nhiều cách viết được chấp nhận hiển thị ngay trong ô, ví dụ `beach (cũng được chấp nhận: beaches)`.
- Reading ở đây là bản **Academic**; đề Listening dùng chung cho Academic và General Training.
- Có mục lục anchor (Cam 10 → Cam 20) và responsive cơ bản.

## Nguồn dữ liệu

| Vai trò | Nguồn |
| --- | --- |
| Đáp án gốc | [mocktest.live/vi/answers](https://mocktest.live/vi/answers) — đáp án công bố, đúng tệp site dùng để chấm bài |
| Đối chiếu chéo | [simplyielts.com](https://simplyielts.com) — bảng đáp án + tiêu đề passage |
| Transcript | [engnovate.com](https://engnovate.com/ielts-listening-tests) — mỗi trang test có transcript đầy đủ 4 phần |
| Phân xử xung đột | ieltsextremes.com, ieltsbeacon.com |

Mỗi đáp án được so khớp giữa **2 nguồn** (mocktest.live và simplyielts.com). Kết quả: **3.518/3.520 câu khớp hoàn toàn**, 2 câu lệch (Cam 18 Test 4 — Q19, Q20) đã được phân xử bằng nguồn thứ 3 và ghi chú ngay trong ô đáp án.

## Cấu trúc repo

```
cambridge-ielts-10-20-reading-listening-keys.html   # thành phẩm
VERIFY_REPORT.md                                    # báo cáo tự kiểm tra (checklist + xung đột)
data/keys.json                                       # dữ liệu đã parse (44 test)
tools/build.ts                                       # scraper + parser + generator
cache/                                               # HTML gốc tải về (không commit)
```

## Tự build lại

Cần [Bun](https://bun.sh) (hoặc Node 20+ với `tsx`).

```bash
cd cambridge-keys
bun tools/build.ts          # dùng cache nếu có
bun tools/build.ts --force  # tải lại toàn bộ 220 trang nguồn
```

Script sẽ: tải 220 trang (88 mocktest + 88 simplyielts + 44 engnovate) → parse → đối chiếu → xuất HTML → xuất `VERIFY_REPORT.md` kèm checklist đo trực tiếp trên file HTML.

## Giới hạn đã biết

- Không có file audio; link transcript trỏ tới trang engnovate tương ứng (trang đó chứa transcript của cả 4 section).
- Cam 14 Test 4 Passage 3 in trong sách **không có tiêu đề**; file dùng headline của bài đọc ("How Bad Is Ocean Garbage, Really?") và ghi chú rõ tại chỗ.
- Đáp án Reading General Training không nằm trong phạm vi này.
- Đáp án là tài liệu của Cambridge; repo này tập hợp lại để tra cứu khi tự chấm bài.
