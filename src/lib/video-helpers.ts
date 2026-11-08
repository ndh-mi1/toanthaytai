/**
 * Helper Kho Video bài giảng (ADR-34)
 * Form Sheet thầy: CHƯƠNG | TIÊU ĐỀ | ĐỀ BÀI | ĐÁP ÁN | RECORD×N | HANDOUT
 * + fallback flat: title | youtube_url | grade | topic
 */

import * as XLSX from "xlsx";

export interface VideoItem {
  id: string;
  title: string;
  video_url: string;
  youtube_id: string;
  description: string | null;
  grade: number | null;
  topic: string | null;
  chapter: string | null;
  de_bai_url: string | null;
  dap_an_url: string | null;
  handout_url: string | null;
  record_part: number | null;
  program: string | null;
  order_index: number;
  is_published: boolean;
  is_featured: boolean;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
  view_count?: number;
}

export interface VideoImportRow {
  title: string;
  youtube_url: string;
  youtube_id: string;
  grade: number | null;
  topic: string | null;
  chapter: string | null;
  de_bai_url: string | null;
  dap_an_url: string | null;
  handout_url: string | null;
  record_part: number | null;
  program: string | null;
  order_index: number;
  description: string | null;
  is_published: boolean;
  is_featured: boolean;
  rowNumber: number;
}

export interface VideoImportError {
  rowNumber: number;
  message: string;
}

export interface VideoImportParseResult {
  rows: VideoImportRow[];
  errors: VideoImportError[];
  format: "teacher_sheet" | "flat" | "unknown";
}

type CellVal = { text: string; url: string | null };

const FLAT_HEADER_ALIASES: Record<string, string> = {
  title: "title",
  "tiêu đề": "title",
  "tieu de": "title",
  "tiêu đề bài học": "title",
  "tieu de bai hoc": "title",
  lesson_name: "title",
  "tên bài": "title",
  "ten bai": "title",
  youtube_url: "youtube_url",
  video_url: "youtube_url",
  url: "youtube_url",
  link: "youtube_url",
  "link youtube": "youtube_url",
  youtube: "youtube_url",
  record: "youtube_url",
  grade: "grade",
  khối: "grade",
  khoi: "grade",
  topic: "topic",
  "chủ đề": "topic",
  "chu de": "topic",
  chương: "chapter",
  chuong: "chapter",
  "chương học": "chapter",
  "chuong hoc": "chapter",
  chapter: "chapter",
  "đề bài": "de_bai_url",
  "de bai": "de_bai_url",
  de_bai_url: "de_bai_url",
  "đáp án": "dap_an_url",
  "dap an": "dap_an_url",
  dap_an_url: "dap_an_url",
  handout: "handout_url",
  handout_url: "handout_url",
  program: "program",
  "nhóm": "program",
  "tab": "program",
  order_index: "order_index",
  stt: "order_index",
  description: "description",
  "mô tả": "description",
  is_published: "is_published",
  published: "is_published",
  is_featured: "is_featured",
  featured: "is_featured",
};

function stripDiacritics(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d");
}

function normKey(raw: string): string {
  return stripDiacritics(String(raw ?? ""))
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizeFlatHeader(raw: string): string {
  const key = normKey(raw);
  return FLAT_HEADER_ALIASES[key] || key;
}

export function extractYoutubeId(input: string): string | null {
  if (!input) return null;
  const url = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;

  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    const host = u.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      const id = u.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      const v = u.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

      const parts = u.pathname.split("/").filter(Boolean);
      const markers = ["embed", "shorts", "live", "v"];
      for (let i = 0; i < parts.length - 1; i++) {
        if (markers.includes(parts[i]) && /^[a-zA-Z0-9_-]{11}$/.test(parts[i + 1])) {
          return parts[i + 1];
        }
      }
    }
  } catch {
    /* fallthrough */
  }

  const m = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return m?.[1] || null;
}

export function toEmbedUrl(youtubeId: string): string {
  return `https://www.youtube.com/embed/${youtubeId}`;
}

export function toWatchUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${youtubeId}`;
}

export function toThumbnailUrl(
  youtubeId: string,
  quality: "hq" | "mq" | "sd" = "hq"
): string {
  const map = { hq: "hqdefault", mq: "mqdefault", sd: "sddefault" };
  return `https://i.ytimg.com/vi/${youtubeId}/${map[quality]}.jpg`;
}

