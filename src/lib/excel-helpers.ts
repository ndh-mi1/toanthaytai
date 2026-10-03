import * as XLSX from "xlsx";
import { HomeworkQuestion, QuestionType, TrueFalseSubQuestion } from "./assignment-helpers";
import { SAMPLE_HOMEWORK_QUESTIONS } from "@/data/sample-homework-12";

export interface ExcelParseResult {
  success: boolean;
  questions?: HomeworkQuestion[];
  total_questions?: number;
  sheet_name?: string;
  error?: string;
  row_errors?: string[];
  warnings?: string[];
}

const HEADER_ALIASES: Record<ColKey, { exact?: string[]; includes?: string[] }> = {
  id: {
    exact: ["stt", "id", "#"],
    includes: ["mã câu", "ma cau", "câu số", "cau so", "số câu", "so cau"],
  },
  type: {
    exact: ["type", "dạng", "dang", "loại", "loai"],
    includes: ["loại câu", "loai cau", "dạng câu", "dang cau"],
  },
  content: {
    exact: ["content", "question"],
    includes: ["nội dung", "noi dung", "câu hỏi", "cau hoi", "đề bài", "de bai"],
  },
  optA: {
    exact: ["a", "a.", "a)"],
    includes: ["lựa chọn a", "lua chon a", "ý a", "y a", "option a", "đáp án a", "dap an a"],
  },
  optB: {
    exact: ["b", "b.", "b)"],
    includes: ["lựa chọn b", "lua chon b", "ý b", "y b", "option b", "đáp án b", "dap an b"],
  },
  optC: {
    exact: ["c", "c.", "c)"],
    includes: ["lựa chọn c", "lua chon c", "ý c", "y c", "option c", "đáp án c", "dap an c"],
  },
  optD: {
    exact: ["d", "d.", "d)"],
    includes: ["lựa chọn d", "lua chon d", "ý d", "y d", "option d", "đáp án d", "dap an d"],
  },
  answer: {
    exact: ["answer", "correct"],
    includes: ["đáp án đúng", "dap an dung", "đáp án", "dap an", "kết quả", "ket qua"],
  },
  points: {
    exact: ["đ", "diem", "điểm", "points", "score"],
    includes: ["điểm số", "diem so"],
  },
};

type ColKey = "id" | "type" | "content" | "optA" | "optB" | "optC" | "optD" | "answer" | "points";

const DEFAULT_COLS: Record<ColKey, number> = {
  id: 0,
  type: 1,
  content: 2,
  optA: 3,
  optB: 4,
  optC: 5,
  optD: 6,
  answer: 7,
  points: 8,
};

function normalizeHeaderCell(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFC")
    .replace(/\s+/g, " ");
}

/**
 * Khớp tiêu đề cột — exact cho alias ngắn (a/b/c/d), includes cho cụm dài.
 * Tránh "câu hỏi".includes("a") hoặc "đáp án đúng" bị gán nhầm optA.
 */
function matchHeaderKey(cellText: string): ColKey | null {
  if (!cellText) return null;

  // 1) Exact match trước (an toàn cho A/B/C/D/Đ/STT)
  for (const key of Object.keys(HEADER_ALIASES) as ColKey[]) {
    const exact = HEADER_ALIASES[key].exact || [];
    if (exact.includes(cellText)) return key;
  }

  // 2) Includes: ưu tiên cụm dài hơn; bỏ qua nếu cell là 1 ký tự
  if (cellText.length <= 2) return null;

  let best: { key: ColKey; len: number } | null = null;
  for (const key of Object.keys(HEADER_ALIASES) as ColKey[]) {
    for (const alias of HEADER_ALIASES[key].includes || []) {
      if (alias.length < 2) continue;
      if (cellText === alias || cellText.includes(alias)) {
        // "đáp án đúng" không được tính là optA/B/C/D
        if (
          (key === "optA" || key === "optB" || key === "optC" || key === "optD") &&
          (cellText.includes("đáp án đúng") || cellText.includes("dap an dung"))
        ) {
          continue;
        }
        // Cột "đáp án" chung → answer, không phải opt
        if (
          (key === "optA" || key === "optB" || key === "optC" || key === "optD") &&
          /^(đáp án|dap an)$/i.test(cellText)
        ) {
          continue;
        }
        if (!best || alias.length > best.len) {
          best = { key, len: alias.length };
        }
      }
    }
  }
  return best?.key ?? null;
}

