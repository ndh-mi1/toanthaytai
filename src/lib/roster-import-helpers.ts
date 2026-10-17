/**
 * Phase 2 — Import/diff roster Sheet → Bàn điều khiển ca
 * Hỗ trợ:
 *  - Long: class_name | student_code | full_name
 *  - Wide: cặp cột MÃ HS | HỌ VÀ TÊN dưới header ca (kiểu Sheet thầy)
 */

import * as XLSX from "xlsx";
import { normalizeStudentCode } from "@/lib/class-board-helpers";

export type RosterImportRow = {
  class_key: string;
  student_code: string;
  full_name: string;
  rowNumber: number;
};

export type RosterImportError = {
  rowNumber: number;
  message: string;
};

export type RosterParseResult = {
  rows: RosterImportRow[];
  errors: RosterImportError[];
  detected_classes: string[];
  format: "long" | "wide" | "unknown";
};

function normHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ");
}

function isCodeHeader(h: string): boolean {
  const n = normHeader(h);
  return (
    n === "ma hs" ||
    n === "mahs" ||
    n === "student_code" ||
    n === "student code" ||
    n === "ma hoc sinh" ||
    n.includes("ma hs")
  );
}

function isNameHeader(h: string): boolean {
  const n = normHeader(h);
  return (
    n === "ho va ten" ||
    n === "ho ten" ||
    n === "full_name" ||
    n === "full name" ||
    n === "ten" ||
    n.includes("ho va ten") ||
    n.includes("ho ten")
  );
}

function isClassHeader(h: string): boolean {
  const n = normHeader(h);
  return (
    n === "class" ||
    n === "lop" ||
    n === "ten lop" ||
    n === "class_name" ||
    n === "class name" ||
    n === "ca" ||
    n === "ten ca"
  );
}

function looksLikeStudentCode(v: string): boolean {
  const c = normalizeStudentCode(v);
  if (!c) return false;
  // K18-002, D1-01, HS001…
  return /^[A-Z0-9][A-Z0-9._-]{1,24}$/.test(c);
}

/**
 * Parse long format: mỗi dòng 1 em + 1 ca
 */
export function parseRosterLongMatrix(
  matrix: string[][],
  startRow = 0
): RosterParseResult {
  const errors: RosterImportError[] = [];
  const rows: RosterImportRow[] = [];
  if (matrix.length < 2) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, message: "File trống hoặc thiếu header." }],
      detected_classes: [],
      format: "unknown",
    };
  }

  const header = matrix[startRow].map((c) => String(c ?? ""));
  let classIdx = -1;
  let codeIdx = -1;
  let nameIdx = -1;

  header.forEach((h, i) => {
    if (isClassHeader(h)) classIdx = i;
    else if (isCodeHeader(h)) codeIdx = i;
    else if (isNameHeader(h)) nameIdx = i;
  });

  // Fallback vị trí cố định
  if (classIdx < 0 && codeIdx < 0 && nameIdx < 0 && header.length >= 3) {
    classIdx = 0;
    codeIdx = 1;
    nameIdx = 2;
  }

  if (classIdx < 0 || codeIdx < 0 || nameIdx < 0) {
    return {
      rows: [],
      errors: [
        {
          rowNumber: startRow + 1,
          message:
            "Không nhận ra cột long-format (cần: Lớp/Ca, Mã HS, Họ và tên).",
        },
      ],
      detected_classes: [],
      format: "unknown",
    };
  }

  const classSet = new Set<string>();
  for (let r = startRow + 1; r < matrix.length; r++) {
    const line = matrix[r] || [];
    const classKey = String(line[classIdx] ?? "").trim();
    const codeRaw = String(line[codeIdx] ?? "").trim();
    const name = String(line[nameIdx] ?? "").trim();
    if (!classKey && !codeRaw && !name) continue;

    const code = normalizeStudentCode(codeRaw);
    const rowNumber = r + 1;
    if (!classKey) {
      errors.push({ rowNumber, message: "Thiếu tên lớp/ca." });
      continue;
    }
    if (!code || !looksLikeStudentCode(codeRaw)) {
      errors.push({ rowNumber, message: `Mã HS không hợp lệ: «${codeRaw}».` });
      continue;
    }
    if (!name || name.length < 2) {
      errors.push({ rowNumber, message: "Thiếu họ và tên." });
      continue;
    }
    classSet.add(classKey);
    rows.push({
      class_key: classKey,
      student_code: code,
      full_name: name.replace(/\s+/g, " "),
      rowNumber,
    });
  }

  return {
    rows,
    errors,
    detected_classes: Array.from(classSet),
    format: "long",
  };
}