function parseBool(raw: unknown, defaultValue = true): boolean {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return defaultValue;
  }
  const s = String(raw).trim().toLowerCase();
  if (["true", "1", "yes", "y", "có", "co", "đúng", "dung", "x"].includes(s)) {
    return true;
  }
  if (["false", "0", "no", "n", "không", "khong", "sai"].includes(s)) {
    return false;
  }
  return defaultValue;
}

function parseGrade(raw: unknown): number | null {
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const n = parseInt(String(raw).replace(/[^\d]/g, ""), 10);
  if (n === 10 || n === 11 || n === 12) return n;
  return null;
}

/** Suy khối từ tên tab / tiêu đề Sheet (LỚP 12T1-2 → 12) */
export function inferGradeFromProgram(program: string | null | undefined): number | null {
  if (!program) return null;
  // 12T1 không có word-boundary sau 12 — lấy số khối đầu tiên
  const m = String(program).match(/(10|11|12)/);
  return m ? (Number(m[1]) as 10 | 11 | 12) : null;
}

function looksLikeUrl(s: string): boolean {
  return /^https?:\/\//i.test(s.trim()) || /^www\./i.test(s.trim());
}

function cellHref(text: string, url: string | null): string | null {
  if (url && looksLikeUrl(url)) return url.trim();
  if (text && looksLikeUrl(text)) return text.trim();
  return null;
}

function recordPartFromLabel(text: string, fallbackIndex: number): number {
  const m = text.match(/\bP\s*([1-9]\d*)\b/i);
  if (m) return parseInt(m[1], 10);
  return fallbackIndex;
}

function sheetToCellMatrix(sheet: XLSX.WorkSheet): CellVal[][] {
  const ref = sheet["!ref"];
  if (!ref) return [];
  const range = XLSX.utils.decode_range(ref);
  const out: CellVal[][] = [];
  for (let r = range.s.r; r <= range.e.r; r++) {
    const row: CellVal[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[addr] as XLSX.CellObject | undefined;
      if (!cell) {
        row.push({ text: "", url: null });
        continue;
      }
      const text = String(cell.w ?? cell.v ?? "").trim();
      const link = (cell as { l?: { Target?: string } }).l?.Target || null;
      row.push({ text, url: link ? String(link).trim() : null });
    }
    out.push(row);
  }
  return out;
}

function tsvToCellMatrix(text: string): CellVal[][] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  return lines.map((line) => {
    const delim = line.includes("\t") ? "\t" : ",";
    const cols =
      delim === "\t"
        ? line.split("\t")
        : line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    return cols.map((c) => {
      const t = String(c ?? "").trim();
      return { text: t, url: looksLikeUrl(t) ? t : null };
    });
  });
}

type ColMap = {
  chapter: number;
  title: number;
  deBai: number;
  dapAn: number;
  handout: number;
  recordCols: number[];
};

function detectTeacherColumns(header: CellVal[]): ColMap | null {
  const texts = header.map((h) => normKey(h.text));
  let chapter = -1;
  let title = -1;
  let deBai = -1;
  let dapAn = -1;
  let handout = -1;
  const recordCols: number[] = [];

  texts.forEach((t, i) => {
    if (!t) return;
    if (t.includes("chuong")) chapter = i;
    else if (t.includes("tieu de") || t === "title") title = i;
    else if (t.includes("de bai")) deBai = i;
    else if (t.includes("dap an")) dapAn = i;
    else if (t.includes("handout") || t.includes("hand out")) handout = i;
    else if (t === "record" || t.startsWith("record")) recordCols.push(i);
  });

  // Sheet thầy: có chương + tiêu đề; RECORD có thể chỉ 1 cột header rồi trải ngang
  if (chapter < 0 || title < 0) return null;

  if (recordCols.length === 0) {
    // Cột giữa đáp án và handout (hoặc sau đề bài) coi là RECORD
    const start =
      dapAn >= 0 ? dapAn + 1 : deBai >= 0 ? deBai + 1 : title + 1;
    const end = handout >= 0 ? handout : texts.length;
    for (let c = start; c < end; c++) {
      if (c === chapter || c === title || c === deBai || c === dapAn || c === handout) {
        continue;
      }
      recordCols.push(c);
    }
  } else {
    // Mở rộng cột trống bên phải header RECORD (merge P2/P3)
    const lastNamed = Math.max(...recordCols);
    const stop = handout >= 0 ? handout : texts.length;
    for (let c = lastNamed + 1; c < stop; c++) {
      if (!texts[c] || texts[c].startsWith("record")) {
        if (!recordCols.includes(c)) recordCols.push(c);
      } else {
        break;
      }
    }
  }

  if (recordCols.length === 0) return null;

  return { chapter, title, deBai, dapAn, handout, recordCols };
}

