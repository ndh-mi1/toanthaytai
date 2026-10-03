import fs from "fs";
import path from "path";
import { parseWordOrPdfDocument, parseHomeworkText } from "../src/lib/docx-parser";

async function main() {
  console.log("==================================================");
  console.log("  KIỂM THỬ TÍNH NĂNG IMPORT TRỰC TIẾP WORD / PDF  ");
  console.log("==================================================");

  // Test 1: Kiểm thử với file Word thực tế của Thầy Tài
  const uploadedPath = "C:/Users/dingg/.gemini/antigravity/brain/a6aa4562-2af0-4f47-9be4-ae36d57d6d1a/.user_uploaded/media_1790696781169.docx";
  if (fs.existsSync(uploadedPath)) {
    console.log("\n[TEST 1] Đọc tệp Word thực tế của Thầy Tài (media_...81169.docx):");
    const buf = fs.readFileSync(uploadedPath);
    const res = await parseWordOrPdfDocument(buf, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "De-thi-Thay-Tai.docx");

    console.log("  + Trạng thái thành công:", res.success);
    console.log("  + Tiêu đề gợi ý:", res.suggested_title || "(Không có)");
    console.log("  + Tổng số câu hỏi bóc tách được:", res.total_questions);
    console.log("  + Phân bố loại câu:", res.detected_types);
    if (res.questions.length > 0) {
      console.log("  + Câu 1:", {
        id: res.questions[0].id,
        type: res.questions[0].type,
        content: res.questions[0].content.slice(0, 70) + "...",
        correct_answer: res.questions[0].correct_answer,
        options: res.questions[0].options,
      });
      console.log("  + Câu 10:", {
        id: res.questions[9].id,
        type: res.questions[9].type,
        content: res.questions[9].content.slice(0, 70) + "...",
        correct_answer: res.questions[9].correct_answer,
      });
    }

    if (!res.success || res.total_questions === 0) {
      throw new Error("Test 1 thất bại: Không bóc tách được câu hỏi từ file Word thực tế.");
    }
  }

  // Test 2: Kiểm thử format đề thi chuẩn 3 phần Bộ Giáo Dục 2025
  console.log("\n[TEST 2] Đọc đề thi hỗn hợp chuẩn Bộ GD&ĐT 2025 (3 dạng câu):");
  const moetSampleText = `
BÀI TẬP VỀ NHÀ: KHẢO SÁT HÀM SỐ & HÌNH HỌC KHÔNG GIAN
Hạn nộp: 23:59 Chủ Nhật

PHẦN I. Câu trắc nghiệm 4 phương án
Câu 1: Cho hàm số y = f(x) có đạo hàm f'(x) = x(x-1)^2. Số điểm cực trị của hàm số là:
A. 0
B. 1
C. 2
D. 3
Lời giải: f'(x) đổi dấu 1 lần khi qua x = 0. Chọn B.

PHẦN II. Câu trắc nghiệm Đúng/Sai
Câu 2: Cho hình chóp S.ABC có đáy là tam giác đều cạnh a, SA vuông góc với đáy, SA = a.
a) Tam giác SBC là tam giác cân tại S. [Đúng]
b) Góc giữa đường thẳng SB và mặt phẳng (ABC) bằng 45 độ. [Đúng]
c) Thể tích khối chóp S.ABC bằng \\frac{a^3\\sqrt{3}}{12}. [Đúng]
d) Khoảng cách từ A đến mặt phẳng (SBC) bằng \\frac{a\\sqrt{21}}{7}. [Sai]

PHẦN III. Câu trắc nghiệm trả lời ngắn
Câu 3: Một hình trụ có bán kính đáy r = 3 và chiều cao h = 4. Tính diện tích toàn phần của hình trụ (làm tròn kết quả theo \\pi).
Đáp án: 42
`;

  const moetRes = parseHomeworkText(moetSampleText, "de-mau-2025.docx");
  console.log("  + Trạng thái thành công:", moetRes.success);
  console.log("  + Tiêu đề gợi ý:", moetRes.suggested_title);
  console.log("  + Tổng số câu hỏi:", moetRes.total_questions);
  console.log("  + Phân bố loại câu:", moetRes.detected_types);

  if (
    moetRes.detected_types.trac_nghiem !== 1 ||
    moetRes.detected_types.dung_sai !== 1 ||
    moetRes.detected_types.tra_loi_ngan !== 1
  ) {
    throw new Error(`Test 2 thất bại: Phân bố loại câu không đúng kỳ vọng: ${JSON.stringify(moetRes.detected_types)}`);
  }

  const q2 = moetRes.questions[1];
  console.log("  + Kiểm tra chi tiết câu Đúng/Sai (Câu 2):");
  console.log("    - Số ý con:", q2.sub_questions?.length);
  console.log("    - Đáp án ý a:", q2.sub_questions?.[0].correct_answer);
  console.log("    - Đáp án ý d:", q2.sub_questions?.[3].correct_answer);

  if (
    !q2.sub_questions ||
    q2.sub_questions.length !== 4 ||
    q2.sub_questions[0].correct_answer !== true ||
    q2.sub_questions[3].correct_answer !== false
  ) {
    throw new Error("Test 2 thất bại: Bóc tách câu Đúng/Sai không đúng đáp án.");
  }

  const q3 = moetRes.questions[2];
  console.log("  + Kiểm tra chi tiết câu Trả lời ngắn (Câu 3):");
  console.log("    - Đáp án mẫu:", q3.correct_answer);
  if (q3.correct_answer !== "42") {
    throw new Error("Test 2 thất bại: Bóc tách đáp án câu Trả lời ngắn sai.");
  }

  console.log("\n==================================================");
  console.log("  TẤT CẢ CÁC BÀI KIỂM THỬ ĐÃ VƯỢT QUA 100% SUCCESS  ");
  console.log("==================================================");
}

main().catch((err) => {
  console.error("LỖI KIỂM THỬ:", err);
  process.exit(1);
});