function isStudentCountRow(cells: string[]): boolean {
  const joined = cells
    .map((c) => String(c ?? "").trim())
    .filter(Boolean)
    .join(" ");
  if (!joined) return false;
  const n = normHeader(joined);
  return (
    /\d+\s*hoc\s*sinh/.test(n) ||
    /\d+\s*hs\b/.test(n) ||
    n === "hoc sinh" ||
    /^si\s*so/.test(n)
  );
}

/** Rút tên ca ngắn từ "ĐẠI D1 • T4 19H30–21H" → "ĐẠI D1" (giữ nguyên cho map UI) */
export function shortClassLabel(raw: string): string {
  const s = String(raw ?? "").trim();
  if (!s) return s;
  const cut = s.split(/\s*[•·|–—]\s*/)[0]?.trim();
  return cut || s;
}

/**
 * Parse wide format kiểu Sheet thầy (nhiều lớp cạnh nhau, 1 file):
 * Hàng 0: tên ca (merge 2 cột) — "ĐẠI D1 • T4 19H30–21H"
 * Hàng 1 (tuỳ chọn): "57 học sinh"
 * Hàng header: MÃ HS | HỌ VÀ TÊN lặp theo từng ca
 * Hàng tiếp: dữ liệu
 */
export function parseRosterWideMatrix(matrix: string[][]): RosterParseResult {
  const errors: RosterImportError[] = [];
  const rows: RosterImportRow[] = [];
  if (matrix.length < 3) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, message: "Wide-format cần ≥3 hàng." }],
      detected_classes: [],
      format: "unknown",
    };
  }

  const asRow = (r: number) =>
    (matrix[r] || []).map((c) => String(c ?? "").trim());

  // Tìm hàng header MÃ HS | HỌ VÀ TÊN
  let headerRowIdx = -1;
  type Pair = { classKey: string; codeCol: number; nameCol: number };
  let pairs: Pair[] = [];

  for (let r = 0; r < Math.min(matrix.length, 8); r++) {
    const row = asRow(r);
    const found: { codeCol: number; nameCol: number }[] = [];
    for (let c = 0; c < row.length - 1; c++) {
      if (isCodeHeader(row[c]) && isNameHeader(row[c + 1])) {
        found.push({ codeCol: c, nameCol: c + 1 });
        c++;
      }
    }
    if (found.length > 0) {
      headerRowIdx = r;
      // Tìm hàng tên lớp phía trên (bỏ qua hàng sĩ số)
      let titleRowIdx = r - 1;
      while (titleRowIdx >= 0 && isStudentCountRow(asRow(titleRowIdx))) {
        titleRowIdx -= 1;
      }
      if (titleRowIdx < 0) titleRowIdx = 0;
      const titleRow = asRow(titleRowIdx);

      let lastClass = "";
      const classForCol: string[] = [];
      const width = Math.max(titleRow.length, row.length);
      for (let c = 0; c < width; c++) {
        if (titleRow[c]) lastClass = titleRow[c];
        classForCol[c] = lastClass;
      }

      pairs = found.map((f) => {
        const raw =
          classForCol[f.codeCol] ||
          classForCol[f.nameCol] ||
          `Cot_${f.codeCol + 1}`;
        return {
          classKey: shortClassLabel(raw) || raw,
          codeCol: f.codeCol,
          nameCol: f.nameCol,
        };
      });
      break;
    }
  }

  // Fallback cũ: hàng 0 = tên ca, hàng 1 = header hoặc data
  if (headerRowIdx < 0) {
    const row0 = asRow(0);
    const row1 = asRow(1);
    let lastClass = "";
    const classForCol: string[] = [];
    for (let c = 0; c < Math.max(row0.length, row1.length); c++) {
      if (row0[c]) lastClass = row0[c];
      classForCol[c] = lastClass;
    }
    for (let c = 0; c < row1.length - 1; c++) {
      if (isCodeHeader(row1[c]) && isNameHeader(row1[c + 1])) {
        pairs.push({
          classKey: shortClassLabel(classForCol[c] || classForCol[c + 1]),
          codeCol: c,
          nameCol: c + 1,
        });
        c++;
      }
    }
    if (pairs.length === 0) {
      const width = Math.max(...matrix.map((r) => r.length), 0);
      for (let c = 0; c + 1 < width; c += 2) {
        const classKey = shortClassLabel(
          classForCol[c] || row0[c] || `Cot_${c + 1}`
        );
        if (!classKey) continue;
        pairs.push({ classKey, codeCol: c, nameCol: c + 1 });
      }
      headerRowIdx = 0;
    } else {
      headerRowIdx = 1;
    }
  }

  if (pairs.length === 0) {
    return {
      rows: [],
      errors: [
        {
          rowNumber: 2,
          message:
            "Không nhận ra cặp cột MÃ HS | HỌ VÀ TÊN (wide-format nhiều lớp).",
        },
      ],
      detected_classes: [],
      format: "unknown",
    };
  }

  const classSet = new Set<string>();
  const dataStart = headerRowIdx + 1;

  for (let r = dataStart; r < matrix.length; r++) {
    const line = matrix[r] || [];
    if (isStudentCountRow(line.map((c) => String(c ?? "")))) continue;

    let any = false;
    for (const p of pairs) {
      const codeRaw = String(line[p.codeCol] ?? "").trim();
      const name = String(line[p.nameCol] ?? "").trim();
      if (!codeRaw && !name) continue;
      any = true;
      const code = normalizeStudentCode(codeRaw);
      const rowNumber = r + 1;
      if (!code || !looksLikeStudentCode(codeRaw)) {
        errors.push({
          rowNumber,
          message: `[${p.classKey}] Mã HS không hợp lệ: «${codeRaw}».`,
        });
        continue;
      }
      if (!name || name.length < 2) {
        errors.push({
          rowNumber,
          message: `[${p.classKey}] Thiếu họ tên cho ${code}.`,
        });
        continue;
      }
      classSet.add(p.classKey);
      rows.push({
        class_key: p.classKey,
        student_code: code,
        full_name: name.replace(/\s+/g, " "),
        rowNumber,
      });
    }
    if (!any) continue;
  }

  return {
    rows,
    errors,
    detected_classes: Array.from(classSet),
    format: "wide",
  };
}