function findTeacherHeaderRow(matrix: CellVal[][]): number {
  for (let r = 0; r < Math.min(matrix.length, 12); r++) {
    if (detectTeacherColumns(matrix[r])) return r;
  }
  return -1;
}

function parseTeacherSheetMatrix(
  matrix: CellVal[][],
  program: string | null
): VideoImportParseResult {
  const errors: VideoImportError[] = [];
  const rows: VideoImportRow[] = [];
  const headerIdx = findTeacherHeaderRow(matrix);
  if (headerIdx < 0) {
    return { rows: [], errors: [], format: "unknown" };
  }

  const cols = detectTeacherColumns(matrix[headerIdx])!;
  const gradeFromProgram = inferGradeFromProgram(program);
  let lastChapter = "";
  let lastTitle = "";
  let lastDeBai: string | null = null;
  let lastDapAn: string | null = null;
  let lastHandout: string | null = null;
  let order = 0;

  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const line = matrix[r] || [];
    const rowNumber = r + 1;

    const chapterCell = line[cols.chapter]?.text?.trim() || "";
    const titleCell = line[cols.title]?.text?.trim() || "";
    if (chapterCell) lastChapter = chapterCell;
    if (titleCell) lastTitle = titleCell;

    const deBaiCell: string | null =
      cols.deBai >= 0
        ? cellHref(line[cols.deBai]?.text || "", line[cols.deBai]?.url || null)
        : null;
    const dapAnCell: string | null =
      cols.dapAn >= 0
        ? cellHref(line[cols.dapAn]?.text || "", line[cols.dapAn]?.url || null)
        : null;
    const handoutCell: string | null =
      cols.handout >= 0
        ? cellHref(line[cols.handout]?.text || "", line[cols.handout]?.url || null)
        : null;

    // Bài mới (có tiêu đề): không kế thừa link Đề/Đáp án/Handout từ bài trước.
    // Chỉ kế thừa khi là dòng RECORD tiếp theo của cùng bài (P2/P3…).
    if (titleCell) {
      lastDeBai = deBaiCell;
      lastDapAn = dapAnCell;
      lastHandout = handoutCell;
    } else {
      if (deBaiCell) lastDeBai = deBaiCell;
      if (dapAnCell) lastDapAn = dapAnCell;
      if (handoutCell) lastHandout = handoutCell;
    }

    const deBai: string | null = lastDeBai;
    const dapAn: string | null = lastDapAn;
    const handout: string | null = lastHandout;

    if (!lastTitle && !lastChapter) continue;

    let partEmit = 0;
    for (let ri = 0; ri < cols.recordCols.length; ri++) {
      const c = cols.recordCols[ri];
      const cell = line[c];
      if (!cell) continue;
      const href = cellHref(cell.text, cell.url);
      if (!href) continue;

      const youtube_id = extractYoutubeId(href);
      if (!youtube_id) {
        // Link Drive/khác trong cột RECORD — bỏ qua, không lỗi cứng
        if (!/record/i.test(cell.text)) {
          errors.push({
            rowNumber,
            message: `RECORD không phải YouTube: ${href.slice(0, 60)}`,
          });
        }
        continue;
      }

      partEmit += 1;
      order += 1;
      const part = recordPartFromLabel(cell.text, partEmit);
      const chapter = lastChapter || null;
      const title = lastTitle || `Bài ${order}`;

      rows.push({
        title,
        youtube_url: toWatchUrl(youtube_id),
        youtube_id,
        grade: gradeFromProgram,
        topic: chapter,
        chapter,
        de_bai_url: deBai,
        dap_an_url: dapAn,
        handout_url: handout,
        record_part: part,
        program: program || null,
        order_index: order,
        description: part > 1 ? `RECORD P${part}` : null,
        is_published: true,
        is_featured: false,
        rowNumber,
      });
    }

    // Hàng có tiêu đề nhưng không có RECORD hợp lệ
    if (
      partEmit === 0 &&
      titleCell &&
      cols.recordCols.some((c) => {
        const cell = line[c];
        return cell && (cell.text || cell.url);
      })
    ) {
      errors.push({
        rowNumber,
        message: `«${lastTitle}»: có nhãn RECORD nhưng thiếu link YouTube (xuất Sheet kèm hyperlink hoặc dán URL).`,
      });
    }
  }

  return {
    rows,
    errors,
    format: rows.length > 0 ? "teacher_sheet" : "unknown",
  };
}