function detectColumnMap(headerRow: any[]): Record<ColKey, number> {
  const map = { ...DEFAULT_COLS };
  const found: Partial<Record<ColKey, number>> = {};

  for (let c = 0; c < headerRow.length; c++) {
    const text = normalizeHeaderCell(headerRow[c]);
    if (!text) continue;
    const key = matchHeaderKey(text);
    if (key && found[key] === undefined) {
      found[key] = c;
    }
  }

  const mappedCount = Object.keys(found).length;
  // Chỉ ghi đè khi nhận diện được đủ cột lõi
  if (
    mappedCount >= 3 &&
    (found.content !== undefined || found.type !== undefined) &&
    (found.answer !== undefined || found.optA !== undefined)
  ) {
    for (const key of Object.keys(DEFAULT_COLS) as ColKey[]) {
      if (found[key] !== undefined) map[key] = found[key]!;
    }
  }
  return map;
}

function defaultPointsForType(type: QuestionType): number {
  if (type === "trac_nghiem") return 0.25;
  if (type === "dung_sai") return 1.0;
  return 0.5;
}

function parseQuestionType(raw: string): QuestionType | null {
  const t = raw.trim().toLowerCase().normalize("NFC");
  if (!t) return null;

  if (
    t.includes("trac_nghiem") ||
    t.includes("trắc nghiệm") ||
    t.includes("trac nghiem") ||
    t === "mcq" ||
    t === "tn" ||
    t === "1" ||
    t === "i" ||
    t === "phan i" ||
    t === "phần i"
  ) {
    return "trac_nghiem";
  }
  if (
    t.includes("dung_sai") ||
    t.includes("đúng/sai") ||
    t.includes("đúng sai") ||
    t.includes("dung sai") ||
    t === "tf" ||
    t === "ds" ||
    t === "2" ||
    t === "ii" ||
    t === "phan ii" ||
    t === "phần ii"
  ) {
    return "dung_sai";
  }
  if (
    t.includes("tra_loi_ngan") ||
    t.includes("trả lời ngắn") ||
    t.includes("tra loi ngan") ||
    t === "short" ||
    t === "tln" ||
    t === "3" ||
    t === "iii" ||
    t === "phan iii" ||
    t === "phần iii"
  ) {
    return "tra_loi_ngan";
  }
  return null;
}

/**
 * Phân tích chuỗi đúng/sai 4 ý:
 * "Đ-S-Đ-S" | "ĐĐSS" | "D S D S" | "true,false,true,false" | "1-0-1-0"
 */
function parseTrueFalseAnswerString(raw: string): boolean[] | null {
  const original = raw.trim();
  if (!original) return null;

  // Dạng từ đầy đủ: true/false, đúng/sai
  const wordParts = original
    .split(/[-–,;|/\\\s]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (wordParts.length >= 4) {
    const flags: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const w = wordParts[i].toLowerCase().normalize("NFC");
      if (["đ", "d", "đúng", "dung", "true", "t", "1", "yes"].includes(w)) flags.push(true);
      else if (["s", "sai", "false", "f", "0", "no"].includes(w)) flags.push(false);
      else break;
    }
    if (flags.length === 4) return flags;
  }

  const clean = original
    .toUpperCase()
    .normalize("NFC")
    .replace(/TRUE/g, "Đ")
    .replace(/FALSE/g, "S")
    .replace(/ĐÚNG|DUNG/g, "Đ")
    .replace(/SAI/g, "S")
    .replace(/[^ĐDTS01]/g, "");

  if (clean.length < 4) return null;

  const result: boolean[] = [];
  for (let i = 0; i < 4; i++) {
    const char = clean[i];
    if (char === "Đ" || char === "D" || char === "T" || char === "1") result.push(true);
    else if (char === "S" || char === "F" || char === "0") result.push(false);
    else return null;
  }
  return result;
}