export function parseRosterMatrix(matrix: string[][]): RosterParseResult {
  if (!matrix.length) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, message: "Không có dữ liệu." }],
      detected_classes: [],
      format: "unknown",
    };
  }

  const header = (matrix[0] || []).map((c) => String(c ?? ""));
  const hasLongHeaders =
    header.some(isClassHeader) &&
    header.some(isCodeHeader) &&
    header.some(isNameHeader);

  if (hasLongHeaders) {
    return parseRosterLongMatrix(matrix, 0);
  }

  // Thử wide trước (Sheet thầy)
  const wide = parseRosterWideMatrix(matrix);
  if (wide.rows.length > 0 || wide.format === "wide") {
    // Nếu wide lỗi nặng, fallback long
    if (wide.rows.length === 0 && wide.errors.length > 0) {
      const long = parseRosterLongMatrix(matrix, 0);
      if (long.rows.length > 0) return long;
    }
    return { ...wide, format: wide.rows.length ? "wide" : wide.format };
  }

  return parseRosterLongMatrix(matrix, 0);
}

export function parseRosterTsv(tsv: string): RosterParseResult {
  const lines = tsv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  const matrix = lines.map((l) => l.split("\t").map((c) => c.trim()));
  return parseRosterMatrix(matrix);
}

/** Sheet chỉ có Mã HS | Họ tên — class_key lấy từ tên sheet */
export function parseRosterCodeNameSheet(
  matrix: string[][],
  classKey: string
): RosterParseResult {
  const errors: RosterImportError[] = [];
  const rows: RosterImportRow[] = [];
  if (matrix.length < 2) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, message: "Sheet trống." }],
      detected_classes: [],
      format: "unknown",
    };
  }
  const header = (matrix[0] || []).map((c) => String(c ?? ""));
  let codeIdx = -1;
  let nameIdx = -1;
  header.forEach((h, i) => {
    if (isCodeHeader(h)) codeIdx = i;
    else if (isNameHeader(h)) nameIdx = i;
  });
  if (codeIdx < 0 && nameIdx < 0 && header.length >= 2) {
    codeIdx = 0;
    nameIdx = 1;
  }
  if (codeIdx < 0 || nameIdx < 0) {
    return {
      rows: [],
      errors: [
        {
          rowNumber: 1,
          message: "Cần cột Mã HS và Họ và tên.",
        },
      ],
      detected_classes: [],
      format: "unknown",
    };
  }
  const key = classKey.replace(/_/g, " ").trim() || "Lớp";
  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r] || [];
    const codeRaw = String(line[codeIdx] ?? "").trim();
    const name = String(line[nameIdx] ?? "").trim();
    if (!codeRaw && !name) continue;
    if (codeRaw.startsWith("#")) continue;
    const code = normalizeStudentCode(codeRaw);
    const rowNumber = r + 1;
    if (!code || !looksLikeStudentCode(codeRaw)) {
      errors.push({ rowNumber, message: `Mã HS không hợp lệ: «${codeRaw}».` });
      continue;
    }
    if (!name || name.length < 2) {
      errors.push({ rowNumber, message: "Thiếu họ và tên." });
      continue;
    }
    rows.push({
      class_key: key,
      student_code: code,
      full_name: name.replace(/\s+/g, " "),
      rowNumber,
    });
  }
  return {
    rows,
    errors,
    detected_classes: rows.length ? [key] : [],
    format: "long",
  };
}