function parseFlatObjects(
  objects: Record<string, unknown>[],
  startRowNumber = 2,
  program: string | null = null
): VideoImportParseResult {
  const rows: VideoImportRow[] = [];
  const errors: VideoImportError[] = [];
  const gradeDefault = inferGradeFromProgram(program);

  objects.forEach((obj, idx) => {
    const rowNumber = startRowNumber + idx;
    const mapped: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      mapped[normalizeFlatHeader(String(k))] = v;
    }

    const title = String(mapped.title ?? "").trim();
    const youtube_url = String(
      mapped.youtube_url ?? mapped.video_url ?? mapped.record ?? ""
    ).trim();
    const chapterRaw = mapped.chapter != null ? String(mapped.chapter).trim() : "";
    const topicRaw = mapped.topic != null ? String(mapped.topic).trim() : "";

    if (!title && !youtube_url) return;

    if (!title) {
      errors.push({ rowNumber, message: "Thiếu tiêu đề bài học." });
      return;
    }
    if (!youtube_url) {
      errors.push({ rowNumber, message: "Thiếu link YouTube (RECORD)." });
      return;
    }

    const youtube_id = extractYoutubeId(youtube_url);
    if (!youtube_id) {
      errors.push({
        rowNumber,
        message: `Link YouTube không hợp lệ: ${youtube_url}`,
      });
      return;
    }

    let grade: number | null = gradeDefault;
    if (mapped.grade !== undefined && mapped.grade !== null && String(mapped.grade).trim()) {
      grade = parseGrade(mapped.grade);
      if (grade === null) {
        errors.push({
          rowNumber,
          message: `Khối không hợp lệ: ${mapped.grade}`,
        });
        return;
      }
    }

    let order_index = idx + 1;
    if (mapped.order_index != null && String(mapped.order_index).trim()) {
      const n = parseInt(String(mapped.order_index), 10);
      if (!Number.isNaN(n)) order_index = n;
    }

    const chapter = chapterRaw || topicRaw || null;
    const programVal =
      mapped.program != null && String(mapped.program).trim()
        ? String(mapped.program).trim()
        : program;

    const deBai =
      mapped.de_bai_url != null && String(mapped.de_bai_url).trim()
        ? String(mapped.de_bai_url).trim()
        : null;
    const dapAn =
      mapped.dap_an_url != null && String(mapped.dap_an_url).trim()
        ? String(mapped.dap_an_url).trim()
        : null;
    const handout =
      mapped.handout_url != null && String(mapped.handout_url).trim()
        ? String(mapped.handout_url).trim()
        : null;

    rows.push({
      title,
      youtube_url: toWatchUrl(youtube_id),
      youtube_id,
      grade,
      topic: topicRaw || chapter,
      chapter,
      de_bai_url: deBai,
      dap_an_url: dapAn,
      handout_url: handout,
      record_part: null,
      program: programVal,
      order_index,
      description:
        mapped.description != null && String(mapped.description).trim()
          ? String(mapped.description).trim()
          : null,
      is_published: parseBool(mapped.is_published, true),
      is_featured: parseBool(mapped.is_featured, false),
      rowNumber,
    });
  });

  return { rows, errors, format: rows.length ? "flat" : "unknown" };
}

