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

/** Meta lớp suy ra từ header / hàng lịch trên Sheet */
export type RosterClassMeta = {
  title_raw: string;
  schedule_day?: string | null;
  schedule_time?: string | null;
  grade?: 10 | 11 | 12 | null;
  level?: "dễ" | "vừa" | "khó" | null;
};

export type RosterParseResult = {
  rows: RosterImportRow[];
  errors: RosterImportError[];
  detected_classes: string[];
  format: "long" | "wide" | "unknown";
  class_meta?: Record<string, RosterClassMeta>;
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

function isScheduleMetaRow(cells: string[]): boolean {
  const joined = cells
    .map((c) => String(c ?? "").trim())
    .filter(Boolean)
    .join(" ");
  if (!joined) return false;
  if (isStudentCountRow(cells)) return false;
  const n = normHeader(joined);
  // Có thứ / T2–T7 / CN / khung giờ
  return (
    /\b(t[2-7]|cn|thu\s*[2-7]|chu\s*nhat)\b/.test(n) ||
    /\d{1,2}\s*[h:]\s*\d{0,2}\s*[–\-〜~]/.test(n) ||
    n.includes("lich hoc") ||
    n.startsWith("lich:")
  );
}

function isGradeLevelMetaRow(cells: string[]): boolean {
  const joined = cells
    .map((c) => String(c ?? "").trim())
    .filter(Boolean)
    .join(" ");
  if (!joined) return false;
  const n = normHeader(joined);
  return (
    /\bkhoi\s*(10|11|12)\b/.test(n) ||
    /\b(10|11|12)\s*[-–]\s*(de|vua|kho)\b/.test(n) ||
    /\btrinh\s*do\b/.test(n) ||
    /^(de|vua|kho)$/.test(n)
  );
}

/** Hàng tên ca (vd «ĐẠI D1 • T4…») — không nhầm với hàng «Lịch: …» */
function looksLikeClassTitleRow(cells: string[]): boolean {
  const filled = cells
    .map((c) => String(c ?? "").trim())
    .filter(Boolean);
  if (!filled.length) return false;
  if (isStudentCountRow(cells)) return false;
  return filled.some((c) => {
    const n = normHeader(c);
    // Hàng lịch / khối thuần — không phải tên ca
    if (
      n.startsWith("lich:") ||
      n.startsWith("lich hoc") ||
      /^lich\b/.test(n) ||
      isGradeLevelMetaRow([c])
    ) {
      return false;
    }
    // Tên ca kiểu Sheet thầy: phần trước dấu • 
    if (/\s*•\s*/.test(c)) {
      const head = c.split(/\s*•\s*/)[0]?.trim() || "";
      return head.length >= 2 && !/^lich\b/i.test(normHeader(head));
    }
    if (/^(dai|hinh|toan|van|anh|ly|hoa)\b/.test(n)) return true;
    // ĐẠI D1 / H1 / D2… không kèm lịch
    return /^(dai|hinh|[a-z]{1,8})\s*[a-z]?\d+\b/i.test(n);
  });
}

/** Rút tên ca ngắn từ "ĐẠI D1 • T4 19H30–21H" → "ĐẠI D1" */
export function shortClassLabel(raw: string): string {
  const s = String(raw ?? "").trim();
  if (!s) return s;
  const cut = s.split(/\s*[•·|]\s*/)[0]?.trim();
  return cut || s;
}

const DAY_TOKEN_MAP: Record<string, string> = {
  t2: "Thứ 2",
  t3: "Thứ 3",
  t4: "Thứ 4",
  t5: "Thứ 5",
  t6: "Thứ 6",
  t7: "Thứ 7",
  cn: "Chủ nhật",
  "thu 2": "Thứ 2",
  "thu 3": "Thứ 3",
  "thu 4": "Thứ 4",
  "thu 5": "Thứ 5",
  "thu 6": "Thứ 6",
  "thu 7": "Thứ 7",
  "chu nhat": "Chủ nhật",
};

/** Parse nhiều thứ + giờ từ chuỗi lịch */
export function parseScheduleBlob(raw: string): {
  schedule_day: string | null;
  schedule_time: string | null;
} {
  const s = String(raw ?? "").trim();
  if (!s) return { schedule_day: null, schedule_time: null };

  const norm = s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  const days: string[] = [];
  const reDay =
    /\b(t[2-7]|cn|thu\s*[2-7]|chu\s*nhat)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = reDay.exec(norm)) !== null) {
    const key = m[1].replace(/\s+/g, " ").toLowerCase();
    const label = DAY_TOKEN_MAP[key];
    if (label && !days.includes(label)) days.push(label);
  }

  let schedule_time: string | null = null;
  const timeHit = s.match(
    /(\d{1,2})\s*[Hh:h]?\s*(\d{0,2})\s*[–\-〜~]\s*(\d{1,2})\s*[Hh:h]?\s*(\d{0,2})/
  );
  if (timeHit) {
    const h1 = timeHit[1].padStart(2, "0");
    const m1 = (timeHit[2] || "00").padStart(2, "0");
    const h2 = timeHit[3].padStart(2, "0");
    const m2 = (timeHit[4] || "00").padStart(2, "0");
    schedule_time = `${h1}:${m1} - ${h2}:${m2}`;
  }

  return {
    schedule_day: days.length ? days.join(", ") : null,
    schedule_time,
  };
}