function sheetToMatrix(sheet: XLSX.WorkSheet): string[][] {
  return XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  }) as string[][];
}

function looksLikeWideTitleRow(row: string[]): boolean {
  // Hàng tên ca: nhiều ô có chữ, không phải header MÃ HS / Họ tên
  const filled = row.map((c) => String(c ?? "").trim()).filter(Boolean);
  if (filled.length === 0) return false;
  if (filled.some((c) => isCodeHeader(c) || isNameHeader(c))) return false;
  if (isStudentCountRow(row)) return false;
  // Có vẻ tên lớp/ca (ĐẠI D1, HÌNH H1, …) hoặc có lịch
  return filled.some(
    (c) =>
      /[a-zA-ZÀ-ỹ0-9]/.test(c) &&
      !looksLikeStudentCode(c) &&
      c.length >= 2
  );
}

export function parseRosterExcel(buffer: Buffer): RosterParseResult {
  const wb = XLSX.read(buffer, { type: "buffer" });
  if (!wb.SheetNames.length) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, message: "Workbook không có sheet." }],
      detected_classes: [],
      format: "unknown",
    };
  }

  const skip = (n: string) => /huong|guide|readme/i.test(n);
  const dataSheets = wb.SheetNames.filter((n) => !skip(n));
  if (!dataSheets.length) {
    return parseRosterMatrix(sheetToMatrix(wb.Sheets[wb.SheetNames[0]]));
  }

  let best: RosterParseResult | null = null;

  for (const name of dataSheets) {
    const matrix = sheetToMatrix(wb.Sheets[name]);
    if (!matrix.length) continue;

    const row0 = (matrix[0] || []).map((c) => String(c ?? "").trim());
    const hasCodeNameOnRow0 =
      row0.some(isCodeHeader) && row0.some(isNameHeader);
    const hasClassColOnRow0 = row0.some(isClassHeader);

    // 1) Ưu tiên wide/long auto (form nhiều ca cạnh nhau)
    let parsed = parseRosterMatrix(matrix);

    // 2) Chỉ dùng «1 sheet = 1 lớp» khi hàng đầu đúng là Mã HS | Họ tên
    //    (tránh nhầm hàng «ĐẠI D1 • T4…» → class_key = tên sheet Sheet1)
    if (
      parsed.rows.length === 0 &&
      hasCodeNameOnRow0 &&
      !hasClassColOnRow0 &&
      !looksLikeWideTitleRow(row0)
    ) {
      parsed = parseRosterCodeNameSheet(matrix, name);
    } else if (
      parsed.rows.length === 0 &&
      hasClassColOnRow0 &&
      hasCodeNameOnRow0
    ) {
      parsed = parseRosterLongMatrix(matrix, 0);
    }

    // Nếu wide có dữ liệu nhưng format unknown, vẫn nhận
    if (parsed.rows.length === 0) continue;

    const score =
      parsed.rows.length * 10 +
      (parsed.format === "wide" ? 1000 : 0) +
      parsed.detected_classes.length * 5;

    const bestScore = best
      ? best.rows.length * 10 +
        (best.format === "wide" ? 1000 : 0) +
        best.detected_classes.length * 5
      : -1;

    if (!best || score > bestScore) {
      best = {
        ...parsed,
        errors: parsed.errors.map((e) => ({
          ...e,
          message:
            dataSheets.length > 1 ? `[${name}] ${e.message}` : e.message,
        })),
      };
    }
  }

  if (best && best.rows.length > 0) return best;

  // Fallback cuối
  return parseRosterMatrix(sheetToMatrix(wb.Sheets[dataSheets[0]]));
}

