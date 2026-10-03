import { HomeworkQuestion } from "@/lib/assignment-helpers";

/**
 * Đề mẫu trắc nghiệm chuẩn form Bộ Giáo Dục & Đào Tạo (Niên khóa 2026)
 * Trích xuất từ tài liệu "Bài 1: Tính đơn điệu của hàm số" của Lớp Toán Thầy Tài
 * Định dạng công thức chuẩn KaTeX / LaTeX ($...$)
 * Đầy đủ cả 3 phần thi:
 * - Phần I: Trắc nghiệm 1 đáp án đúng (Radio)
 * - Phần II: Trắc nghiệm Đúng/Sai dạng 4 ý (Toggle Đúng/Sai chấm theo chuẩn Bộ GD&ĐT)
 * - Phần III: Trắc nghiệm Trả lời ngắn (Text input)
 */
export const SAMPLE_HOMEWORK_QUESTIONS: HomeworkQuestion[] = [
  // ==========================================
  // PHẦN I: TRẮC NGHIỆM NHIỀU LỰA CHỌN (CHỌN 1)
  // ==========================================
  {
    id: 1,
    type: "trac_nghiem",
    content: "Cho hàm số $y = x^3 - 3x^2 + 2$. Mệnh đề nào dưới đây là đúng?",
    options: {
      A: "Hàm số đồng biến trên khoảng $(0; 2)$",
      B: "Hàm số nghịch biến trên khoảng $(2; +\\infty)$",
      C: "Hàm số nghịch biến trên khoảng $(0; 2)$",
      D: "Hàm số nghịch biến trên khoảng $(-\\infty; 0)$",
    },
    correct_answer: "C",
    points: 1.0,
  },
  {
    id: 2,
    type: "trac_nghiem",
    content: "Hỏi hàm số $y = -x^3 + 3x^2 - 4$ nghịch biến trên khoảng nào?",
    options: {
      A: "$(-\\infty; 0)$ và $(2; +\\infty)$",
      B: "$(0; 2)$",
      C: "$(-\\infty; 2)$",
      D: "$(0; +\\infty)$",
    },
    correct_answer: "A",
    points: 1.0,
  },
  {
    id: 3,
    type: "trac_nghiem",
    content: "Cho hàm số $y = \\frac{x - 2}{x + 1}$. Mệnh đề nào dưới đây là đúng?",
    options: {
      A: "Hàm số đồng biến trên $\\mathbb{R} \\setminus \\{-1\\}$",
      B: "Hàm số đồng biến trên các khoảng $(-\\infty; -1)$ và $(-1; +\\infty)$",
      C: "Hàm số nghịch biến trên khoảng $(-\\infty; -1)$",
      D: "Hàm số nghịch biến trên các khoảng $(-\\infty; -1)$ và $(-1; +\\infty)$",
    },
    correct_answer: "B",
    points: 1.0,
  },
  {
    id: 4,
    type: "trac_nghiem",
    content: "Hàm số nào dưới đây đồng biến trên toàn bộ tập số thực $\\mathbb{R}$?",
    options: {
      A: "$y = x^3 + 3x - 2$",
      B: "$y = x^4 + 2x^2 - 1$",
      C: "$y = \\frac{x + 1}{x - 2}$",
      D: "$y = -x^3 - x + 4$",
    },
    correct_answer: "A",
    points: 1.0,
  },
  {
    id: 5,
    type: "trac_nghiem",
    content: "Cho hàm số $y = f(x)$ có đạo hàm $f'(x) = x(x - 1)^2(x + 2)$. Điểm cực đại của hàm số là:",
    options: {
      A: "$x = 1$",
      B: "$x = 0$",
      C: "$x = -2$",
      D: "Hàm số không có cực đại",
    },
    correct_answer: "B",
    points: 1.0,
  },

  // ==========================================
  // PHẦN II: TRẮC NGHIỆM ĐÚNG / SAI (4 Ý NHỎ)
  // ==========================================
  {
    id: 6,
    type: "dung_sai",
    content: "Cho hàm số bậc ba $y = f(x) = x^3 - 3x^2 + 2$. Xét tính đúng hoặc sai của các mệnh đề sau:",
    sub_questions: [
      {
        sub_id: "a",
        content: "Hàm số đã cho nghịch biến trên khoảng $(0; 2)$.",
        correct_answer: true,
      },
      {
        sub_id: "b",
        content: "Hàm số đã cho đồng biến trên khoảng $(-\\infty; 0)$ và $(2; +\\infty)$.",
        correct_answer: true,
      },
      {
        sub_id: "c",
        content: "Điểm cực đại của đồ thị hàm số là tọa độ $(0; 2)$.",
        correct_answer: true,
      },
      {
        sub_id: "d",
        content: "Giá trị cực tiểu của hàm số bằng $-1$.",
        correct_answer: false, // Giá trị cực tiểu tại x=2: y(2) = 8 - 12 + 2 = -2
      },
    ],
    points: 1.0,
  },
  {
    id: 7,
    type: "dung_sai",
    content: "Cho hàm số phân thức $y = \\frac{2x + 1}{x - 1}$. Xét tính đúng hoặc sai của các mệnh đề sau:",
    sub_questions: [
      {
        sub_id: "a",
        content: "Tập xác định của hàm số là $D = \\mathbb{R} \\setminus \\{1\\}$.",
        correct_answer: true,
      },
      {
        sub_id: "b",
        content: "Đạo hàm của hàm số là $y' = -\\frac{3}{(x - 1)^2}$.",
        correct_answer: true,
      },
      {
        sub_id: "c",
        content: "Hàm số nghịch biến trên khoảng $(-\\infty; 1)$ và $(1; +\\infty)$.",
        correct_answer: true,
      },
      {
        sub_id: "d",
        content: "Đồ thị hàm số có tiệm cận đứng là đường thẳng $x = 2$.",
        correct_answer: false, // Tiệm cận đứng x = 1
      },
    ],
    points: 1.0,
  },

  // ==========================================
  // PHẦN III: TRẮC NGHIỆM TRẢ LỜI NGẮN
  // ==========================================
  {
    id: 8,
    type: "tra_loi_ngan",
    content: "Cho hàm số $y = -x^3 + 3x^2 + 9x - 1$. Tìm độ dài khoảng nghịch biến của hàm số (nếu có hai khoảng thì tính khoảng có chứa điểm $x = 4$):",
    correct_answer: "3",
    points: 1.0,
  },
  {
    id: 9,
    type: "tra_loi_ngan",
    content: "Tìm số điểm cực trị của hàm số $y = x^4 - 4x^2 + 5$.",
    correct_answer: "3",
    points: 1.0,
  },
  {
    id: 10,
    type: "tra_loi_ngan",
    content: "Cho hàm số $y = x^3 - 3x + 1$. Tính giá trị cực đại $y_{\\text{CĐ}}$ của hàm số.",
    correct_answer: "3",
    points: 1.0,
  },
];

export const SAMPLE_HOMEWORK_12 = {
  title: "BÀI 1: TÍNH ĐƠN ĐIỆU CỦA HÀM SỐ (ĐỀ CHUẨN THPT 2026)",
  grade: 12,
  total_questions: SAMPLE_HOMEWORK_QUESTIONS.length,
  description: "Đề bài tập về nhà định dạng mới gồm 3 phần thi: Trắc nghiệm 4 lựa chọn, Đúng/Sai 4 ý nhỏ (chấm điểm theo chuẩn Bộ GD&ĐT) và Trả lời ngắn với công thức LaTeX sắc nét.",
  questions: SAMPLE_HOMEWORK_QUESTIONS,
};