/** Parse ma trận ô (TSV hoặc Excel đã đọc) */
export function parseVideoCellMatrix(
  matrix: CellVal[][],
  program: string | null = null
): VideoImportParseResult {
  if (!matrix.length) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, message: "Không có dữ liệu." }],
      format: "unknown",
    };
  }

  const teacher = parseTeacherSheetMatrix(matrix, program);
  if (teacher.format === "teacher_sheet" && teacher.rows.length > 0) {
    return teacher;
  }

  // Flat: hàng đầu = header
  const header = matrix[0].map((c) => c.text);
  const objects: Record<string, unknown>[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const obj: Record<string, unknown> = {};
    header.forEach((h, i) => {
      const cell = matrix[r][i];
      const href = cellHref(cell?.text || "", cell?.url || null);
      obj[h] = href || cell?.text || "";
    });
    objects.push(obj);
  }
  const flat = parseFlatObjects(objects, 2, program);
  if (flat.rows.length === 0 && teacher.errors.length) {
    return { ...teacher, format: "teacher_sheet" };
  }
  return flat;
}

export function parseVideoImportTsv(
  text: string,
  program: string | null = null
): VideoImportParseResult {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, message: "Nội dung dán trống." }],
      format: "unknown",
    };
  }
  return parseVideoCellMatrix(tsvToCellMatrix(trimmed), program);
}

export function parseVideoImportExcel(
  buffer: ArrayBuffer | Buffer
): VideoImportParseResult {
  const wb = XLSX.read(buffer, { type: "buffer", cellHTML: false });
  if (!wb.SheetNames.length) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, message: "File Excel không có sheet." }],
      format: "unknown",
    };
  }

  const skip = (n: string) => /huong|guide|readme|mau flat/i.test(n);
  const sheets = wb.SheetNames.filter((n) => !skip(n));
  const allRows: VideoImportRow[] = [];
  const allErrors: VideoImportError[] = [];
  let format: VideoImportParseResult["format"] = "unknown";

  for (const name of sheets.length ? sheets : wb.SheetNames) {
    const matrix = sheetToCellMatrix(wb.Sheets[name]);
    if (!matrix.length) continue;
    const program = /form|nhap|flat/i.test(name) ? null : name.replace(/_/g, " ").trim();
    const parsed = parseVideoCellMatrix(matrix, program);
    if (parsed.format !== "unknown") format = parsed.format;
    const prefix = sheets.length > 1 ? `[${name}] ` : "";
    allRows.push(...parsed.rows);
    allErrors.push(
      ...parsed.errors.map((e) => ({
        ...e,
        message: prefix + e.message,
      }))
    );
  }

  // Dedup youtube_id giữ bản đầu
  const seen = new Set<string>();
  const deduped: VideoImportRow[] = [];
  for (const row of allRows) {
    if (seen.has(row.youtube_id)) continue;
    seen.add(row.youtube_id);
    deduped.push(row);
  }

  return { rows: deduped, errors: allErrors, format };
}

/** @deprecated alias — flat objects */
export function parseVideoImportObjects(
  objects: Record<string, unknown>[],
  startRowNumber = 2
): VideoImportParseResult {
  return parseFlatObjects(objects, startRowNumber, null);
}

/**
 * Workbook mẫu giống Sheet thầy + sheet flat phụ.
 */