/** Gợi ý khớp class_key Sheet → class_id hệ thống */
export function suggestClassMapping(
  detectedKeys: string[],
  classes: { id: string; name: string }[]
): Record<string, string | null> {
  const map: Record<string, string | null> = {};
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "");

  for (const key of detectedKeys) {
    const shortKey = shortClassLabel(key);
    const nk = norm(shortKey);
    let best: { id: string; score: number } | null = null;
    for (const c of classes) {
      const nc = norm(shortClassLabel(c.name));
      if (!nk || !nc) continue;
      let score = 0;
      if (nk === nc) score = 100;
      else if (nk.includes(nc) || nc.includes(nk)) score = 80;
      else {
        const kt = shortKey
          .toLowerCase()
          .split(/[^a-z0-9à-ỹ]+/i)
          .filter(Boolean);
        const hit = kt.filter((t) =>
          c.name.toLowerCase().includes(t)
        ).length;
        score = hit * 20;
      }
      if (!best || score > best.score) best = { id: c.id, score };
    }
    map[key] = best && best.score >= 40 ? best.id : null;
  }
  return map;
}

/** Workbook mẫu wide nhiều lớp (giống Sheet thầy) */
export function buildRosterTemplateWorkbook(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  // Hàng 1: tên ca (merge 2 cột mỗi ca) — sheet_to_json vẫn đọc ô đầu mỗi cặp
  const wide = [
    [
      "ĐẠI D1 • T4 19H30–21H",
      "",
      "ĐẠI D2 • T6 19H30–21H",
      "",
      "HÌNH H1 • T7 7H30–9H",
      "",
      "HÌNH H2 • CN 7H30–9H",
      "",
    ],
    [
      "3 học sinh",
      "",
      "2 học sinh",
      "",
      "2 học sinh",
      "",
      "2 học sinh",
      "",
    ],
    [
      "MÃ HS",
      "HỌ VÀ TÊN",
      "MÃ HS",
      "HỌ VÀ TÊN",
      "MÃ HS",
      "HỌ VÀ TÊN",
      "MÃ HS",
      "HỌ VÀ TÊN",
    ],
    [
      "K10-001",
      "Nguyễn Văn A",
      "K10-010",
      "Trần Thị B",
      "K10-020",
      "Lê Văn C",
      "K10-030",
      "Phạm Thị D",
    ],
    [
      "K10-002",
      "Bùi Ngọc Anh",
      "K10-011",
      "Hoàng Minh",
      "K10-021",
      "Đỗ Lan",
      "K10-031",
      "Vũ Hà",
    ],
    ["K10-003", "Đàm Quỳnh Anh", "", "", "", "", "", ""],
  ];
  const ws = XLSX.utils.aoa_to_sheet(wide);
  // Merge header + sĩ số mỗi ca (2 cột)
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
    { s: { r: 0, c: 2 }, e: { r: 0, c: 3 } },
    { s: { r: 0, c: 4 }, e: { r: 0, c: 5 } },
    { s: { r: 0, c: 6 }, e: { r: 0, c: 7 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } },
    { s: { r: 1, c: 2 }, e: { r: 1, c: 3 } },
    { s: { r: 1, c: 4 }, e: { r: 1, c: 5 } },
    { s: { r: 1, c: 6 }, e: { r: 1, c: 7 } },
  ];
  ws["!cols"] = Array.from({ length: 8 }, () => ({ wch: 16 }));
  XLSX.utils.book_append_sheet(wb, ws, "Danh_sach_ca");

  const guide = XLSX.utils.aoa_to_sheet([
    ["Hướng dẫn — Form nhiều lớp trong 1 file (giống Sheet thầy)"],
    [
      "1. Mỗi ca = 2 cột: MÃ HS | HỌ VÀ TÊN. Hàng 1 = tên ca (có thể kèm lịch, vd «ĐẠI D1 • T4 19H30–21H»).",
    ],
    ["2. Hàng 2 (tuỳ chọn) = sĩ số «57 học sinh» — hệ thống bỏ qua."],
    ["3. Hàng 3 = header MÃ HS | HỌ VÀ TÊN lặp lại cho từng ca."],
    ["4. Hàng 4+ = danh sách. Thêm ca = thêm cặp cột bên phải."],
    [
      "5. Admin → Lớp → Import danh sách HS → upload. Hệ thống TỰ TẠO lớp mới từ tên ca (ĐẠI D1…) + xếp HS; có thể chọn gắn vào lớp đã có nếu muốn.",
    ],
    [
      "6. Lịch (T4 19H30–21H) và khối (từ mã K10/K11/K12) được suy ra khi tạo lớp.",
    ],
  ]);
  XLSX.utils.book_append_sheet(wb, guide, "Huong_dan");

  return wb;
}