function cellStr(row: any[], idx: number): string {
  const v = row[idx];
  if (v === undefined || v === null) return "";
  return String(v).trim();
}

function countDataRows(sheet: XLSX.WorkSheet): number {
  const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: "" });
  return rows.filter(
    (r) => Array.isArray(r) && r.some((c) => c !== null && c !== undefined && String(c).trim() !== "")
  ).length;
}

function pickBestSheetName(workbook: XLSX.WorkBook): string {
  const names = workbook.SheetNames || [];
  if (names.length === 0) return "";

  let best = names[0];
  let bestScore = -1;

  for (const name of names) {
    const lower = name.toLowerCase();
    if (lower.includes("hướng dẫn") || lower.includes("huong dan") || lower.includes("guide")) {
      continue;
    }
    const sheet = workbook.Sheets[name];
    if (!sheet) continue;
    // Trừ 1 dòng header
    const rows = Math.max(0, countDataRows(sheet) - 1);
    let score = rows * 10;
    // Form chỉ được ưu tiên khi đã điền nhiều câu (> 6 dòng dữ liệu)
    if (/form|nhập|nhap|trống|trong/i.test(name)) {
      score += rows > 6 ? 500 : 20;
    }
    if (/mẫu|mau|sample|demo|chuẩn|chuan/i.test(name)) {
      score += 30;
    }
    if (score > bestScore) {
      bestScore = score;
      best = name;
    }
  }
  return best;
}

/**
 * Tạo file mẫu Excel 9 cột — dùng khi hết token Gemini / không cần AI
 */