export function buildVideoTemplateWorkbook(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const teacher = [
    [
      "BỘ RECORD - TÀI LIỆU - HANDOUT CHƯƠNG TRÌNH ĐẠI - LỚP 12T1-2",
      "",
      "",
      "",
      "",
      "",
      "",
    ],
    [
      "CHƯƠNG HỌC",
      "TIÊU ĐỀ BÀI HỌC",
      "ĐỀ BÀI",
      "ĐÁP ÁN",
      "RECORD",
      "",
      "HANDOUT",
    ],
    [
      "HÀM SỐ VÀ ĐỒ THỊ",
      "1. ĐƠN ĐIỆU CỰC TRỊ HÀM SỐ",
      "https://drive.google.com/file/d/de-bai-mau/view",
      "https://drive.google.com/file/d/dap-an-mau/view",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "",
      "https://drive.google.com/file/d/handout-mau/view",
    ],
    [
      "",
      "2. CỰC TRỊ HÀM SỐ",
      "https://drive.google.com/file/d/de-bai-2/view",
      "https://drive.google.com/file/d/dap-an-2/view",
      "https://youtu.be/dQw4w9WgXcQ",
      "",
      "https://drive.google.com/file/d/handout-2/view",
    ],
    [
      "",
      "3. CỰC TRỊ CHỨA THAM SỐ",
      "https://drive.google.com/file/d/de-bai-3/view",
      "https://drive.google.com/file/d/dap-an-3/view",
      "https://www.youtube.com/watch?v=oHg5SJYRHA0",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://drive.google.com/file/d/handout-3/view",
    ],
    [
      "NGUYÊN HÀM TÍCH PHÂN",
      "1. NGUYÊN HÀM CƠ BẢN",
      "https://drive.google.com/file/d/de-nh/view",
      "https://drive.google.com/file/d/da-nh/view",
      "https://youtu.be/oHg5SJYRHA0",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://drive.google.com/file/d/ho-nh/view",
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet(teacher);
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
    { s: { r: 1, c: 4 }, e: { r: 1, c: 5 } },
  ];
  ws["!cols"] = [
    { wch: 28 },
    { wch: 36 },
    { wch: 28 },
    { wch: 28 },
    { wch: 36 },
    { wch: 36 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "LOP_12T1-2");

  const guide = XLSX.utils.aoa_to_sheet([
    ["HƯỚNG DẪN — Form Video giống Sheet Record thầy"],
    [""],
    ["1. Mỗi tab Sheet = một nhóm ca (vd LỚP 12T1-2, LỚP 12T3-4, ÔN TẬP HỌC KÌ I)."],
    ["2. Hàng tiêu đề bảng: CHƯƠNG HỌC | TIÊU ĐỀ BÀI HỌC | ĐỀ BÀI | ĐÁP ÁN | RECORD… | HANDOUT."],
    ["3. Cột CHƯƠNG có thể gộp ô (merge) — hệ thống tự điền xuống các dòng dưới."],
    ["4. Một bài có thể nhiều RECORD (P1/P2/P3) ở các cột cạnh nhau hoặc nhiều dòng cùng tiêu đề."],
    ["5. Ô RECORD / ĐỀ BÀI / ĐÁP ÁN / HANDOUT: dán URL thật (YouTube cho RECORD; Drive/PDF cho tài liệu)."],
    ["6. Khi xuất Google Sheet → Excel, giữ hyperlink; hoặc thay chữ «RECORD» bằng link watch/youtu.be."],
    ["7. Admin → Video → Upload Excel / dán TSV → Đồng bộ theo youtube_id để cập nhật lại."],
    ["8. Khối (10/11/12) suy từ tên tab có số khối; Portal lọc theo chương + nhóm ca."],
    ["9. Hệ thống chỉ nhúng iframe YouTube cho RECORD — không host file video."],
  ]);
  guide["!cols"] = [{ wch: 100 }];
  XLSX.utils.book_append_sheet(wb, guide, "Huong_dan");

  return wb;
}

/** Nhóm video theo chương → bài (cùng title+program+chapter) */
export function groupVideosByChapter<
  T extends {
    chapter?: string | null;
    topic?: string | null;
    title: string;
    program?: string | null;
    order_index?: number;
    record_part?: number | null;
  }
>(videos: T[]): { chapter: string; lessons: { key: string; title: string; items: T[] }[] }[] {
  const chapterMap = new Map<string, Map<string, T[]>>();

  for (const v of videos) {
    const chapter = (v.chapter || v.topic || "Chưa phân chương").trim() || "Chưa phân chương";
    const lessonKey = `${v.program || ""}::${v.title}`;
    if (!chapterMap.has(chapter)) chapterMap.set(chapter, new Map());
    const lessons = chapterMap.get(chapter)!;
    if (!lessons.has(lessonKey)) lessons.set(lessonKey, []);
    lessons.get(lessonKey)!.push(v);
  }

  return Array.from(chapterMap.entries()).map(([chapter, lessons]) => ({
    chapter,
    lessons: Array.from(lessons.entries()).map(([key, items]) => {
      items.sort(
        (a, b) =>
          (a.record_part || 0) - (b.record_part || 0) ||
          (a.order_index || 0) - (b.order_index || 0)
      );
      return { key, title: items[0].title, items };
    }),
  }));
}