/** Placeholder class_id khi sẽ tạo lớp mới lúc apply */
export const PENDING_CLASS_PREFIX = "__new__:";

export function isPendingClassId(id: string | null | undefined): boolean {
  return !!id && id.startsWith(PENDING_CLASS_PREFIX);
}

export function pendingClassId(classKey: string): string {
  return `${PENDING_CLASS_PREFIX}${classKey}`;
}

/** Suy ra name / khối / lịch từ header Sheet + mã HS trong ca */
export function inferClassFieldsFromHeader(
  classKey: string,
  studentCodes: string[] = []
): {
  name: string;
  grade: 10 | 11 | 12;
  level: "dễ" | "vừa" | "khó";
  schedule_day: string | null;
  schedule_time: string | null;
} {
  const raw = String(classKey ?? "").trim();
  const name = shortClassLabel(raw) || raw || "Lớp mới";

  // Khối từ mã HS (K10-xxx / K11 / K12) — lấy đa số
  const gradeVotes: Record<number, number> = { 10: 0, 11: 0, 12: 0 };
  for (const code of studentCodes) {
    const m = String(code)
      .toUpperCase()
      .match(/\bK?(10|11|12)\b/);
    if (m) gradeVotes[Number(m[1])] += 1;
  }
  let grade: 10 | 11 | 12 = 10;
  let bestVote = -1;
  for (const g of [10, 11, 12] as const) {
    if (gradeVotes[g] > bestVote) {
      bestVote = gradeVotes[g];
      grade = g;
    }
  }
  // Fallback từ tên ca
  if (bestVote <= 0) {
    if (/\b12\b|K12|khoi\s*12/i.test(raw)) grade = 12;
    else if (/\b11\b|K11|khoi\s*11/i.test(raw)) grade = 11;
    else if (/\b10\b|K10|khoi\s*10/i.test(raw)) grade = 10;
  }

  // Lịch sau dấu • · |
  const after = raw.split(/\s*[•·|]\s*/).slice(1).join(" ").trim();
  const dayMap: Record<string, string> = {
    t2: "Thứ 2",
    t3: "Thứ 3",
    t4: "Thứ 4",
    t5: "Thứ 5",
    t6: "Thứ 6",
    t7: "Thứ 7",
    cn: "Chủ nhật",
  };
  let schedule_day: string | null = null;
  const dayHit = after.match(/\b(T[2-7]|CN)\b/i);
  if (dayHit) {
    schedule_day = dayMap[dayHit[1].toLowerCase()] || dayHit[1];
  }

  let schedule_time: string | null = null;
  const timeHit = after.match(
    /(\d{1,2})\s*[Hh:]?\s*(\d{0,2})\s*[–\-〜~]\s*(\d{1,2})\s*[Hh:]?\s*(\d{0,2})/
  );
  if (timeHit) {
    const h1 = timeHit[1].padStart(2, "0");
    const m1 = (timeHit[2] || "00").padStart(2, "0");
    const h2 = timeHit[3].padStart(2, "0");
    const m2 = (timeHit[4] || "00").padStart(2, "0");
    schedule_time = `${h1}:${m1} - ${h2}:${m2}`;
  }

  return {
    name,
    grade,
    level: "vừa",
    schedule_day,
    schedule_time,
  };
}

