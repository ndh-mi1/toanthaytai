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

/**
 * Parse wide format kiểu Sheet thầy:
 * Hàng 0: header ca trên cột chẵn (hoặc merged) — "ĐẠI D1 • T4…"
 * Hàng 1: MÃ HS | HỌ VÀ TÊN lặp lại
 * Hàng 2+: dữ liệu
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

  const row0 = matrix[0].map((c) => String(c ?? "").trim());
  const row1 = matrix[1].map((c) => String(c ?? "").trim());

  // Tìm các cặp cột (code, name)
  type Pair = { classKey: string; codeCol: number; nameCol: number };
  const pairs: Pair[] = [];

  // Forward-fill class headers from row0
  let lastClass = "";
  const classForCol: string[] = [];
  for (let c = 0; c < Math.max(row0.length, row1.length); c++) {
    if (row0[c]) lastClass = row0[c];
    classForCol[c] = lastClass;
  }

  for (let c = 0; c < row1.length - 1; c++) {
    if (isCodeHeader(row1[c]) && isNameHeader(row1[c + 1])) {
      const classKey = classForCol[c] || classForCol[c + 1] || `Cot_${c + 1}`;
      pairs.push({ classKey, codeCol: c, nameCol: c + 1 });
      c++; // skip name col
    }
  }

  // Fallback: giả định cặp cột 0-1, 2-3, …
  if (pairs.length === 0) {
    const width = Math.max(...matrix.map((r) => r.length), 0);
    for (let c = 0; c + 1 < width; c += 2) {
      const classKey = classForCol[c] || row0[c] || `Cot_${c + 1}`;
      if (!classKey) continue;
      pairs.push({ classKey, codeCol: c, nameCol: c + 1 });
    }
  }

  if (pairs.length === 0) {
    return {
      rows: [],
      errors: [
        {
          rowNumber: 2,
          message:
            "Không nhận ra cặp cột MÃ HS | HỌ VÀ TÊN (wide-format).",
        },
      ],
      detected_classes: [],
      format: "unknown",
    };
  }

  const classSet = new Set<string>();
  const dataStart = pairs.some((p) => isCodeHeader(row1[p.codeCol])) ? 2 : 1;

  for (let r = dataStart; r < matrix.length; r++) {
    const line = matrix[r] || [];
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

  // Ưu tiên sheet nhiều lớp nếu có
  const multiName = dataSheets.find((n) =>
    /nhieu|multi|roster|danh.?sach/i.test(n)
  );
  if (multiName) {
    const parsed = parseRosterMatrix(sheetToMatrix(wb.Sheets[multiName]));
    if (parsed.rows.length > 0) return parsed;
  }

  const allRows: RosterImportRow[] = [];
  const allErrors: RosterImportError[] = [];
  const classSet = new Set<string>();
  let format: RosterParseResult["format"] = "unknown";

  for (const name of dataSheets) {
    const matrix = sheetToMatrix(wb.Sheets[name]);
    const header = (matrix[0] || []).map((c) => String(c ?? ""));
    const hasClassCol = header.some(isClassHeader);
    const hasCodeName =
      header.some(isCodeHeader) && header.some(isNameHeader);

    let parsed: RosterParseResult;
    if (hasClassCol && hasCodeName) {
      parsed = parseRosterLongMatrix(matrix, 0);
    } else if (hasCodeName || (header.length >= 2 && !header.some(isClassHeader))) {
      // Một lớp / sheet: Mã HS | Họ tên
      parsed = parseRosterCodeNameSheet(matrix, name);
    } else {
      parsed = parseRosterMatrix(matrix);
    }

    if (parsed.format !== "unknown") format = parsed.format;
    allRows.push(...parsed.rows);
    allErrors.push(
      ...parsed.errors.map((e) => ({
        ...e,
        message: `[${name}] ${e.message}`,
      }))
    );
    parsed.detected_classes.forEach((c) => classSet.add(c));
  }

  if (allRows.length === 0 && dataSheets[0]) {
    return parseRosterMatrix(sheetToMatrix(wb.Sheets[dataSheets[0]]));
  }

  return {
    rows: allRows,
    errors: allErrors,
    detected_classes: Array.from(classSet),
    format: format === "unknown" && allRows.length ? "long" : format,
  };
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
    const nk = norm(key);
    let best: { id: string; score: number } | null = null;
    for (const c of classes) {
      const nc = norm(c.name);
      if (!nk || !nc) continue;
      let score = 0;
      if (nk === nc) score = 100;
      else if (nk.includes(nc) || nc.includes(nk)) score = 80;
      else {
        // token overlap
        const kt = key.toLowerCase().split(/[^a-z0-9à-ỹ]+/i).filter(Boolean);
        const hit = kt.filter((t) => c.name.toLowerCase().includes(t)).length;
        score = hit * 20;
      }
      if (!best || score > best.score) best = { id: c.id, score };
    }
    map[key] = best && best.score >= 40 ? best.id : null;
  }
  return map;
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

    const existing = studentsByCode.get(row.student_code);
    if (!existing) {
      out.push({
        action: "create_and_enroll",
        class_key: row.class_key,
        class_id: classId,
        student_code: row.student_code,
        full_name: row.full_name,
        rowNumber: row.rowNumber,
      });
      continue;
    }

    const enrollKey = `${classId}:${existing.id}`;
    const nameChanged =
      existing.full_name.trim().toLowerCase() !==
      row.full_name.trim().toLowerCase();

    if (enrollments.has(enrollKey)) {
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
    });
  }

  return out;
}
