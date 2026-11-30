# CHÉM ĐẸP 6.0 IELTS — Cambridge IELTS 10–20 Answer Keys

Đáp án **Reading & Listening** của Cambridge IELTS 10 → 20, **tách riêng từng cuốn**, kèm trang mục lục.

**Xem online:** https://shirmtry.github.io/CH-M-P-6.0-IELTS/

## Cấu trúc

| File | Nội dung |
| --- | --- |
| `index.html` | Mục lục: 11 cuốn + số liệu tổng |
| `cong-thuc/index.html` | **Công thức chém 6.0 (0đ)**: cách làm từng dạng câu, bảng paraphrase, từ tín hiệu Listening, từ vựng đáp án hay lặp, bẫy chính tả |
| `cong-thuc/dang-bai.html` | **Phân loại dạng bài**: toàn bộ 44 test xếp theo 8 dạng (gap filling, T/F/NG, Y/N/NG, headings, matching, MCQ, short answer, labelling), bấm 1 dạng là ra hết đề kèm link đáp án + đề gốc + transcript |
| `cam-10.html` … `cam-20.html` | Mỗi cuốn 1 trang: 4 test × (Reading + Listening) |
| `VERIFY_REPORT.md` | Báo cáo tự kiểm tra + danh sách xung đột |
| `data/keys.json` | Dữ liệu đã parse (44 test) |
| `tools/build.ts` | Script cào – parse – đối chiếu – xuất HTML |
| `tools/analyze.ts` | Sinh trang `cong-thuc/` (từ vựng đáp án đếm từ `data/keys.json`) |
| `tools/dang-bai.ts` | Sinh `cong-thuc/dang-bai.html` + `data/types.json` từ hướng dẫn trong đề (engnovate.com / simplyielts.com) |

Mỗi trang cuốn ~30 KB, mở offline bằng double-click là dùng được (CSS nhúng, không cần mạng).

## Nội dung

| Hạng mục | Số lượng |
| --- | --- |
| Cuốn | 11 (Cam 10 → 20) |
| Full test | 44 (11 × 4) |
| Reading passage có tiêu đề | 132 |
| Listening section | 176 |
| Đáp án | **3.520** (44 × 40 + 44 × 40) |
| Link transcript | 176 (4 section × 44 test) |

- Reading: 3 passage, mỗi passage có tiêu đề + bảng đáp án riêng.
- Listening: 4 section, mỗi section có bảng đáp án + link transcript riêng.
- Đáp án nhiều cách viết được chấp nhận hiển thị ngay trong ô: `beach (cũng được chấp nhận: beaches)`.

## Nguồn

| Vai trò | Nguồn |
| --- | --- |
| Đáp án gốc | [mocktest.live/vi/answers](https://mocktest.live/vi/answers) |
| Đối chiếu chéo | [simplyielts.com](https://simplyielts.com) |
| Transcript | [engnovate.com](https://engnovate.com/ielts-listening-tests) |
| Phân xử xung đột | ieltsextremes.com, ieltsbeacon.com |

**3.518/3.520 câu khớp** giữa hai nguồn. 2 câu lệch duy nhất: Cam 18 Test 4 Q19, Q20 — giữ `A` và `E` (nguồn thứ ba xác nhận), ghi chú ngay trong ô đáp án.

## Build lại

```bash
cd cambridge-keys
bun tools/build.ts          # dùng cache
bun tools/build.ts --force  # tải lại 220 trang nguồn
bun tools/analyze.ts        # cong-thuc/index.html
bun tools/writing.ts        # cong-thuc/writing.html + tu-vung-writing.html
bun tools/dang-bai.ts       # cong-thuc/dang-bai.html + data/types.json
```

## Giới hạn

- Không có file audio; link transcript trỏ tới trang engnovate của test đó (chứa transcript cả 4 phần).
- Cam 14 Test 4 Passage 3 in trong sách không có tiêu đề → dùng headline bài đọc, có ghi chú.
- Reading là bản Academic; Listening dùng chung Academic + General Training.
- Đáp án là tài liệu của Cambridge; repo tập hợp lại để tra khi tự chấm bài.