/**
 * Parse wide format kiểu Sheet thầy (nhiều lớp cạnh nhau, 1 file):
 * Hàng tên ca: "ĐẠI D1 • T4, T7 19H30–21H" (giữ cả lịch trong class_key)
 * Hàng lịch (tuỳ chọn): "Thứ 4, Thứ 7 · 19:30–21:00"
 * Hàng sĩ số (tuỳ chọn): "57 học sinh"
 * Hàng header: MÃ HS | HỌ VÀ TÊN
 * Hàng data…
 */
export function parseRosterWideMatrix(matrix: string[][]): RosterParseResult {
  const errors: RosterImportError[] = [];
  const rows: RosterImportRow[] = [];
  const classMeta: Record<string, RosterClassMeta> = {};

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

  const forwardFill = (row: string[], width: number) => {
    let last = "";
    const out: string[] = [];
    for (let c = 0; c < width; c++) {
      if (row[c]) last = row[c];
      out[c] = last;
    }
    return out;
  };

  let headerRowIdx = -1;
  let titleRowIdx = 0;
  type Pair = {
    classKey: string;
    titleRaw: string;
    codeCol: number;
    nameCol: number;
  };
  let pairs: Pair[] = [];

  for (let r = 0; r < Math.min(matrix.length, 10); r++) {
    const row = asRow(r);
    const found: { codeCol: number; nameCol: number }[] = [];
    for (let c = 0; c < row.length - 1; c++) {
      if (isCodeHeader(row[c]) && isNameHeader(row[c + 1])) {
        found.push({ codeCol: c, nameCol: c + 1 });
        c++;
      }
    }
    if (found.length === 0) continue;

    headerRowIdx = r;
    // Tìm hàng tên lớp: bỏ sĩ số / lịch / khối (nhưng giữ hàng có tên ca)
    titleRowIdx = r - 1;
    while (titleRowIdx >= 0) {
      const cand = asRow(titleRowIdx);
      if (isStudentCountRow(cand)) {
        titleRowIdx -= 1;
        continue;
      }
      if (
        (isScheduleMetaRow(cand) || isGradeLevelMetaRow(cand)) &&
        !looksLikeClassTitleRow(cand)
      ) {
        titleRowIdx -= 1;
        continue;
      }
      break;
    }
    if (titleRowIdx < 0) titleRowIdx = 0;
    const titleRow = asRow(titleRowIdx);
    const width = Math.max(titleRow.length, row.length, 2);
    const classForCol = forwardFill(titleRow, width);

    pairs = found.map((f) => {
      const titleRaw =
        classForCol[f.codeCol] ||
        classForCol[f.nameCol] ||
        `Cot_${f.codeCol + 1}`;
      // Giữ nguyên title (kèm lịch) làm class_key để suy ra schedule khi tạo lớp
      return {
        classKey: titleRaw,
        titleRaw,
        codeCol: f.codeCol,
        nameCol: f.nameCol,
      };
    });
    break;
  }

  if (headerRowIdx < 0 || pairs.length === 0) {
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

  // Meta hàng giữa title và header (lịch / khối / sĩ số)
  const width = Math.max(...matrix.map((r) => r.length), 0);
  for (let r = titleRowIdx + 1; r < headerRowIdx; r++) {
    const metaRow = asRow(r);
    if (isStudentCountRow(metaRow)) continue;
    const filled = forwardFill(metaRow, width);
    for (const p of pairs) {
      const cell = filled[p.codeCol] || filled[p.nameCol] || "";
      if (!cell) continue;
      const prev = classMeta[p.classKey] || { title_raw: p.titleRaw };
      if (isScheduleMetaRow([cell]) || isScheduleMetaRow(metaRow)) {
        const sch = parseScheduleBlob(cell);
        prev.schedule_day = sch.schedule_day || prev.schedule_day;
        prev.schedule_time = sch.schedule_time || prev.schedule_time;
      }
      if (isGradeLevelMetaRow([cell]) || isGradeLevelMetaRow(metaRow)) {
        const gn = normHeader(cell);
        const gm = gn.match(/\b(10|11|12)\b/);
        if (gm) prev.grade = Number(gm[1]) as 10 | 11 | 12;
        if (/\bkho\b/.test(gn)) prev.level = "khó";
        else if (/\bde\b/.test(gn)) prev.level = "dễ";
        else if (/\bvua\b/.test(gn)) prev.level = "vừa";
      }
      classMeta[p.classKey] = prev;
    }
  }

  // Meta từ chính title (• T4, T7 19H30–21H)
  for (const p of pairs) {
    const fromTitle = parseScheduleBlob(p.titleRaw);
    const prev = classMeta[p.classKey] || { title_raw: p.titleRaw };
    prev.title_raw = p.titleRaw;
    if (!prev.schedule_day && fromTitle.schedule_day) {
      prev.schedule_day = fromTitle.schedule_day;
    }
    if (!prev.schedule_time && fromTitle.schedule_time) {
      prev.schedule_time = fromTitle.schedule_time;
    }
    classMeta[p.classKey] = prev;
  }

  const classSet = new Set<string>();
  const dataStart = headerRowIdx + 1;

  for (let r = dataStart; r < matrix.length; r++) {
    const line = matrix[r] || [];
    const lineStr = line.map((c) => String(c ?? ""));
    if (isStudentCountRow(lineStr)) continue;
    if (isScheduleMetaRow(lineStr)) continue;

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
          message: `[${shortClassLabel(p.classKey)}] Mã HS không hợp lệ: «${codeRaw}».`,
        });
        continue;
      }
      if (!name || name.length < 2) {
        errors.push({
          rowNumber,
          message: `[${shortClassLabel(p.classKey)}] Thiếu họ tên cho ${code}.`,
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
    class_meta: classMeta,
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

/** Workbook mẫu wide nhiều lớp — có lịch nhiều thứ + hàng lịch riêng */
export function buildRosterTemplateWorkbook(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  // Hàng 0: tên ca (có thể kèm lịch ngắn)
  // Hàng 1: lịch học đầy đủ (nhiều thứ + giờ) — hệ thống đọc vào schedule_day/time
  // Hàng 2: khối / trình độ (tuỳ chọn)
  // Hàng 3: sĩ số (tuỳ chọn, bỏ qua)
  // Hàng 4: header MÃ HS | HỌ VÀ TÊN
  // Hàng 5+: danh sách
  const wide = [
    [
      "ĐẠI D1 • T4, T7 19H30–21H",
      "",
      "ĐẠI D2 • T3, T6 19H30–21H",
      "",
      "HÌNH H1 • T7, CN 7H30–9H",
      "",
      "HÌNH H2 • T5 18H–19H30",
      "",
    ],
    [
      "Lịch: Thứ 4, Thứ 7 · 19:30–21:00",
      "",
      "Lịch: Thứ 3, Thứ 6 · 19:30–21:00",
      "",
      "Lịch: Thứ 7, Chủ nhật · 07:30–09:00",
      "",
      "Lịch: Thứ 5 · 18:00–19:30",
      "",
    ],
    [
      "Khối 10 · Vừa",
      "",
      "Khối 10 · Khó",
      "",
      "Khối 11 · Vừa",
      "",
      "Khối 12 · Dễ",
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
      "K11-020",
      "Lê Văn C",
      "K12-030",
      "Phạm Thị D",
    ],
    [
      "K10-002",
      "Bùi Ngọc Anh",
      "K10-011",
      "Hoàng Minh",
      "K11-021",
      "Đỗ Lan",
      "K12-031",
      "Vũ Hà",
    ],
    ["K10-003", "Đàm Quỳnh Anh", "", "", "", "", "", ""],
  ];
  const ws = XLSX.utils.aoa_to_sheet(wide);
  // Merge 2 cột mỗi ca cho hàng meta
  const merges: XLSX.Range[] = [];
  for (let r = 0; r <= 3; r++) {
    for (let pair = 0; pair < 4; pair++) {
      const c = pair * 2;
      merges.push({ s: { r, c }, e: { r, c: c + 1 } });
    }
  }
  ws["!merges"] = merges;
  ws["!cols"] = Array.from({ length: 8 }, () => ({ wch: 18 }));
  XLSX.utils.book_append_sheet(wb, ws, "Danh_sach_ca");

  const guide = XLSX.utils.aoa_to_sheet([
    ["Hướng dẫn — Form nhiều lớp + lịch học (giống Sheet thầy)"],
    [
      "1. Mỗi ca = 2 cột: MÃ HS | HỌ VÀ TÊN. Hàng 1 = tên ca (vd «ĐẠI D1 • T4, T7 19H30–21H»).",
    ],
    [
      "2. Hàng 2 (khuyến nghị) = lịch đầy đủ: «Lịch: Thứ 4, Thứ 7 · 19:30–21:00» — nhiều thứ, một khung giờ.",
    ],
    [
      "3. Hàng 3 (tuỳ chọn) = khối / trình độ: «Khối 10 · Vừa» (dễ / vừa / khó).",
    ],
    ["4. Hàng sĩ số «57 học sinh» (tuỳ chọn) — hệ thống bỏ qua."],
    ["5. Hàng header = MÃ HS | HỌ VÀ TÊN lặp cho từng ca. Hàng sau = danh sách."],
    [
      "6. Thêm ca = thêm cặp cột bên phải. Import: Admin → Lớp → Import danh sách HS.",
    ],
    [
      "7. Hệ thống tự tạo lớp (tên ngắn ĐẠI D1…), điền schedule_day / schedule_time / khối từ hàng lịch + mã K10/K11/K12.",
    ],
    [
      "8. Viết tắt thứ: T2–T7, CN. Giờ: 19H30–21H hoặc 19:30–21:00. Nhiều thứ cách nhau bằng dấu phẩy.",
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

/** Suy ra name / khối / lịch từ header Sheet + mã HS (+ meta hàng lịch) */
export function inferClassFieldsFromHeader(
  classKey: string,
  studentCodes: string[] = [],
  sheetMeta?: RosterClassMeta | null
): {
  name: string;
  grade: 10 | 11 | 12;
  level: "dễ" | "vừa" | "khó";
  schedule_day: string | null;
  schedule_time: string | null;
} {
  const raw = String(classKey ?? "").trim();
  const name = shortClassLabel(raw) || raw || "Lớp mới";

  // Khối: ưu tiên meta sheet → mã HS → tên ca
  let grade: 10 | 11 | 12 =
    sheetMeta?.grade === 10 || sheetMeta?.grade === 11 || sheetMeta?.grade === 12
      ? sheetMeta.grade
      : 10;
  let gradeFromMeta = !!sheetMeta?.grade;

  if (!gradeFromMeta) {
    const gradeVotes: Record<number, number> = { 10: 0, 11: 0, 12: 0 };
    for (const code of studentCodes) {
      const m = String(code)
        .toUpperCase()
        .match(/\bK?(10|11|12)\b/);
      if (m) gradeVotes[Number(m[1])] += 1;
    }
    let bestVote = -1;
    for (const g of [10, 11, 12] as const) {
      if (gradeVotes[g] > bestVote) {
        bestVote = gradeVotes[g];
        grade = g;
      }
    }
    if (bestVote <= 0) {
      if (/\b12\b|K12|khoi\s*12/i.test(raw)) grade = 12;
      else if (/\b11\b|K11|khoi\s*11/i.test(raw)) grade = 11;
      else if (/\b10\b|K10|khoi\s*10/i.test(raw)) grade = 10;
    }
  }

  const level: "dễ" | "vừa" | "khó" =
    sheetMeta?.level === "dễ" ||
    sheetMeta?.level === "vừa" ||
    sheetMeta?.level === "khó"
      ? sheetMeta.level
      : "vừa";

  // Lịch: ưu tiên hàng lịch sheet → parse toàn bộ title (nhiều thứ)
  const fromTitle = parseScheduleBlob(raw);
  const schedule_day =
    sheetMeta?.schedule_day || fromTitle.schedule_day || null;
  const schedule_time =
    sheetMeta?.schedule_time || fromTitle.schedule_time || null;

  return {
    name,
    grade,
    level,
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
  /** Mã sẽ tạo trong cùng lượt import — lần sau chỉ xếp thêm lớp, không tạo TK mới */
  const pendingNewCodes = new Set<string>();

  for (const row of rows) {
    const code = normalizeStudentCode(row.student_code) || row.student_code;
    const classId = classMapping[row.class_key] || null;
    if (!classId) {
      out.push({
        action: "skip_unmapped_class",
        class_key: row.class_key,
        class_id: null,
        student_code: code,
        full_name: row.full_name,
        rowNumber: row.rowNumber,
      });
      continue;
    }

    const willCreate = isPendingClassId(classId);

    // Identity = mã HS (không khớp theo tên)
    const existing = studentsByCode.get(code);

    if (!existing) {
      if (pendingNewCodes.has(code)) {
        // Cùng mã, lớp khác trong cùng file → xếp thêm sau khi tạo 1 lần
        out.push({
          action: "enroll_existing",
          class_key: row.class_key,
          class_id: classId,
          student_code: code,
          full_name: row.full_name,
          existing_student_id: null,
          rowNumber: row.rowNumber,
          will_create_class: willCreate,
        });
        continue;
      }
      pendingNewCodes.add(code);
      out.push({
        action: "create_and_enroll",
        class_key: row.class_key,
        class_id: classId,
        student_code: code,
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
        student_code: code,
        full_name: row.full_name,
        existing_student_id: existing.id,
        existing_full_name: existing.full_name,
        rowNumber: row.rowNumber,
      });
      continue;
    }

    out.push({
      // Đổi tên chỉ là đồng bộ nhãn; nhận diện vẫn theo mã
      action: nameChanged ? "rename_and_enroll" : "enroll_existing",
      class_key: row.class_key,
      class_id: classId,
      student_code: code,
      full_name: row.full_name,
      existing_student_id: existing.id,
      existing_full_name: existing.full_name,
      rowNumber: row.rowNumber,
      will_create_class: willCreate,
    });
  }

  return out;
}
