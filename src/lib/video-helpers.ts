/**
 * Helper Kho Video bài giảng dùng chung (Tuần 7 — ADR-34)
 * YouTube-only: trích ID, embed URL, thumbnail, parse import Sheet/Excel.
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
}

const HEADER_ALIASES: Record<string, string> = {
  title: "title",
  "tiêu đề": "title",
  "tieu de": "title",
  lesson_name: "title",
  "tên bài": "title",
  "ten bai": "title",
  youtube_url: "youtube_url",
  video_url: "youtube_url",
  url: "youtube_url",
  link: "youtube_url",
  "link youtube": "youtube_url",
  youtube: "youtube_url",
  grade: "grade",
  khối: "grade",
  khoi: "grade",
  topic: "topic",
  "chủ đề": "topic",
  "chu de": "topic",
  chuyên_đề: "topic",
  order_index: "order_index",
  stt: "order_index",
  thứ_tự: "order_index",
  "thu tu": "order_index",
  description: "description",
  "mô tả": "description",
  "mo ta": "description",
  ghi_chú: "description",
  is_published: "is_published",
  published: "is_published",
  "đăng": "is_published",
  is_featured: "is_featured",
  featured: "is_featured",
  "nổi bật": "is_featured",
  "noi bat": "is_featured",
};

function normalizeHeader(raw: string): string {
  const key = raw.trim().toLowerCase().replace(/\s+/g, " ");
  return HEADER_ALIASES[key] || key;
}

/**
 * Trích YouTube video ID từ các dạng URL phổ biến.
 */
export function extractYoutubeId(input: string): string | null {
  if (!input) return null;
  const url = input.trim();

  // ID thuần 11 ký tự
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
      // /embed/ID | /shorts/ID | /live/ID | /v/ID
      const markers = ["embed", "shorts", "live", "v"];
      for (let i = 0; i < parts.length - 1; i++) {
        if (markers.includes(parts[i]) && /^[a-zA-Z0-9_-]{11}$/.test(parts[i + 1])) {
          return parts[i + 1];
        }
      }
    }
  } catch {
    // fallthrough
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

export function toThumbnailUrl(youtubeId: string, quality: "hq" | "mq" | "sd" = "hq"): string {
  const map = { hq: "hqdefault", mq: "mqdefault", sd: "sddefault" };
  return `https://i.ytimg.com/vi/${youtubeId}/${map[quality]}.jpg`;
}

function parseBool(raw: unknown, defaultValue = true): boolean {
  if (raw === undefined || raw === null || String(raw).trim() === "") return defaultValue;
  const s = String(raw).trim().toLowerCase();
  if (["true", "1", "yes", "y", "có", "co", "đúng", "dung", "x"].includes(s)) return true;
  if (["false", "0", "no", "n", "không", "khong", "sai"].includes(s)) return false;
  return defaultValue;
}

function parseGrade(raw: unknown): number | null {
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const n = parseInt(String(raw).replace(/[^\d]/g, ""), 10);
  if (n === 10 || n === 11 || n === 12) return n;
  return null;
}

function cell(row: Record<string, unknown>, key: string): unknown {
  return row[key];
}

/**
 * Parse mảng object (từ Excel sheet hoặc TSV đã map header).
 */
export function parseVideoImportObjects(
  objects: Record<string, unknown>[],
  startRowNumber = 2
): VideoImportParseResult {
  const rows: VideoImportRow[] = [];
  const errors: VideoImportError[] = [];

  objects.forEach((obj, idx) => {
    const rowNumber = startRowNumber + idx;
    const mapped: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      mapped[normalizeHeader(String(k))] = v;
    }

    const title = String(cell(mapped, "title") ?? "").trim();
    const youtube_url = String(
      cell(mapped, "youtube_url") ?? cell(mapped, "video_url") ?? ""
    ).trim();

    // Bỏ dòng trống hoàn toàn
    if (!title && !youtube_url) return;

    if (!title) {
      errors.push({ rowNumber, message: "Thiếu tiêu đề (title)." });
      return;
    }
    if (!youtube_url) {
      errors.push({ rowNumber, message: "Thiếu link YouTube (youtube_url)." });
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

    const gradeRaw = cell(mapped, "grade");
    let grade: number | null = null;
    if (gradeRaw !== undefined && gradeRaw !== null && String(gradeRaw).trim() !== "") {
      grade = parseGrade(gradeRaw);
      if (grade === null) {
        errors.push({
          rowNumber,
          message: `Khối không hợp lệ (chỉ 10/11/12 hoặc để trống): ${gradeRaw}`,
        });
        return;
      }
    }

    const orderRaw = cell(mapped, "order_index");
    let order_index = idx + 1;
    if (orderRaw !== undefined && orderRaw !== null && String(orderRaw).trim() !== "") {
      const n = parseInt(String(orderRaw), 10);
      if (!Number.isNaN(n)) order_index = n;
    }

    const topicRaw = cell(mapped, "topic");
    const descRaw = cell(mapped, "description");

    rows.push({
      title,
      youtube_url: toWatchUrl(youtube_id),
      youtube_id,
      grade,
      topic: topicRaw != null && String(topicRaw).trim() ? String(topicRaw).trim() : null,
      order_index,
      description:
        descRaw != null && String(descRaw).trim() ? String(descRaw).trim() : null,
      is_published: parseBool(cell(mapped, "is_published"), true),
      is_featured: parseBool(cell(mapped, "is_featured"), false),
      rowNumber,
    });
  });

  return { rows, errors };
}

/**
 * Parse TSV/CSV dán từ Google Sheet (dòng 1 = header).
 */
export function parseVideoImportTsv(text: string): VideoImportParseResult {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    return { rows: [], errors: [{ rowNumber: 1, message: "Nội dung dán trống." }] };
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, message: "Cần ít nhất 1 dòng header và 1 dòng dữ liệu." }],
    };
  }

  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  const splitLine = (line: string) => {
    if (delimiter === "\t") return line.split("\t").map((c) => c.trim());
    // CSV đơn giản
    return line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  };

  const headers = splitLine(lines[0]).map(normalizeHeader);
  const objects: Record<string, unknown>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitLine(lines[i]);
    const obj: Record<string, unknown> = {};
    headers.forEach((h, hi) => {
      obj[h] = cols[hi] ?? "";
    });
    objects.push(obj);
  }

  return parseVideoImportObjects(objects, 2);
}