export function buildAnswerKeyTemplateWorkbook() {
  const wb = XLSX.utils.book_new();

  const header = [
    "Mã câu",
    "Loại câu",
    "Nội dung câu hỏi",
    "Lựa chọn A / Ý a",
    "Lựa chọn B / Ý b",
    "Lựa chọn C / Ý c",
    "Lựa chọn D / Ý d",
    "Đáp án đúng",
    "Điểm số",
  ];

  const sampleRows: (string | number)[][] = [header];

  for (const q of SAMPLE_HOMEWORK_QUESTIONS) {
    const pts = defaultPointsForType(q.type);
    if (q.type === "trac_nghiem") {
      sampleRows.push([
        q.id,
        "trac_nghiem",
        q.content,
        q.options?.A || "",
        q.options?.B || "",
        q.options?.C || "",
        q.options?.D || "",
        q.correct_answer || "A",
        pts,
      ]);
    } else if (q.type === "dung_sai") {
      const subs = q.sub_questions || [];
      const tfString = subs.map((s) => (s.correct_answer ? "Đ" : "S")).join("-");
      sampleRows.push([
        q.id,
        "dung_sai",
        q.content,
        subs[0]?.content || "",
        subs[1]?.content || "",
        subs[2]?.content || "",
        subs[3]?.content || "",
        tfString,
        pts,
      ]);
    } else if (q.type === "tra_loi_ngan") {
      sampleRows.push([
        q.id,
        "tra_loi_ngan",
        q.content,
        "",
        "",
        "",
        "",
        q.correct_answer || "",
        pts,
      ]);
    }
  }

  const ws1 = XLSX.utils.aoa_to_sheet(sampleRows);
  ws1["!cols"] = [
    { wch: 8 },
    { wch: 14 },
    { wch: 50 },
    { wch: 28 },
    { wch: 28 },
    { wch: 28 },
    { wch: 28 },
    { wch: 16 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, ws1, "Đề mẫu chuẩn Bộ GD&ĐT");

  // Form trống theo cấu trúc đề chuẩn 12 + 4 + 6
  const blankRows: (string | number)[][] = [
    header,
    [
      1,
      "trac_nghiem",
      "Cho hàm số $y=f(x)$ có đạo hàm trên $\\mathbb{R}$ thỏa $f'(x)<0,\\forall x\\in(1;2)$ và $f'(x)>0,\\forall x\\in(2;3)$. Phát biểu nào sau đây là đúng?",
      "Đồng biến trên cả $(1;2)$ và $(2;3)$",
      "Nghịch biến trên cả $(1;2)$ và $(2;3)$",
      "Đồng biến trên $(1;2)$, nghịch biến trên $(2;3)$",
      "Nghịch biến trên $(1;2)$, đồng biến trên $(2;3)$",
      "D",
      0.25,
    ],
    [
      2,
      "trac_nghiem",
      "Giá trị cực đại của hàm số $f(x)=2x^3-9x^2-24x+1$ là",
      "$-1$",
      "$14$",
      "$4$",
      "$-111$",
      "A",
      0.25,
    ],
    [
      13,
      "dung_sai",
      "Hàm số $y=f(x)$ liên tục trên $\\mathbb{R}$ và có bảng biến thiên như sau: (dán LaTeX array hoặc mô tả). Xét Đúng/Sai:",
      "Đồ thị có hai đường tiệm cận ngang",
      "GTNN trên $(-\\infty;+\\infty)$ bằng 8",
      "Hàm số đồng biến trên $(8;38)$",
      "GTLN trên $\\mathbb{R}$ bằng 142",
      "S-Đ-S-S",
      1.0,
    ],
    [
      17,
      "tra_loi_ngan",
      "Doanh nghiệp sản xuất $x$ sản phẩm ($0\\le x\\le 2000$), $R(x)=16x-0{,}005x^2$, thuế 5% doanh thu, chi phí 4 triệu/sp. Tìm $x$ để lợi nhuận lớn nhất.",
      "",
      "",
      "",
      "",
      "1179",
      0.5,
    ],
    [
      18,
      "tra_loi_ngan",
      "Câu trả lời ngắn — có thể ghi nhiều đáp án tương đương cách nhau bởi | (ví dụ: $1,76|1.76|44/25$)",
      "",
      "",
      "",
      "",
      "1,76|1.76",
      0.5,
    ],
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(blankRows);
  ws2["!cols"] = ws1["!cols"];
  XLSX.utils.book_append_sheet(wb, ws2, "Form nhập bài tập trống");

  const guideRows = [
    ["HƯỚNG DẪN — IMPORT BÀI TẬP BẰNG EXCEL (KHÔNG CẦN AI / HẾT TOKEN GEMINI)"],
    ["Lớp Toán Thầy Tài · Form 9 cột · Chuẩn đề THPT 3 dạng Bộ GD&ĐT"],
    [""],
    ["KHI NÀO DÙNG EXCEL?"],
    ["  - Hết GEMINI_API_KEY / hết token / AI parse PDF lỗi."],
    ["  - Muốn nhập đáp án thủ công chắc chắn 100% trước khi giao bài."],
    ["  - Copy nhanh từ ngân hàng câu hỏi có sẵn."],
    [""],
    ["1. QUY ĐỊNH CỘT (có thể đổi thứ tự — hệ thống tự nhận diện tiêu đề):"],
    ["  A. Mã câu | B. Loại câu | C. Nội dung | D–G. A/B/C/D hoặc ý a/b/c/d | H. Đáp án đúng | I. Điểm số"],
    [""],
    ["2. MÃ LOẠI CÂU (cột B) — chấp nhận nhiều alias:"],
    ["  - trac_nghiem | trắc nghiệm | TN | mcq | 1"],
    ["  - dung_sai | đúng sai | Đúng/Sai | DS | tf | 2"],
    ["  - tra_loi_ngan | trả lời ngắn | TLN | short | 3"],
    [""],
    ["3. ĐÁP ÁN ĐÚNG (cột H):"],
    ["  - trac_nghiem : A | B | C | D"],
    ["  - dung_sai    : Đ-S-Đ-S | ĐĐSS | DSDS | true-false-true-false | 1-0-1-0"],
    ["  - tra_loi_ngan: số/biểu thức; nhiều đáp án tương đương cách nhau bởi | hoặc / hoặc ,"],
    ["                 Ví dụ: 1,76|1.76|44/25"],
    [""],
    ["4. ĐIỂM SỐ MẶC ĐỊNH (nếu cột I trống) — chuẩn đề mới:"],
    ["  - trac_nghiem = 0.25 | dung_sai = 1.0 | tra_loi_ngan = 0.5"],
    ["  - Có thể sửa điểm từng câu trên web sau khi import."],
    [""],
    ["5. BAREM ĐÚNG/SAI (Bộ GD&ĐT):"],
    ["  - 1 ý đúng = 10% | 2 ý = 25% | 3 ý = 50% | 4 ý = 100% điểm câu"],
    [""],
    ["6. CÔNG THỨC TOÁN (KaTeX):"],
    ["  - Bọc trong $...$  Ví dụ: $y=x^3-3x$, $\\frac{a}{b}$, $\\sqrt{2}$, $(0;2)$"],
    ["  - Bảng biến thiên: dùng $$\\begin{array}{...}...\\end{array}$$ hoặc cắt ảnh trên web sau import."],
    [""],
    ["7. SHEET NÀO ĐƯỢC ĐỌC?"],
    ["  - Ưu tiên sheet 'Form nhập bài tập trống' nếu đã điền."],
    ["  - Bỏ qua sheet 'Hướng dẫn'."],
    ["  - Dòng lỗi sẽ bị bỏ qua; các câu hợp lệ vẫn được nạp (kèm cảnh báo)."],
    [""],
    ["8. SAU KHI IMPORT:"],
    ["  - Xem trước trên web → click đổi đáp án TN → bật Đúng/Sai → sửa TLN → gắn ảnh (crop/dán)."],
    ["  - Banner vàng chỉ hiện với câu còn thiếu đáp án/phương án."],
  ];
  const ws3 = XLSX.utils.aoa_to_sheet(guideRows);
  ws3["!cols"] = [{ wch: 95 }];
  XLSX.utils.book_append_sheet(wb, ws3, "Hướng dẫn chi tiết");

  return wb;
}

/**
 * Parse file Excel bài tập — resilient: nạp câu hợp lệ, cảnh báo dòng lỗi (không fail cả file).
 */
export function parseHomeworkExcelFile(buffer: ArrayBuffer | Uint8Array): ExcelParseResult {
  try {
    const workbook = XLSX.read(buffer, { type: "array", raw: false });

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return { success: false, error: "File Excel rỗng, không tìm thấy bảng tính nào." };
    }

    const targetSheetName = pickBestSheetName(workbook);
    const sheet = workbook.Sheets[targetSheetName];
    if (!sheet) {
      return { success: false, error: `Không thể đọc sheet "${targetSheetName}".` };
    }

    const rawRows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: "" });
    if (!rawRows || rawRows.length === 0) {
      return { success: false, error: `Bảng tính "${targetSheetName}" không có dữ liệu.` };
    }

    let headerRowIdx = -1;
    let colMap = { ...DEFAULT_COLS };

    for (let r = 0; r < Math.min(rawRows.length, 15); r++) {
      const row = rawRows[r];
      if (!Array.isArray(row)) continue;
      const detected = detectColumnMap(row);
      const texts = row.map(normalizeHeaderCell).join(" | ");
      const looksLikeHeader =
        texts.includes("nội dung") ||
        texts.includes("noi dung") ||
        texts.includes("loại câu") ||
        texts.includes("loai cau") ||
        texts.includes("câu hỏi") ||
        texts.includes("cau hoi") ||
        texts.includes("đáp án") ||
        texts.includes("dap an") ||
        texts.includes("kết quả") ||
        texts.includes("ket qua") ||
        texts.includes("mã câu") ||
        texts.includes("ma cau") ||
        (texts.includes("stt") && texts.includes("dạng")) ||
        (texts.includes("stt") && (texts.includes("a") || texts.includes("type")));
      if (looksLikeHeader) {
        headerRowIdx = r;
        colMap = detected;
        break;
      }
    }

    const startRow = headerRowIdx !== -1 ? headerRowIdx + 1 : 0;
    const questions: HomeworkQuestion[] = [];
    const rowErrors: string[] = [];
    const warnings: string[] = [];
    const seenIds = new Set<number>();

    for (let r = startRow; r < rawRows.length; r++) {
      const row = rawRows[r];
      if (!Array.isArray(row) || row.length === 0) continue;

      const rawId = row[colMap.id];
      const rawType = cellStr(row, colMap.type);
      const rawContent = cellStr(row, colMap.content);
      const optA = cellStr(row, colMap.optA);
      const optB = cellStr(row, colMap.optB);
      const optC = cellStr(row, colMap.optC);
      const optD = cellStr(row, colMap.optD);
      const rawAnswer = cellStr(row, colMap.answer);
      const rawPoints = row[colMap.points];

      if (!rawId && !rawType && !rawContent && !rawAnswer && !optA) continue;

      // Bỏ qua dòng còn là header phụ
      if (/^(mã câu|ma cau|loại câu|nội dung)/i.test(rawType) || /^(mã câu|nội dung)/i.test(rawContent)) {
        continue;
      }

      const rowNum = r + 1;

      let qId =
        typeof rawId === "number"
          ? rawId
          : parseInt(String(rawId ?? "").replace(/[^0-9]/g, ""), 10);
      if (isNaN(qId) || qId <= 0) {
        qId = questions.length + 1;
      }

      if (seenIds.has(qId)) {
        rowErrors.push(`Dòng ${rowNum}: Trùng Mã câu ${qId} — đã bỏ qua.`);
        continue;
      }

      let qType = parseQuestionType(rawType);
      // Chỉ suy luận loại khi cột loại ĐỂ TRỐNG (không đoán khi thầy gõ sai mã)
      if (!qType && !rawType) {
        if (optA && optB && optC && optD && rawAnswer) {
          const maybeTf = parseTrueFalseAnswerString(rawAnswer);
          if (maybeTf) qType = "dung_sai";
          else if (["A", "B", "C", "D"].includes(rawAnswer.toUpperCase())) qType = "trac_nghiem";
        } else if (optA && optB && ["A", "B", "C", "D"].includes(rawAnswer.toUpperCase())) {
          qType = "trac_nghiem";
        } else if (rawContent && !optA && !optB) {
          qType = "tra_loi_ngan";
        }
      }

      if (!qType) {
        rowErrors.push(
          `Dòng ${rowNum} (Câu ${qId}): Loại câu "${rawType || "(trống)"}" không nhận diện được. Dùng trac_nghiem / dung_sai / tra_loi_ngan (hoặc TN / DS / TLN).`
        );
        continue;
      }

      if (!rawContent) {
        rowErrors.push(`Dòng ${rowNum} (Câu ${qId}): Thiếu nội dung câu hỏi.`);
        continue;
      }

      let points = defaultPointsForType(qType);
      if (rawPoints !== undefined && rawPoints !== null && String(rawPoints).trim() !== "") {
        const p = parseFloat(String(rawPoints).replace(",", "."));
        if (!isNaN(p) && p > 0) points = p;
        else warnings.push(`Dòng ${rowNum} (Câu ${qId}): Điểm không hợp lệ — dùng mặc định ${points}.`);
      }

      if (qType === "trac_nghiem") {
        if (!optA || !optB) {
          rowErrors.push(`Dòng ${rowNum} (Câu ${qId}): Trắc nghiệm cần ít nhất lựa chọn A và B.`);
          continue;
        }
        const cleanAns = rawAnswer.toUpperCase().replace(/[^A-D]/g, "");
        const ansLetter = cleanAns.charAt(0);
        let needsReview = false;
        let finalAns = ansLetter;
        if (!["A", "B", "C", "D"].includes(ansLetter)) {
          finalAns = "A";
          needsReview = true;
          warnings.push(
            `Dòng ${rowNum} (Câu ${qId}): Đáp án TN "${rawAnswer}" trống/sai — tạm đặt A, thầy chọn lại trên web.`
          );
        }

        seenIds.add(qId);
        questions.push({
          id: qId,
          type: "trac_nghiem",
          content: rawContent,
          options: {
            A: optA,
            B: optB,
            C: optC || "",
            D: optD || "",
          },
          correct_answer: finalAns,
          points,
          needs_review: needsReview,
        });
        if (!optC || !optD) {
          warnings.push(`Dòng ${rowNum} (Câu ${qId}): Thiếu C hoặc D — vẫn nạp, nên bổ sung trên web.`);
        }
      } else if (qType === "dung_sai") {
        if (!optA || !optB || !optC || !optD) {
          rowErrors.push(`Dòng ${rowNum} (Câu ${qId}): Đúng/Sai cần đủ 4 ý a–d ở các cột lựa chọn.`);
          continue;
        }
        let tfAnswers = parseTrueFalseAnswerString(rawAnswer);
        let needsReview = false;
        if (!tfAnswers) {
          tfAnswers = [true, false, true, false];
          needsReview = true;
          warnings.push(
            `Dòng ${rowNum} (Câu ${qId}): Đáp án Đ/S "${rawAnswer}" không đọc được — tạm Đ-S-Đ-S, thầy chỉnh trên web.`
          );
        }

        const subQuestions: TrueFalseSubQuestion[] = [
          { sub_id: "a", content: optA, correct_answer: tfAnswers[0] },
          { sub_id: "b", content: optB, correct_answer: tfAnswers[1] },
          { sub_id: "c", content: optC, correct_answer: tfAnswers[2] },
          { sub_id: "d", content: optD, correct_answer: tfAnswers[3] },
        ];

        seenIds.add(qId);
        questions.push({
          id: qId,
          type: "dung_sai",
          content: rawContent,
          sub_questions: subQuestions,
          points,
          needs_review: needsReview,
        });
      } else {
        // tra_loi_ngan
        const hasAns = Boolean(rawAnswer);
        if (!hasAns) {
          warnings.push(`Dòng ${rowNum} (Câu ${qId}): Chưa có đáp án TLN — vẫn nạp, thầy điền trên web.`);
        }
        seenIds.add(qId);
        questions.push({
          id: qId,
          type: "tra_loi_ngan",
          content: rawContent,
          correct_answer: rawAnswer,
          points,
          needs_review: !hasAns,
        });
      }
    }

    if (questions.length === 0) {
      return {
        success: false,
        error:
          rowErrors.length > 0
            ? `Không nạp được câu nào. ${rowErrors.length} lỗi định dạng:`
            : `Không tìm thấy câu hỏi hợp lệ trong sheet "${targetSheetName}". Kiểm tra form 9 cột hoặc tải lại file mẫu.`,
        row_errors: rowErrors.slice(0, 30),
      };
    }

    questions.sort((a, b) => a.id - b.id);

    // Chuẩn hóa lại id liên tục nếu thầy đánh số loạn — giữ nguyên id gốc để khớp đề giấy
    const totalPoints = questions.reduce((s, q) => s + (q.points || 0), 0);
    if (totalPoints > 0 && Math.abs(totalPoints - 10) > 0.05) {
      warnings.push(
        `Tổng điểm các câu ≈ ${Math.round(totalPoints * 100) / 100} (đề chuẩn thường = 10.0). Có thể chỉnh điểm từng câu trên web.`
      );
    }

    if (rowErrors.length > 0) {
      warnings.unshift(`Đã bỏ qua ${rowErrors.length} dòng lỗi; nạp thành công ${questions.length} câu.`);
    }

    return {
      success: true,
      questions,
      total_questions: questions.length,
      sheet_name: targetSheetName,
      warnings: warnings.slice(0, 20),
      row_errors: rowErrors.length > 0 ? rowErrors.slice(0, 30) : undefined,
    };
  } catch (err: any) {
    console.error("Lỗi parseHomeworkExcelFile:", err);
    return {
      success: false,
      error: "Lỗi đọc file Excel: " + (err.message || "Tệp hỏng hoặc không đúng định dạng"),
    };
  }
}