export type DiffAction =
  | "create_and_enroll"
  | "enroll_existing"
  | "rename_and_enroll"
  | "already_enrolled"
  | "skip_unmapped_class";

export type RosterDiffItem = {
  action: DiffAction;
  class_key: string;
  class_id: string | null;
  student_code: string;
  full_name: string;
  existing_student_id?: string | null;
  existing_full_name?: string | null;
  rowNumber: number;
  will_create_class?: boolean;
};

export function buildRosterDiff(params: {
  rows: RosterImportRow[];
  classMapping: Record<string, string | null>;
  studentsByCode: Map<
    string,
    { id: string; full_name: string; student_code: string }
  >;
  enrollments: Set<string>; // `${class_id}:${student_id}`
}): RosterDiffItem[] {
  const { rows, classMapping, studentsByCode, enrollments } = params;
  const out: RosterDiffItem[] = [];

  for (const row of rows) {
    const classId = classMapping[row.class_key] || null;
    if (!classId) {
      out.push({
        action: "skip_unmapped_class",
        class_key: row.class_key,
        class_id: null,
        student_code: row.student_code,
        full_name: row.full_name,
        rowNumber: row.rowNumber,
      });
      continue;
    }

    const willCreate = isPendingClassId(classId);

    const existing = studentsByCode.get(row.student_code);
    if (!existing) {
      out.push({
        action: "create_and_enroll",
        class_key: row.class_key,
        class_id: classId,
        student_code: row.student_code,
        full_name: row.full_name,
        rowNumber: row.rowNumber,
        will_create_class: willCreate,
      });
      continue;
    }

    // Lớp pending chưa có enrollment thật
    const enrollKey = willCreate ? "" : `${classId}:${existing.id}`;
    const nameChanged =
      existing.full_name.trim().toLowerCase() !==
      row.full_name.trim().toLowerCase();

    if (!willCreate && enrollments.has(enrollKey)) {
      out.push({
        action: "already_enrolled",
        class_key: row.class_key,
        class_id: classId,
        student_code: row.student_code,
        full_name: row.full_name,
        existing_student_id: existing.id,
        existing_full_name: existing.full_name,
        rowNumber: row.rowNumber,
      });
      continue;
    }

    out.push({
      action: nameChanged ? "rename_and_enroll" : "enroll_existing",
      class_key: row.class_key,
      class_id: classId,
      student_code: row.student_code,
      full_name: row.full_name,
      existing_student_id: existing.id,
      existing_full_name: existing.full_name,
      rowNumber: row.rowNumber,
      will_create_class: willCreate,
    });
  }

  return out;
}