/**
 * Parse buffer Excel (.xlsx) sheet đầu tiên.
 */
export function parseVideoImportExcel(buffer: ArrayBuffer | Buffer): VideoImportParseResult {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    return { rows: [], errors: [{ rowNumber: 1, message: "File Excel không có sheet." }] };
  }
  const sheet = wb.Sheets[sheetName];
  const objects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });
  return parseVideoImportObjects(objects, 2);
}

/**
 * Tạo workbook Excel mẫu cho Thầy copy từ Google Sheet.
 */
export function buildVideoTemplateWorkbook(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const formHeaders = [
    "title",
    "youtube_url",
    "grade",
    "topic",
    "order_index",
    "description",
    "is_published",
    "is_featured",
  ];

  const sampleRows = [
    formHeaders,
    [
      "Bài 1 - Tính đơn điệu của hàm số",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "12",
      "Đạo hàm",
      "1",
      "Ôn kiến thức nền",
      "TRUE",
      "TRUE",
    ],
    [
      "Bài 2 - Cực trị hàm số",
      "https://youtu.be/dQw4w9WgXcQ",
      "12",
      "Đạo hàm",
      "2",
      "",
      "TRUE",
      "FALSE",
    ],
    [
      "Hướng dẫn Casio giải hệ",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "",
      "Casio",
      "3",
      "Dùng chung mọi khối",
      "TRUE",
      "FALSE",
    ],
    ["", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", ""],
  ];

  const wsForm = XLSX.utils.aoa_to_sheet(sampleRows);
  wsForm["!cols"] = [
    { wch: 40 },
    { wch: 48 },
    { wch: 8 },
    { wch: 14 },
    { wch: 12 },
    { wch: 28 },
    { wch: 14 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsForm, "Form nhập video");

  const guide = [
    ["HƯỚNG DẪN IMPORT VIDEO BÀI GIẢNG — LỚP TOÁN THẦY TÀI"],
    [""],
    ["1. Copy sheet Form nhập video sang Google Sheet (hoặc điền trực tiếp file này)."],
    ["2. Cột bắt buộc: title, youtube_url."],
    ["3. Đặt video YouTube ở chế độ Unlisted (hoặc Public), dán link watch / youtu.be."],
    ["4. grade: 10 / 11 / 12 — để trống = dùng chung mọi khối."],
    ["5. topic: chủ đề lọc trên cổng học sinh (vd. Đạo hàm, HSA, Casio)."],
    ["6. order_index: thứ tự hiển thị (số nhỏ hiện trước)."],
    ["7. is_published: TRUE = học sinh thấy; FALSE = ẩn."],
    ["8. is_featured: TRUE = hiện ở hàng Nổi bật trên Portal."],
    ["9. Trên Admin → tab Video: Tải mẫu / Dán từ Sheet / Upload Excel → Xem trước → Import."],
    ["10. Chế độ Đồng bộ theo youtube_id: cập nhật nếu trùng ID, tránh nhân đôi khi import lại."],
    [""],
    ["Hệ thống chỉ nhúng iframe YouTube — không lưu file video lên máy chủ."],
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guide);
  wsGuide["!cols"] = [{ wch: 100 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, "Hướng dẫn");

  return wb;
}
