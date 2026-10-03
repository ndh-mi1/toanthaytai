import mammoth from "mammoth";
import { jsonrepair } from "jsonrepair";
import { HomeworkQuestion, QuestionType, TrueFalseSubQuestion } from "./assignment-helpers";
import {
  cleanLatexField,
  deepCleanLatexFields,
  protectLatexEscapesInJson,
} from "./latex-hygiene";

/** Khởi tạo PDFParse đúng API v2: bắt buộc `{ data: Uint8Array|Buffer }`. */
function createPdfParser(buffer: Buffer): { parser: any; destroy: () => Promise<void> } {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfModule = require("pdf-parse");
  if (!pdfModule?.PDFParse) {
    throw new Error("pdf-parse PDFParse không khả dụng");
  }
  const data = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const parser = new pdfModule.PDFParse({ data: new Uint8Array(data) });
  return {
    parser,
    destroy: async () => {
      try {
        await parser.destroy?.();
      } catch {
        /* ignore */
      }
    },
  };
}

/**
 * Trích xuất text từ tệp PDF an toàn (hỗ trợ cả pdf-parse v1 dạng hàm và v2 dạng class PDFParse)
 */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfModule = require("pdf-parse");
    if (typeof pdfModule === "function") {
      const res = await pdfModule(buffer);
      return res?.text || "";
    }
    if (pdfModule?.PDFParse) {
      const { parser, destroy } = createPdfParser(buffer);
      try {
        const res = await parser.getText();
        return typeof res === "string" ? res : res?.text || "";
      } finally {
        await destroy();
      }
    }
    if (typeof pdfModule?.default === "function") {
      const res = await pdfModule.default(buffer);
      return res?.text || "";
    }
  } catch (err: any) {
    console.warn("Lỗi trích xuất text từ PDF bằng pdf-parse:", err?.message);
  }
  return "";
}

export interface DocumentParseResult {
  success: boolean;
  message?: string;
  error?: string;
  suggested_title?: string;
  questions: HomeworkQuestion[];
  total_questions: number;
  detected_types: {
    trac_nghiem: number;
    dung_sai: number;
    tra_loi_ngan: number;
  };
  source_filename?: string;
  warnings?: string[];
  used_ai?: boolean;
  pdf_page_screenshots?: { page: number; data_url: string }[];
}

/**
 * Trích xuất tiêu đề gợi ý từ phần đầu tài liệu trước khi xuất hiện câu hỏi đầu tiên
 */
function extractSuggestedTitle(text: string): string | undefined {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  for (const line of lines.slice(0, 10)) {
    // Nếu gặp Câu 1: thì dừng
    if (/^Câu\s+1[:.]/i.test(line)) break;

    // Các mẫu tiêu đề thông dụng
    if (
      /^(?:BÀI|CHUYÊN ĐỀ|ĐỀ THI|ĐỀ KIỂM TRA|BÀI TẬP|PHIẾU HỌC TẬP|ÔN TẬP)/i.test(line) &&
      line.length >= 6 &&
      line.length <= 120
    ) {
      return line.replace(/^[-–—#*\s]+/, "").trim();
    }
  }

  return undefined;
}

/**
 * Ngân hàng đáp án trích từ bảng đáp án / phần Hướng dẫn giải
 * (hỗ trợ đề đánh số lại Câu 1 theo từng Phần I/II/III)
 */
export interface AnswerBank {
  /** Đáp án trắc nghiệm theo thứ tự trong Phần I / bảng đáp án */
  mcqOrdered: string[];
  /** Đáp án đúng/sai 4 ý theo thứ tự trong Phần II */
  tfOrdered: boolean[][];
  /** Đáp án trả lời ngắn theo thứ tự trong Phần III */
  shortOrdered: string[];
  /** Map số câu -> A/B/C/D (bảng đáp án cổ điển đánh số liên tục) */
  mcqByNumber: Map<number, string>;
}

/**
 * Trích xuất bảng đáp án cổ điển (BẢNG ĐÁP ÁN: 1.A 2.B 3.C... hoặc 1-A 2-B...)
 */
function extractAnswerTable(text: string): Map<number, string> {
  const answerMap = new Map<number, string>();

  // Tìm khu vực bảng đáp án ở cuối văn bản
  const tableMarkers = /(?:BẢNG\s+ĐÁP\s+ÁN|ĐÁP\s+ÁN\s+TRẮC\s+NGHIỆM|BẢNG\s+TRA\s+ĐÁP\s+ÁN|(?:^|\n)\s*ĐÁP\s+ÁN\s*(?:[:.\-–—]|\n))[\s\S]*$/i;
  const match = text.match(tableMarkers);
  const searchArea = match ? match[0] : text;

  // Pattern 1: "1.A", "2. B", "3-C", "4: D", "5 A", "Câu 1: A", "Câu 1. A"
  const itemRegex = /(?:Câu\s*)?(\d+)[\s.:\-_–—]+([A-D])\b/gi;
  let m: RegExpExecArray | null;

  while ((m = itemRegex.exec(searchArea)) !== null) {
    const qNum = parseInt(m[1], 10);
    const ans = m[2].toUpperCase();
    if (qNum > 0 && qNum <= 300 && !answerMap.has(qNum)) {
      answerMap.set(qNum, ans);
    }
  }

  // Pattern 2 dạng dính: "1A 2B 3C 4D" hoặc "1A2B3C"
  if (answerMap.size === 0) {
    const glued = /(?:^|[^\d])(\d{1,3})([A-D])(?=\s*\d|[,\s|;]|$)/gi;
    let g: RegExpExecArray | null;
    while ((g = glued.exec(searchArea)) !== null) {
      const qNum = parseInt(g[1], 10);
      const ans = g[2].toUpperCase();
      if (qNum > 0 && qNum <= 300 && !answerMap.has(qNum)) {
        answerMap.set(qNum, ans);
      }
    }
  }

  return answerMap;
}

/** Tách khối "Câu N." trong một đoạn phần (I/II/III) */
function splitSolutionByCau(sectionText: string): string[] {
  if (!sectionText) return [];
  const blocks: string[] = [];
  const re = /(?:^|[\r\n])\s*Câu\s+(\d+)\s*[:.]/gi;
  const hits: { index: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(sectionText)) !== null) {
    hits.push({ index: m.index });
  }
  for (let i = 0; i < hits.length; i++) {
    const start = hits[i].index;
    const end = i + 1 < hits.length ? hits[i + 1].index : sectionText.length;
    blocks.push(sectionText.slice(start, end));
  }
  return blocks;
}

function parseTfToken(token: string): boolean | null {
  const t = token
    .normalize("NFC")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!t) return null;
  if (t === "ĐÚNG" || t === "DUNG" || t === "TRUE" || t === "Đ" || t === "D") return true;
  if (t === "SAI" || t === "FALSE" || t === "S" || t === "F") return false;
  return null;
}

/**
 * Trích ngân hàng đáp án đầy đủ từ:
 * 1) Bảng đáp án cổ điển (1.A 2.B...)
 * 2) Phần HƯỚNG DẪN GIẢI / LỜI GIẢI với "Chọn X", "ĐÚNG/SAI", "Đáp số: ..."
 * 3) Dạng rút gọn Đúng/Sai: "13. ĐĐSS" hoặc "13. Đ S Đ S"
 */
export function extractAnswerBank(text: string): AnswerBank {
  const bank: AnswerBank = {
    mcqOrdered: [],
    tfOrdered: [],
    shortOrdered: [],
    mcqByNumber: extractAnswerTable(text),
  };

  const solStart = text.search(
    /HƯỚNG\s+DẪN\s+GIẢI|LỜI\s+GIẢI(?:\s+CHI\s+TIẾT)?|ĐÁP\s+ÁN\s+CHI\s+TIẾT|PHẦN\s+I\.\s*Câu\s+trắc\s+nghiệm/i
  );
  const searchArea = solStart >= 0 ? text.slice(solStart) : text;

  const idxI = searchArea.search(/PHẦN\s+I\b/i);
  const idxII = searchArea.search(/PHẦN\s+II\b/i);
  const idxIII = searchArea.search(/PHẦN\s+III\b/i);

  let partI = "";
  let partII = "";
  let partIII = "";

  if (idxI >= 0) {
    const end = idxII >= 0 ? idxII : idxIII >= 0 ? idxIII : searchArea.length;
    partI = searchArea.slice(idxI, end);
  }
  if (idxII >= 0) {
    const end = idxIII >= 0 ? idxIII : searchArea.length;
    partII = searchArea.slice(idxII, end);
  }
  if (idxIII >= 0) {
    partIII = searchArea.slice(idxIII);
  }

  // --- Phần I: Chọn A/B/C/D ---
  const mcqSource = partI || (idxI < 0 && idxII < 0 && idxIII < 0 ? searchArea : "");
  for (const block of splitSolutionByCau(mcqSource)) {
    const chon =
      block.match(/(?:→\s*)?Chọn\s*([A-D])\b/i) ||
      block.match(/(?:Đáp án|Phương án đúng|Đ\/A)\s*[:.\-_–—]?\s*([A-D])\b/i);
    if (chon) {
      bank.mcqOrdered.push(chon[1].toUpperCase());
    }
  }

  // --- Phần II: ĐÚNG / SAI theo từng ý ---
  for (const block of splitSolutionByCau(partII)) {
    const flags: boolean[] = [];
    const tfRe = /(?:→\s*)?(ĐÚNG|SAI|Đúng|Sai)\b/gi;
    let tm: RegExpExecArray | null;
    while ((tm = tfRe.exec(block)) !== null) {
      const parsed = parseTfToken(tm[1]);
      if (parsed !== null) flags.push(parsed);
    }
    if (flags.length >= 4) {
      bank.tfOrdered.push(flags.slice(0, 4));
    } else if (flags.length > 0) {
      while (flags.length < 4) flags.push(false);
      bank.tfOrdered.push(flags.slice(0, 4));
    }
  }

  // Dạng rút gọn: "13. ĐĐSS" / "Câu 13: Đ S Đ S" — chỉ dùng khi chưa tách được theo Câu
  if (bank.tfOrdered.length === 0) {
    const compactTfRe =
      /(?:Câu\s*)?(\d+)[\s.:\-_–—]+((?:[ĐđSs])(?:\s*[ĐđSs]){3}|[ĐđSs]{4})\b/g;
    let ctf: RegExpExecArray | null;
    const compactScan = partII || searchArea;
    while ((ctf = compactTfRe.exec(compactScan)) !== null) {
      const raw = ctf[2].replace(/\s+/g, "");
      if (raw.length !== 4) continue;
      const flags: boolean[] = [];
      let ok = true;
      for (const ch of raw) {
        const parsed = parseTfToken(ch);
        if (parsed === null) {
          ok = false;
          break;
        }
        flags.push(parsed);
      }
      if (ok) bank.tfOrdered.push(flags);
    }
  }

  // --- Phần III: Đáp số ---
  const shortSource = partIII || "";
  for (const block of splitSolutionByCau(shortSource)) {
    const ansMatch = block.match(/Đáp số\s*[:.\-_–—]?\s*([^\n\r]+)/i);
    if (!ansMatch) continue;
    let val = ansMatch[1].trim().replace(/[.;,]\s*$/, "").trim();
    const numMatch = val.match(/^([-+]?[0-9]+(?:[.,][0-9]+)?(?:\s*\/\s*[0-9]+)?)/);
    if (numMatch) {
      bank.shortOrdered.push(numMatch[1].replace(/\s+/g, ""));
    } else if (val.length > 0 && val.length <= 80) {
      bank.shortOrdered.push(val.split(/\s{2,}/)[0].trim());
    }
  }

  // Fallback: quét toàn bộ vùng lời giải lấy "Đáp số:" theo thứ tự nếu Phần III trống
  if (bank.shortOrdered.length === 0) {
    const shortRe = /Đáp số\s*[:.\-_–—]?\s*([-+]?[0-9]+(?:[.,][0-9]+)?(?:\s*\/\s*[0-9]+)?)/gi;
    let sm: RegExpExecArray | null;
    while ((sm = shortRe.exec(searchArea)) !== null) {
      bank.shortOrdered.push(sm[1].replace(/\s+/g, ""));
    }
  }

  // Nếu chưa có mcqOrdered từ lời giải, dùng map cổ điển theo thứ tự số câu
  if (bank.mcqOrdered.length === 0 && bank.mcqByNumber.size > 0) {
    const nums = Array.from(bank.mcqByNumber.keys()).sort((a, b) => a - b);
    for (const n of nums) {
      bank.mcqOrdered.push(bank.mcqByNumber.get(n)!);
    }
  }

  return bank;
}

function formatAnswerBankHint(bank: AnswerBank): string {
  const lines: string[] = [];
  if (bank.mcqOrdered.length > 0) {
    lines.push(
      "Phần I (trac_nghiem): " +
        bank.mcqOrdered.map((a, i) => `${i + 1}=${a}`).join(", ")
    );
  }
  if (bank.tfOrdered.length > 0) {
    lines.push(
      "Phần II (dung_sai): " +
        bank.tfOrdered
          .map((flags, i) => `${i + 1}=${flags.map((f) => (f ? "Đ" : "S")).join("")}`)
          .join(", ")
    );
  }
  if (bank.shortOrdered.length > 0) {
    lines.push(
      "Phần III (tra_loi_ngan): " +
        bank.shortOrdered.map((a, i) => `${i + 1}=${a}`).join(", ")
    );
  }
  return lines.join("\n");
}

/**
 * Gắn đáp án từ AnswerBank vào danh sách câu hỏi (theo thứ tự từng loại).
 * Ưu tiên đáp án local từ Hướng dẫn giải / bảng đáp án khi có.
 */
export function applyAnswerBankToQuestions(
  questions: HomeworkQuestion[],
  bank: AnswerBank
): { filled: number; confirmedIds: number[] } {
  let mcqIdx = 0;
  let tfIdx = 0;
  let shortIdx = 0;
  let filled = 0;
  const confirmedIds: number[] = [];

  for (const q of questions) {
    if (q.type === "trac_nghiem") {
      let ans: string | undefined = bank.mcqOrdered[mcqIdx];
      if (!ans && bank.mcqByNumber.has(q.id)) {
        ans = bank.mcqByNumber.get(q.id);
      }
      if (!ans && bank.mcqByNumber.has(mcqIdx + 1)) {
        ans = bank.mcqByNumber.get(mcqIdx + 1);
      }
      if (ans && ["A", "B", "C", "D"].includes(ans)) {
        q.correct_answer = ans;
        const opts = q.options;
        const optsOk =
          opts &&
          [opts.A, opts.B, opts.C, opts.D].every((v) => {
            if (!v) return false;
            const clean = v.replace(/[$\s.]/g, "").toUpperCase();
            return clean.length > 0 && !/^[A-D]$/.test(clean);
          });
        if (optsOk) q.needs_review = false;
        confirmedIds.push(q.id);
        filled++;
      }
      mcqIdx++;
    } else if (q.type === "dung_sai") {
      const flags = bank.tfOrdered[tfIdx];
      if (flags && q.sub_questions && q.sub_questions.length > 0) {
        q.sub_questions = q.sub_questions.map((sq, i) => ({
          ...sq,
          correct_answer: typeof flags[i] === "boolean" ? flags[i] : sq.correct_answer,
        }));
        q.needs_review = false;
        confirmedIds.push(q.id);
        filled++;
      }
      tfIdx++;
    } else if (q.type === "tra_loi_ngan") {
      const ans = bank.shortOrdered[shortIdx];
      if (ans) {
        q.correct_answer = ans;
        q.needs_review = false;
        confirmedIds.push(q.id);
        filled++;
      }
      shortIdx++;
    }
  }

  return { filled, confirmedIds };
}

/**
 * Ghép text bổ sung cho Gemini: ưu tiên phần đầu đề + khối đáp án/HDG
 * (dùng kèm khi vẫn gửi PDF binary — hybrid).
 */
function buildTextSupplementForGemini(fullText: string, maxLen: number = 45000): string {
  if (!fullText?.trim()) return "";
  const solStart = fullText.search(
    /HƯỚNG\s+DẪN\s+GIẢI|LỜI\s+GIẢI(?:\s+CHI\s+TIẾT)?|BẢNG\s+ĐÁP\s+ÁN|ĐÁP\s+ÁN\s+TRẮC\s+NGHIỆM|BẢNG\s+TRA\s+ĐÁP\s+ÁN/i
  );
  if (solStart >= 0) {
    const headLen = Math.min(18000, solStart);
    const head = fullText.slice(0, headLen);
    const sol = fullText.slice(solStart);
    const combined = `${head}\n\n===== PHẦN ĐÁP ÁN / HƯỚNG DẪN GIẢI (ƯU TIÊN ĐỌC ĐỂ LẤY correct_answer) =====\n${sol}`;
    return combined.slice(0, maxLen);
  }
  return fullText.slice(0, maxLen);
}

/**
 * Chuẩn hóa các ký hiệu toán học phổ biến trong văn bản sang mã LaTeX KaTeX
 */
export function normalizeMathInText(raw: string): string {
  if (!raw) return "";

  let res = raw;

  // Thay thế ký hiệu đặc biệt nếu chưa ở dạng LaTeX
  res = res.replace(/∈/g, " \\in ");
  res = res.replace(/∉/g, " \\notin ");
  res = res.replace(/⊂/g, " \\subset ");
  res = res.replace(/⊆/g, " \\subseteq ");
  res = res.replace(/∪/g, " \\cup ");
  res = res.replace(/∩/g, " \\cap ");
  res = res.replace(/∅/g, " \\emptyset ");
  res = res.replace(/∞/g, " \\infty ");
  res = res.replace(/≥/g, " \\ge ");
  res = res.replace(/≤/g, " \\le ");
  res = res.replace(/≠/g, " \\ne ");
  res = res.replace(/±/g, " \\pm ");
  res = res.replace(/ℝ/g, " \\mathbb{R} ");
  res = res.replace(/ℤ/g, " \\mathbb{Z} ");
  res = res.replace(/ℕ/g, " \\mathbb{N} ");
  res = res.replace(/ℚ/g, " \\mathbb{Q} ");
  res = res.replace(/∫/g, " \\int ");
  res = res.replace(/√/g, " \\sqrt ");
  res = res.replace(/Δ/g, " \\Delta ");
  res = res.replace(/α/g, " \\alpha ");
  res = res.replace(/β/g, " \\beta ");
  res = res.replace(/π/g, " \\pi ");
  res = res.replace(/θ/g, " \\theta ");

  // Xóa các tab thừa và khoảng trắng lặp lại
  res = res.replace(/[\t ]+/g, " ").trim();

  return res;
}

/**
 * Trích xuất hình vẽ (đồ thị, hình học, bảng biến thiên) từ HTML của Word (.docx)
 * Bỏ qua công thức MathType (image/x-wmf) và các icon nhỏ (< 1500 ký tự base64)
 */
export function extractDocxFigures(html: string): Map<number, string> {
  const imageMap = new Map<number, string>();
  if (!html) return imageMap;

  // Cắt phần bảng đáp án ở cuối đề nếu có để không nhận nhầm hình trong phần giải chi tiết
  const answerTableIdx = html.search(/(?:BẢNG\s+ĐÁP\s+ÁN|ĐÁP\s+ÁN\s+TRẮC\s+NGHIỆM)/i);
  const searchHtml = answerTableIdx !== -1 ? html.slice(0, answerTableIdx) : html;

  // Tìm tất cả vị trí các câu hỏi "Câu X:" hoặc "Bài X:" trong HTML
  const qRegex = /(?:<p>|<h\d>)?\s*(?:<strong>)?\s*(?:Câu|Bài)\s+(\d+)[\s.:\-_–—\t]*(?:<\/strong>)?/gi;
  const positions: { qNum: number; index: number }[] = [];
  let m: RegExpExecArray | null;

  while ((m = qRegex.exec(searchHtml)) !== null) {
    const qNum = parseInt(m[1], 10);
    positions.push({ qNum, index: m.index });
  }

  for (let i = 0; i < positions.length; i++) {
    const cur = positions[i];
    const nextIndex = i + 1 < positions.length ? positions[i + 1].index : searchHtml.length;
    const chunk = searchHtml.slice(cur.index, nextIndex);

    // Tìm ảnh PNG hoặc JPEG trong khối câu hỏi này
    const imgRegex = /<img[^>]+src="(data:image\/(?:png|jpeg|jpg);base64,[^"]+)"[^>]*>/gi;
    let imgM: RegExpExecArray | null;
    let largestImg: string | null = null;
    let maxLen = 0;

    while ((imgM = imgRegex.exec(chunk)) !== null) {
      const dataUri = imgM[1];
      // Bỏ qua các ảnh quá nhỏ (icon, bullet, dấu chấm dưới 1500 ký tự base64)
      if (dataUri.length > 1500 && dataUri.length > maxLen) {
        maxLen = dataUri.length;
        largestImg = dataUri;
      }
    }

    if (largestImg) {
      imageMap.set(cur.qNum, largestImg);
    }
  }

  return imageMap;
}

export interface PdfAssets {
  pageScreenshots: Map<number, string>;
  pageEmbeddedImages: Map<number, string[]>;
}

const MIN_EMBEDDED_IMAGE_PX = 80;
const MIN_EMBEDDED_DATA_URL_LEN = 8000; // bỏ icon/logo nhỏ

/**
 * Chuẩn hóa box_2d từ Gemini → [ymin, xmin, ymax, xmax] thang 0–1000.
 * Chấp nhận: số thực, thang 0–1, hoặc nhầm thứ tự [xmin,ymin,xmax,ymax].
 */
export function normalizeBox2d(raw: unknown): [number, number, number, number] | null {
  if (!Array.isArray(raw) || raw.length < 4) return null;
  let nums = raw.slice(0, 4).map((v) => Number(v));
  if (nums.some((n) => !Number.isFinite(n))) return null;

  // Thang 0–1 → 0–1000
  if (nums.every((n) => n >= 0 && n <= 1.5)) {
    nums = nums.map((n) => n * 1000);
  }

  // Sentinel "không có hình"
  if (nums.every((n) => Math.abs(n) < 1e-6)) return null;

  let [a, b, c, d] = nums.map((n) => Math.max(0, Math.min(1000, n)));

  // Gemini chuẩn: [ymin, xmin, ymax, xmax]
  let ymin = a;
  let xmin = b;
  let ymax = c;
  let xmax = d;

  // Nếu có vẻ là [xmin, ymin, xmax, ymax] (chiều ngang rộng hơn chiều dọc bất thường
  // và a<c, b<d nhưng (c-a) rất nhỏ so với (d-b) trong khi đề thường crop hình gần vuông/dọc)
  // Heuristic nhẹ: nếu ymax<=ymin hoặc xmax<=xmin, thử đảo cặp
  if (ymax <= ymin || xmax <= xmin) {
    // Thử [xmin, ymin, xmax, ymax]
    xmin = a;
    ymin = b;
    xmax = c;
    ymax = d;
  }

  if (ymax <= ymin || xmax <= xmin) return null;

  // Box quá nhỏ (< 2% trang) → bỏ
  if (ymax - ymin < 20 || xmax - xmin < 20) return null;

  return [ymin, xmin, ymax, xmax];
}

function truthyHasFigure(v: unknown): boolean {
  if (v === true || v === 1) return true;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    return s === "true" || s === "1" || s === "yes";
  }
  return false;
}

/**
 * Trích xuất toàn bộ tài sản hình ảnh từ PDF:
 * 1. Ảnh gốc nhúng (embedded raster) đủ lớn — bỏ logo/icon
 * 2. Screenshot từng trang (scale 2.0) phục vụ crop đồ thị vector/hình học theo box_2d
 */
export async function extractPdfAssets(pdfBuffer: Buffer): Promise<PdfAssets> {
  const pageScreenshots = new Map<number, string>();
  const pageEmbeddedImages = new Map<number, string[]>();

  try {
    const { parser, destroy } = createPdfParser(pdfBuffer);
    try {
      // 1. Ảnh nhúng
      try {
        const imgRes = await parser.getImage({
          imageDataUrl: true,
          imageBuffer: false,
          imageThreshold: MIN_EMBEDDED_IMAGE_PX,
        });
        if (imgRes?.pages && Array.isArray(imgRes.pages)) {
          for (const p of imgRes.pages) {
            const validImgs = (p.images || [])
              .filter((img: any) => {
                const w = Number(img.width) || 0;
                const h = Number(img.height) || 0;
                const url = img.dataUrl || "";
                return (
                  url.length >= MIN_EMBEDDED_DATA_URL_LEN &&
                  w >= MIN_EMBEDDED_IMAGE_PX &&
                  h >= MIN_EMBEDDED_IMAGE_PX
                );
              })
              .sort(
                (a: any, b: any) =>
                  (Number(b.width) || 0) * (Number(b.height) || 0) -
                  (Number(a.width) || 0) * (Number(a.height) || 0)
              )
              .map((img: any) => img.dataUrl as string);
            if (validImgs.length > 0) {
              const pNum =
                typeof p.pageNumber === "number" ? p.pageNumber : pageEmbeddedImages.size + 1;
              pageEmbeddedImages.set(pNum, validImgs);
            }
          }
        }
      } catch (e: any) {
        console.warn("Lỗi trích xuất ảnh nhúng PDF:", e?.message);
      }

      // 2. Screenshot trang
      try {
        const screenshot = await parser.getScreenshot({
          scale: 2.0,
          imageDataUrl: true,
          imageBuffer: false,
        });
        if (screenshot?.pages && Array.isArray(screenshot.pages)) {
          for (const p of screenshot.pages) {
            const pageNum =
              typeof p.pageNumber === "number" ? p.pageNumber : pageScreenshots.size + 1;
            if (p.dataUrl && p.dataUrl.length > 1000) {
              pageScreenshots.set(pageNum, p.dataUrl);
            }
          }
        }
      } catch (e: any) {
        console.warn("Lỗi render screenshot PDF:", e?.message);
      }
    } finally {
      await destroy();
    }
  } catch (err: any) {
    console.warn("Lỗi extractPdfAssets:", err?.message);
  }

  console.log(
    `[PDF assets] screenshots=${pageScreenshots.size} pages, embeddedPages=${pageEmbeddedImages.size}`
  );
  return { pageScreenshots, pageEmbeddedImages };
}

/**
 * Render từng trang PDF thành ảnh PNG base64 data URI sắc nét
 */
export async function extractPdfPageImages(
  pdfBuffer: Buffer
): Promise<Map<number, string>> {
  const assets = await extractPdfAssets(pdfBuffer);
  return assets.pageScreenshots;
}

/**
 * Cắt vùng hình vẽ từ ảnh trang PDF.
 * Nới rộng box (margin %) + pad pixel để tránh cắt mất cạnh đồ thị/hình học.
 */
export async function cropPdfFigure(
  pageDataUrl: string,
  box2d: [number, number, number, number],
  pad: number = 28
): Promise<string | undefined> {
  try {
    const normalized = normalizeBox2d(box2d);
    if (!normalized) return undefined;

    // Nới box trên thang 0–1000: ~12% mỗi cạnh, tối thiểu 35 đơn vị
    const [ymin0, xmin0, ymax0, xmax0] = normalized;
    const bw = xmax0 - xmin0;
    const bh = ymax0 - ymin0;
    const mx = Math.max(35, bw * 0.12);
    const my = Math.max(35, bh * 0.12);
    const ymin = Math.max(0, ymin0 - my);
    const xmin = Math.max(0, xmin0 - mx);
    const ymax = Math.min(1000, ymax0 + my);
    const xmax = Math.min(1000, xmax0 + mx);

    const { createCanvas, loadImage } = await import("@napi-rs/canvas");
    const img = await loadImage(pageDataUrl);
    const x = Math.max(0, Math.floor((xmin / 1000) * img.width) - pad);
    const y = Math.max(0, Math.floor((ymin / 1000) * img.height) - pad);
    const w = Math.min(
      img.width - x,
      Math.ceil(((xmax - xmin) / 1000) * img.width) + 2 * pad
    );
    const h = Math.min(
      img.height - y,
      Math.ceil(((ymax - ymin) / 1000) * img.height) + 2 * pad
    );
    if (w <= 10 || h <= 10) return undefined;
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, x, y, w, h, 0, 0, w, h);
    return canvas.toDataURL("image/png");
  } catch (err: any) {
    console.warn("Lỗi crop hình ảnh từ PDF:", err?.message);
    return undefined;
  }
}

/**
 * Gắn ảnh minh họa cho 1 câu: ưu tiên crop box_2d → ảnh nhúng lớn → (không gắn full page).
 */
async function resolveQuestionImage(opts: {
  hasFigure: boolean;
  pageNumber: number;
  box2d: unknown;
  pdfAssets?: PdfAssets;
  usedEmbeddedImages: Set<string>;
  questionId: number;
}): Promise<string | undefined> {
  const { hasFigure, pageNumber, box2d, pdfAssets, usedEmbeddedImages, questionId } = opts;
  if (!hasFigure || !pdfAssets) return undefined;

  const pageNum = pageNumber > 0 ? pageNumber : 1;
  const box = normalizeBox2d(box2d);

  // 1) Crop theo box_2d (đồ thị/hình học vector — chính xác nhất)
  if (box && pdfAssets.pageScreenshots.size > 0) {
    const candidatePages = [pageNum, pageNum + 1, pageNum - 1].filter((p) => p >= 1);
    for (const p of candidatePages) {
      const pageDataUrl = pdfAssets.pageScreenshots.get(p);
      if (!pageDataUrl) continue;
      const cropped = await cropPdfFigure(pageDataUrl, box);
      if (cropped) {
        console.log(`[figure] Q${questionId}: cropped from page ${p} box=${box.join(",")}`);
        return cropped;
      }
    }
    console.warn(`[figure] Q${questionId}: box_2d có nhưng crop thất bại`, box);
  } else if (hasFigure && !box) {
    console.warn(`[figure] Q${questionId}: has_figure=true nhưng thiếu/sai box_2d`, box2d);
  }

  // 2) Ảnh nhúng raster đủ lớn trên trang (và trang kế)
  for (const p of [pageNum, pageNum + 1, pageNum - 1]) {
    if (p < 1) continue;
    const pageImgs = pdfAssets.pageEmbeddedImages.get(p) || [];
    const availableImg = pageImgs.find((img) => !usedEmbeddedImages.has(img));
    if (availableImg) {
      usedEmbeddedImages.add(availableImg);
      console.log(`[figure] Q${questionId}: embedded image from page ${p}`);
      return availableImg;
    }
  }

  return undefined;
}

/**
 * Chuyển đổi bảng HTML (nếu có trong đề thi) sang định dạng Markdown table
 */
export function convertHtmlTableToMarkdown(tableHtml: string): string {
  const rows = tableHtml.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
  if (rows.length === 0) return "";

  const parsedRows: string[][] = [];
  for (const row of rows) {
    const cells = row.match(/<(?:td|th)[^>]*>([\s\S]*?)<\/(?:td|th)>/gi) || [];
    const cellTexts = cells.map((c) =>
      c
        .replace(/<[^>]+>/g, " ")
        .replace(/[\r\n\t]+/g, " ")
        .trim()
    );
    if (cellTexts.length > 0) {
      parsedRows.push(cellTexts);
    }
  }

  if (parsedRows.length === 0) return "";
  const maxCols = Math.max(...parsedRows.map((r) => r.length));
  const lines: string[] = [];

  for (let rIdx = 0; rIdx < parsedRows.length; rIdx++) {
    const row = parsedRows[rIdx];
    while (row.length < maxCols) row.push("");
    lines.push(`| ${row.join(" | ")} |`);
    if (rIdx === 0) {
      lines.push(`| ${new Array(maxCols).fill("---").join(" | ")} |`);
    }
  }

  return lines.join("\n");
}

/**
 * Trích xuất 4 lựa chọn A, B, C, D từ khối nội dung
 */
function extractOptionsABCD(text: string): {
  hasOptions: boolean;
  prompt: string;
  options?: { A: string; B: string; C: string; D: string };
  solution?: string;
  localAnswer?: string;
} {
  // Tìm vị trí của các mốc A, B, C, D
  const optionRegex = /(?:^|[\r\n\t]|\s{2,}|(?<=[.;!?]\s+))([A-D])[\.\)]\s*/g;
  const matches: { letter: string; index: number; length: number }[] = [];
  let m: RegExpExecArray | null;

  while ((m = optionRegex.exec(text)) !== null) {
    matches.push({
      letter: m[1].toUpperCase(),
      index: m.index,
      length: m[0].length,
    });
  }

  // Tìm chuỗi xuất hiện A -> B -> C -> D theo đúng thứ tự
  let foundA: { index: number; length: number } | null = null;
  let foundB: { index: number; length: number } | null = null;
  let foundC: { index: number; length: number } | null = null;
  let foundD: { index: number; length: number } | null = null;

  for (let i = 0; i < matches.length; i++) {
    if (matches[i].letter === "A" && !foundA) {
      foundA = matches[i];
    } else if (foundA && matches[i].letter === "B" && !foundB && matches[i].index > foundA.index) {
      foundB = matches[i];
    } else if (foundB && matches[i].letter === "C" && !foundC && matches[i].index > foundB.index) {
      foundC = matches[i];
    } else if (foundC && matches[i].letter === "D" && !foundD && matches[i].index > foundC.index) {
      foundD = matches[i];
      break;
    }
  }

  if (foundA && foundB && foundC && foundD) {
    const prompt = text.slice(0, foundA.index).trim();
    const optA = text.slice(foundA.index + foundA.length, foundB.index).trim();
    const optB = text.slice(foundB.index + foundB.length, foundC.index).trim();
    const optC = text.slice(foundC.index + foundC.length, foundD.index).trim();

    const afterD = text.slice(foundD.index + foundD.length);
    let optD = afterD.trim();
    let solution = "";
    let localAnswer = "";

    // Tách lời giải hoặc phần giải thích sau D nếu có
    const solMatch = afterD.match(/(?:Lời giải|Hướng dẫn giải|Giải chi tiết|Giải)[:.\s]/i);
    if (solMatch && solMatch.index !== undefined) {
      optD = afterD.slice(0, solMatch.index).trim();
      solution = afterD.slice(solMatch.index).trim();

      // Tìm "Chọn A/B/C/D" hoặc "Đáp án: A/B/C/D"
      const ansMatch = solution.match(/(?:Chọn|Đáp án|Phương án đúng|Đ\/A)[\s.:\-_–—]*([A-D])\b/i);
      if (ansMatch) {
        localAnswer = ansMatch[1].toUpperCase();
      }
    } else {
      // Tìm "Chọn A" ngay trong chuỗi sau D nếu ngắn
      const inlineAns = afterD.match(/(?:Chọn|Đáp án)[\s.:\-_–—]*([A-D])\b/i);
      if (inlineAns) {
        localAnswer = inlineAns[1].toUpperCase();
      }
    }

    return {
      hasOptions: true,
      prompt: normalizeMathInText(prompt),
      options: {
        A: normalizeMathInText(optA) || "Phương án A",
        B: normalizeMathInText(optB) || "Phương án B",
        C: normalizeMathInText(optC) || "Phương án C",
        D: normalizeMathInText(optD) || "Phương án D",
      },
      solution,
      localAnswer: localAnswer || undefined,
    };
  }

  return {
    hasOptions: false,
    prompt: normalizeMathInText(text),
  };
}

/**
 * Trích xuất 4 ý nhỏ a, b, c, d cho câu Đúng/Sai
 */
function extractSubQuestionsABCD(text: string): {
  hasSub: boolean;
  prompt: string;
  subQuestions?: TrueFalseSubQuestion[];
  solution?: string;
} {
  const subRegex = /(?:^|[\r\n\t]|\s{2,})([a-d])[\.\)]\s*/g;
  const matches: { letter: "a" | "b" | "c" | "d"; index: number; length: number }[] = [];
  let m: RegExpExecArray | null;

  while ((m = subRegex.exec(text)) !== null) {
    matches.push({
      letter: m[1].toLowerCase() as any,
      index: m.index,
      length: m[0].length,
    });
  }

  let foundA: (typeof matches)[0] | null = null;
  let foundB: (typeof matches)[0] | null = null;
  let foundC: (typeof matches)[0] | null = null;
  let foundD: (typeof matches)[0] | null = null;

  for (let i = 0; i < matches.length; i++) {
    if (matches[i].letter === "a" && !foundA) {
      foundA = matches[i];
    } else if (foundA && matches[i].letter === "b" && !foundB && matches[i].index > foundA.index) {
      foundB = matches[i];
    } else if (foundB && matches[i].letter === "c" && !foundC && matches[i].index > foundB.index) {
      foundC = matches[i];
    } else if (foundC && matches[i].letter === "d" && !foundD && matches[i].index > foundC.index) {
      foundD = matches[i];
      break;
    }
  }

  // Chấp nhận cả 4 ý hoặc ít nhất 2 ý
  if (foundA && foundB) {
    const prompt = text.slice(0, foundA.index).trim();
    const rawA = text.slice(foundA.index + foundA.length, foundB.index).trim();
    let rawB = "";
    let rawC = "";
    let rawD = "";
    let solution = "";

    if (foundC) {
      rawB = text.slice(foundB.index + foundB.length, foundC.index).trim();
      if (foundD) {
        rawC = text.slice(foundC.index + foundC.length, foundD.index).trim();
        let afterD = text.slice(foundD.index + foundD.length);

        // Bỏ qua tiêu đề phần tiếp theo nếu dính vào sau ý d (vd: PHẦN III. ...)
        const sectionHeaderMatch = afterD.match(/\n\s*(?:PHẦN\s+[IVX\d]+|BẢNG\s+ĐÁP\s+ÁN)/i);
        if (sectionHeaderMatch && sectionHeaderMatch.index !== undefined) {
          afterD = afterD.slice(0, sectionHeaderMatch.index);
        }

        const solMatch = afterD.match(/(?:Lời giải|Hướng dẫn giải|Giải chi tiết)[:.\s]/i);
        if (solMatch && solMatch.index !== undefined) {
          rawD = afterD.slice(0, solMatch.index).trim();
          solution = afterD.slice(solMatch.index).trim();
        } else {
          rawD = afterD.trim();
        }
      } else {
        const afterC = text.slice(foundC.index + foundC.length);
        rawC = afterC.trim();
      }
    } else {
      const afterB = text.slice(foundB.index + foundB.length);
      rawB = afterB.trim();
    }

    const parseSub = (subId: "a" | "b" | "c" | "d", rawStr: string): TrueFalseSubQuestion => {
      let isCorrect = true;
      let cleanContent = rawStr.trim();

      const tfRegex = /(?:\[(Đ|S|Đúng|Sai)\]|\((Đ|S|Đúng|Sai)\)|[-–—:\s]+(Đúng|Sai))(?:\s*[\r\n]|\s*$)/i;
      const tfMatch = cleanContent.match(tfRegex);

      if (tfMatch) {
        const val = (tfMatch[1] || tfMatch[2] || tfMatch[3]).toUpperCase();
        isCorrect = val.startsWith("Đ") || val === "D" || val === "TRUE";
        cleanContent = cleanContent.slice(0, tfMatch.index).trim();
      } else if (solution) {
        const solSubRegex = new RegExp(`(?:${subId}[\\).])\\s*(?:là\\s*)?(Đúng|Sai|\\[Đ\\]|\\[S\\])`, "i");
        const solSubMatch = solution.match(solSubRegex);
        if (solSubMatch) {
          const val = solSubMatch[1].toUpperCase();
          isCorrect = val.startsWith("Đ") || val.includes("Đ") || val === "TRUE";
        }
      }

      return {
        sub_id: subId,
        content: normalizeMathInText(cleanContent) || `Mệnh đề ${subId}`,
        correct_answer: isCorrect,
      };
    };

    const subs: TrueFalseSubQuestion[] = [
      parseSub("a", rawA),
      parseSub("b", rawB),
      foundC ? parseSub("c", rawC) : { sub_id: "c", content: "Mệnh đề c", correct_answer: true },
      foundD ? parseSub("d", rawD) : { sub_id: "d", content: "Mệnh đề d", correct_answer: false },
    ];

    return {
      hasSub: true,
      prompt: normalizeMathInText(prompt),
      subQuestions: subs,
      solution,
    };
  }

  return {
    hasSub: false,
    prompt: normalizeMathInText(text),
  };
}

/**
 * Trích xuất câu hỏi dạng Trả Lời Ngắn (Phần III)
 */
function extractShortAnswer(text: string): {
  prompt: string;
  answer?: string;
  solution?: string;
} {
  let prompt = text.trim();
  let answer = "";
  let solution = "";

  const solMatch = text.match(/(?:Lời giải|Hướng dẫn giải|Giải chi tiết)[:.\s]/i);
  if (solMatch && solMatch.index !== undefined) {
    prompt = text.slice(0, solMatch.index).trim();
    solution = text.slice(solMatch.index).trim();

    const ansMatch = solution.match(/(?:Đáp số|Đáp án|Kết quả|Vậy|Ta được)[\s.:\-_–—=]+([0-9\/\-.,]+)/i);
    if (ansMatch) {
      answer = ansMatch[1].trim();
    }
  } else {
    const directAns = text.match(/(?:Đáp án|Đáp số|Kết quả)[\s.:\-_–—=]+([0-9\/\-.,]+)/i);
    if (directAns && directAns.index !== undefined) {
      prompt = text.slice(0, directAns.index).trim();
      answer = directAns[1].trim();
    }
  }

  return {
    prompt: normalizeMathInText(prompt),
    answer: answer || undefined,
    solution,
  };
}

/**
 * Phục hồi và parse dữ liệu JSON từ LLM (Gemini) một cách an toàn và mạnh mẽ
 * Tự động sửa lỗi: thiếu ngoặc kép, dấu gạch đầu dòng trước key, dấu phẩy thừa,
 * và đặc biệt: lệnh LaTeX dưới-escaped (`\text` → JSON hiểu là TAB).
 */
function safeParseGeminiJson(rawContent: string): any {
  let cleaned = rawContent.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.slice(7).replace(/```$/, "").trim();
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.slice(3).replace(/```$/, "").trim();
  }

  // 0. Bảo vệ lệnh LaTeX trùng JSON escape (\text, \frac, \ne, \right, ...)
  //    PHẢI chạy trước mọi JSON.parse — nếu không `\text` thành TAB+`ext`.
  cleaned = protectLatexEscapesInJson(cleaned);

  const tryParse = (input: string): any | null => {
    try {
      return JSON.parse(input);
    } catch {
      return null;
    }
  };

  const tryRepairParse = (input: string): any | null => {
    try {
      return JSON.parse(jsonrepair(input));
    } catch {
      return null;
    }
  };

  // 1. Parse trực tiếp
  let parsed = tryParse(cleaned);
  if (parsed) return parsed;

  // 2. jsonrepair
  parsed = tryRepairParse(cleaned);
  if (parsed) return parsed;

  // 3. Sửa lỗi phổ biến từ LLM
  let fixed = cleaned.replace(/([,\{\n]\s*)[-*•]\s*"?([a-zA-Z0-9_]+)"?\s*:/g, '$1"$2":');
  fixed = fixed.replace(/,\s*([\}\]])/g, "$1");
  fixed = protectLatexEscapesInJson(fixed);

  parsed = tryParse(fixed);
  if (parsed) return parsed;
  parsed = tryRepairParse(fixed);
  if (parsed) return parsed;

  // 4. Thoát backslash LaTeX còn lại (không phải escape JSON hợp lệ)
  const slashFixed = protectLatexEscapesInJson(
    fixed.replace(/(?<!\\)\\(?![\\\"\/bfnrt]|u[0-9a-fA-F]{4})/g, "\\\\")
  );

  parsed = tryParse(slashFixed);
  if (parsed) return parsed;
  parsed = tryRepairParse(slashFixed);
  if (parsed) return parsed;

  // 5. Trích xuất khối JSON bao ngoài cùng { ... }
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    let slice = protectLatexEscapesInJson(cleaned.slice(firstBrace, lastBrace + 1));
    parsed = tryRepairParse(slice);
    if (parsed) return parsed;
    parsed = tryParse(slice);
    if (parsed) return parsed;

    slice = protectLatexEscapesInJson(
      slice
        .replace(/([,\{\n]\s*)[-*•]\s*"?([a-zA-Z0-9_]+)"?\s*:/g, '$1"$2":')
        .replace(/,\s*([\}\]])/g, "$1")
        .replace(/(?<!\\)\\(?![\\\"\/bfnrt]|u[0-9a-fA-F]{4})/g, "\\\\")
    );

    parsed = tryRepairParse(slice);
    if (parsed) return parsed;
    parsed = tryParse(slice);
    if (parsed) return parsed;
  }

  throw new Error("Không thể phục hồi cấu trúc JSON từ Gemini");
}

/**
 * Định nghĩa khuôn JSON Schema chuẩn hóa cố định (Structured Output Contract)
 * Ép buộc Gemini API phải sinh dữ liệu tuân thủ 100% ngữ pháp JSON này,
 * loại bỏ hoàn toàn các lỗi sai chính tả cú pháp như -correct_answer hay thiếu ngoặc kép.
 */
const questionResponseSchema = {
  type: "OBJECT",
  properties: {
    suggested_title: { type: "STRING" },
    questions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "INTEGER" },
          type: {
            type: "STRING",
            enum: ["trac_nghiem", "dung_sai", "tra_loi_ngan"],
          },
          content: { type: "STRING" },
          options: {
            type: "OBJECT",
            properties: {
              A: { type: "STRING" },
              B: { type: "STRING" },
              C: { type: "STRING" },
              D: { type: "STRING" },
            },
          },
          sub_questions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                sub_id: { type: "STRING", enum: ["a", "b", "c", "d"] },
                content: { type: "STRING" },
                correct_answer: { type: "BOOLEAN" },
              },
              required: ["sub_id", "content", "correct_answer"],
            },
          },
          correct_answer: { type: "STRING" },
          points: { type: "NUMBER" },
          page_number: { type: "INTEGER" },
          has_figure: { type: "BOOLEAN" },
          box_2d: {
            type: "ARRAY",
            items: { type: "NUMBER" },
          },
        },
        // Bắt buộc có correct_answer + metadata hình để crop ổn định
        required: [
          "id",
          "type",
          "content",
          "points",
          "correct_answer",
          "page_number",
          "has_figure",
          "box_2d",
        ],
      },
    },
  },
  required: ["questions"],
};

/**
 * Gọi Gemini AI để phân tích đề thi khi có API key
 */
async function parseWithGeminiAI(
  text: string,
  apiKey: string,
  filename?: string,
  figureMap?: Map<number, string>,
  pdfBuffer?: Buffer,
  pdfAssets?: PdfAssets
): Promise<DocumentParseResult | null> {
  try {
    const truncatedText = text.slice(0, 45000); // Giới hạn token an toàn

    // Trích đáp án local trước để nhúng vào prompt + merge sau khi Gemini trả về
    const localAnswerBank = extractAnswerBank(text);
    const answerHint = formatAnswerBankHint(localAnswerBank);

    const prompt = `Bạn là chuyên gia khảo thí và biên soạn đề thi môn Toán tại Việt Nam.
Hãy phân tích tài liệu đề thi sau và trích xuất TOÀN BỘ các câu hỏi theo chuẩn 3 dạng câu hỏi của Bộ GD&ĐT:
1. "trac_nghiem": Trắc nghiệm 4 lựa chọn (A, B, C, D). Có 1 đáp án đúng (A, B, C hoặc D). Điểm chuẩn: 0.25 đ/câu.
2. "dung_sai": Trắc nghiệm Đúng/Sai gồm 4 ý nhỏ (a, b, c, d), mỗi ý có giá trị đúng/sai (true/false). Điểm chuẩn: 1.0 đ/câu.
3. "tra_loi_ngan": Câu hỏi trả lời ngắn (học sinh điền số hoặc phân số hoặc biểu thức ngắn). Điểm chuẩn: 0.5 đ/câu.

===== ƯU TIÊN CAO NHẤT: TRÍCH ĐÁP ÁN =====
Nhiều đề thi KHÔNG có "BẢNG ĐÁP ÁN" dạng 1.A 2.B mà có phần "HƯỚNG DẪN GIẢI" / "LỜI GIẢI" ở các trang sau. Bạn BẮT BUỘC đọc cả phần lời giải đó để lấy đáp án:
- Phần I (trac_nghiem): tìm dòng "Chọn A/B/C/D" hoặc "Đáp án: A/B/C/D" sau mỗi câu → ghi vào "correct_answer" ("A"|"B"|"C"|"D").
- Phần II (dung_sai): tìm "ĐÚNG" / "SAI" (hoặc dạng rút gọn ĐĐSS) cho từng ý a,b,c,d → ghi vào sub_questions[].correct_answer (true/false).
- Phần III (tra_loi_ngan): tìm "Đáp số: ..." → ghi vào "correct_answer" (ví dụ "1,76", "2090").
LƯU Ý: Đề thường ĐÁNH SỐ LẠI Câu 1 ở mỗi Phần I/II/III. Hãy trả về danh sách câu hỏi theo thứ tự xuất hiện trong đề (Phần I rồi II rồi III), id tăng dần 1,2,3... không reset theo phần.
Mỗi câu PHẢI có "correct_answer" (với dung_sai có thể để "" nhưng sub_questions[].correct_answer BẮT BUỘC đủ 4 ý).
Nếu tài liệu hoàn toàn không có đáp án/lời giải và bạn không giải được: để "correct_answer": "" (KHÔNG bịa "A" hoặc "0").
${answerHint ? `\nĐÁP ÁN ĐÃ TRÍCH SẴN TỪ VĂN BẢN (ưu tiên dùng đúng các giá trị này):\n${answerHint}\n` : ""}
===== QUY TẮC KHÁC =====
- Định dạng JSON hợp lệ: MỌI thuộc tính PHẢI có dấu ngoặc kép chuẩn ("content", "options", "correct_answer", "points", "page_number", "has_figure", "box_2d"). TUYỆT ĐỐI KHÔNG thêm dấu gạch nối hay bullet trước tên thuộc tính (KHÔNG viết -correct_answer hay *points).
- ĐẶC BIỆT VỚI CÂU HỎI TRẮC NGHIỆM ("trac_nghiem"):
  + BẮT BUỘC phải trích xuất TOÀN BỘ nội dung chi tiết của cả 4 lựa chọn A, B, C, D vào object "options" gồm 4 khóa "A", "B", "C", "D".
  + TUYỆT ĐỐI KHÔNG ĐƯỢC BỎ QUA thuộc tính "options".
  + TUYỆT ĐỐI KHÔNG ĐƯỢC CHỈ ĐIỀN chữ cái "A", "B", "C", "D" vào nội dung phương án (ví dụ "A": "A" là SAI HOÀN TOÀN; phải trích xuất đầy đủ nội dung toán học, ví dụ: "A": "$S = \\\\left\\\\{-\\\\frac{\\\\pi}{2} + k2\\\\pi\\\\right\\\\}$").
- ĐẶC BIỆT VỚI CÂU HỎI TRẢ LỜI NGẮN ("tra_loi_ngan"):
  + BẮT BUỘC lấy "Đáp số" từ lời giải hoặc bảng đáp án; nếu không có thì để "correct_answer": "".
  + TUYỆT ĐỐI KHÔNG TỰ ĐỘNG GÁN SỐ "0" hoặc bịa đáp án nếu không có căn cứ.
- Mọi công thức toán học, hàm số, phương trình PHẢI được viết bằng mã LaTeX KaTeX đặt trong cặp dấu $...$ (ví dụ: $y = \\frac{2x+1}{x-1}$, $\\mathbb{R}$, $\\sqrt{x^2+1}$).
- TRONG JSON: mọi dấu \\ của LaTeX PHẢI được escape thành \\\\ (ví dụ viết \\\\frac, \\\\text, \\\\begin — KHÔNG viết \\frac/\\text vì JSON sẽ nuốt thành ký tự điều khiển).
- ĐẶC BIỆT VỚI CÁC PHƯƠNG ÁN (A, B, C, D): BẮT BUỘC PHẢI CÓ ĐỦ CẶP DẤU $ MỞ VÀ $ ĐÓNG (ví dụ: "$u_3 = -4$", KHÔNG ĐƯỢC CHỈ VIẾT MỘT DẤU $ Ở ĐẦU NHƯ "$u_3 = -4").
- MỌI LỆNH \\left BẮT BUỘC PHẢI CÓ \\right TƯƠNG ỨNG (ví dụ: \\left\\{...\\right. hoặc \\left(...\\right)).
- NẾU CÂU HỎI CÓ BẢNG BIẾN THIÊN HOẶC BẢNG XÉT DẤU: chuyển thành LaTeX array trong $$...$$ (ví dụ: $$\\begin{array}{c|ccccc} x & -\\infty & & x_0 & & +\\infty \\\\ \\hline y' & & + & 0 & - & \\\\ \\hline y & & \\nearrow & y_0 & \\searrow & \\end{array}$$). Nhãn cột/dòng dùng chữ thẳng trong math (x, y, y') — TRÁNH \\text{...} trừ khi thật sự cần.
- NẾU CÂU HỎI CÓ BẢNG DỮ LIỆU THỐNG KÊ (tần số, mẫu số liệu ghép nhóm): ƯU TIÊN bảng Markdown (| Cột | ... |) hoặc \\begin{tabular}{...}...\\end{tabular}. KHÔNG dùng \\begin{array} kèm \\text{...} cho bảng số liệu (dễ vỡ khi parse JSON).
- VỚI MỖI CÂU HỎI, hãy xác định:
  + "page_number": Số trang (1-indexed) CHỨA HÌNH VẼ ĐÓ (hoặc chứa câu hỏi nếu không có hình). Nếu câu bắt đầu cuối trang trước nhưng hình ở đầu trang sau → ghi trang CHỨA HÌNH.
  + "has_figure": true NẾU câu có đồ thị hàm số, hình học phẳng/không gian, sơ đồ, tranh minh họa thực tế. false cho text thuần, bảng biến thiên (LaTeX array), bảng số liệu thống kê.
  + "box_2d": BẮT BUỘC mọi câu. Nếu has_figure=true: [ymin, xmin, ymax, xmax] thang 0–1000 bao quanh hình — để LỘI RA một chút (margin), KHÔNG khít sát cạnh kẻ/trục (tránh bị cắt). Nếu has_figure=false: [0, 0, 0, 0].
  + QUAN TRỌNG: Khi đọc PDF, hãy NHÌN từng trang và ĐÁNH DẤU đủ câu có hình. Thiếu has_figure/box_2d khiến hệ thống không cắt được đồ thị/hình học.
- Trả về DUY NHẤT một chuỗi JSON hợp lệ với cấu trúc sau, không kèm bất kỳ giải thích nào khác:
{
  "suggested_title": "Tiêu đề đề bài hoặc tên bài học",
  "questions": [
    {
      "id": 1,
      "type": "trac_nghiem",
      "content": "Nội dung câu hỏi với công thức LaTeX",
      "options": {
        "A": "Nội dung đầy đủ phương án A",
        "B": "Nội dung đầy đủ phương án B",
        "C": "Nội dung đầy đủ phương án C",
        "D": "Nội dung đầy đủ phương án D"
      },
      "correct_answer": "A",
      "points": 0.25,
      "page_number": 1,
      "has_figure": true,
      "box_2d": [425, 640, 580, 930]
    },
    {
      "id": 2,
      "type": "dung_sai",
      "content": "Nội dung câu hỏi",
      "sub_questions": [
        { "sub_id": "a", "content": "Nội dung ý a", "correct_answer": true },
        { "sub_id": "b", "content": "Nội dung ý b", "correct_answer": false },
        { "sub_id": "c", "content": "Nội dung ý c", "correct_answer": true },
        { "sub_id": "d", "content": "Nội dung ý d", "correct_answer": false }
      ],
      "points": 1.0,
      "page_number": 2,
      "has_figure": false,
      "box_2d": [0, 0, 0, 0]
    },
    {
      "id": 3,
      "type": "tra_loi_ngan",
      "content": "Nội dung câu hỏi",
      "correct_answer": "12.5",
      "points": 0.5,
      "page_number": 3,
      "has_figure": false,
      "box_2d": [0, 0, 0, 0]
    }
  ]
}`;

    const parts: any[] = [];
    const textSupplement = buildTextSupplementForGemini(text, 45000);
    if (pdfBuffer && pdfBuffer.length > 0) {
      // Hướng cũ: vẫn gửi PDF để Gemini đọc layout/hình.
      // Bổ sung text layer (ưu tiên khối HDG/đáp án) để neo correct_answer — tránh mất đáp án khi PDF dài.
      parts.push({
        inlineData: {
          mimeType: "application/pdf",
          data: pdfBuffer.toString("base64"),
        },
      });
      parts.push({
        text: textSupplement
          ? `${prompt}\n\n===== VĂN BẢN TRÍCH TỪ PDF (đối chiếu đáp án / lời giải; ưu tiên hơn đoán) =====\n${textSupplement}`
          : prompt,
      });
    } else {
      parts.push({
        text: `${prompt}\n\nNỘI DUNG TÀI LIỆU CẦN PHÂN TÍCH:\n${textSupplement || truncatedText}`,
      });
    }

    const modelCandidates = [
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-flash-lite-latest",
      "gemini-flash-latest",
      "gemini-3.5-flash",
      "gemini-3.8-flash",
    ];
    let data: any = null;

    for (const model of modelCandidates) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
              responseSchema: questionResponseSchema,
            },
          }),
        });

        if (res.ok) {
          data = await res.json();
          break;
        } else {
          const errBody = await res.text().catch(() => "");
          console.warn(`Gemini model ${model} returned status: ${res.status}, body: ${errBody.slice(0, 150)}`);
        }
      } catch (err: any) {
        console.warn(`Error calling Gemini model ${model}:`, err.message);
      }
    }

    if (!data) return null;
    const candidate = data.candidates?.[0];
    const rawContent = candidate?.content?.parts?.[0]?.text;
    if (!rawContent) {
      console.warn("Gemini response missing text. Candidate finishReason:", candidate?.finishReason);
      return null;
    }

    let parsedJson: any = null;
    try {
      parsedJson = safeParseGeminiJson(rawContent);
    } catch (parseErr: any) {
      console.warn("JSON parse của Gemini thất bại hoàn toàn:", parseErr?.message);
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const fs = require("node:fs");
        fs.writeFileSync("scratch_failing_raw.json", rawContent || "");
      } catch {}
      return null;
    }

    if (!parsedJson.questions || !Array.isArray(parsedJson.questions) || parsedJson.questions.length === 0) {
      return null;
    }

    // Vá LaTeX trên mọi field chữ (phòng trường hợp vẫn lọt corruption)
    parsedJson = deepCleanLatexFields(parsedJson);

    let countTracNghiem = 0;
    let countDungSai = 0;
    let countTraLoiNgan = 0;

    const cleanLatexString = (str: string): string => cleanLatexField(str);

    const usedEmbeddedImages = new Set<string>();
    const normalizedQuestions: HomeworkQuestion[] = [];
    for (let idx = 0; idx < parsedJson.questions.length; idx++) {
      const q = parsedJson.questions[idx];
      const qType: QuestionType = ["trac_nghiem", "dung_sai", "tra_loi_ngan"].includes(q.type)
        ? q.type
        : "trac_nghiem";

      if (qType === "trac_nghiem") countTracNghiem++;
      else if (qType === "dung_sai") countDungSai++;
      else countTraLoiNgan++;

      const qId = idx + 1;
      // Ưu tiên: figureMap từ docx > crop box_2d / ảnh nhúng PDF > image_url từ Gemini
      let detectedImg =
        figureMap?.get(qId) ||
        (typeof q.id === "number" && figureMap?.get(q.id)) ||
        undefined;

      const hasFigure = truthyHasFigure(q.has_figure);
      const pageNum = typeof q.page_number === "number" && q.page_number > 0 ? q.page_number : 1;

      if (!detectedImg) {
        detectedImg = await resolveQuestionImage({
          hasFigure,
          pageNumber: pageNum,
          box2d: q.box_2d,
          pdfAssets,
          usedEmbeddedImages,
          questionId: qId,
        });
      }

      // Fallback: image_url do Gemini cung cấp (nếu có)
      if (!detectedImg && q.image_url) {
        detectedImg = q.image_url;
      }

      // Xử lý options cho câu trắc nghiệm
      let normalizedOptions: { A: string; B: string; C: string; D: string } | undefined = undefined;
      let questionNeedsReview = false;

      if (qType === "trac_nghiem") {
        const rawOpts = q.options;
        const isLiteralOrEmpty = (val?: string, key?: string) => {
          if (!val) return true;
          const clean = val.replace(/[\$\s\.]/g, "").toUpperCase();
          return clean === key || clean === "";
        };

        const allLiterals =
          rawOpts &&
          typeof rawOpts === "object" &&
          isLiteralOrEmpty(rawOpts.A, "A") &&
          isLiteralOrEmpty(rawOpts.B, "B") &&
          isLiteralOrEmpty(rawOpts.C, "C") &&
          isLiteralOrEmpty(rawOpts.D, "D");

        const hasValidOpts =
          rawOpts &&
          typeof rawOpts === "object" &&
          !allLiterals &&
          Boolean(rawOpts.A || rawOpts.B || rawOpts.C || rawOpts.D);

        if (hasValidOpts) {
          normalizedOptions = {
            A: cleanLatexString(rawOpts.A || ""),
            B: cleanLatexString(rawOpts.B || ""),
            C: cleanLatexString(rawOpts.C || ""),
            D: cleanLatexString(rawOpts.D || ""),
          };
        } else {
          // Nếu Gemini bỏ sót options (hoặc bị literal "A", "B", "C", "D"), thử trích xuất từ chính nội dung câu hỏi
          const extracted = extractOptionsABCD(q.content || "");
          if (extracted.hasOptions && extracted.options) {
            normalizedOptions = {
              A: cleanLatexString(extracted.options.A),
              B: cleanLatexString(extracted.options.B),
              C: cleanLatexString(extracted.options.C),
              D: cleanLatexString(extracted.options.D),
            };
            q.content = extracted.prompt;
          } else {
            // Không tìm thấy nội dung phương án -> đánh dấu needs_review: true, tuyệt đối không gán fake "A", "B", "C", "D"
            questionNeedsReview = true;
            normalizedOptions = {
              A: rawOpts?.A && !isLiteralOrEmpty(rawOpts.A, "A") ? cleanLatexString(rawOpts.A) : "",
              B: rawOpts?.B && !isLiteralOrEmpty(rawOpts.B, "B") ? cleanLatexString(rawOpts.B) : "",
              C: rawOpts?.C && !isLiteralOrEmpty(rawOpts.C, "C") ? cleanLatexString(rawOpts.C) : "",
              D: rawOpts?.D && !isLiteralOrEmpty(rawOpts.D, "D") ? cleanLatexString(rawOpts.D) : "",
            };
          }
        }
      }

      // Xử lý đáp án đúng (correct_answer)
      let finalCorrectAnswer = "";
      if (qType === "trac_nghiem") {
        const rawAns = (q.correct_answer || "").trim().toUpperCase();
        if (["A", "B", "C", "D"].includes(rawAns)) {
          finalCorrectAnswer = rawAns;
        } else {
          // Chưa có đáp án từ Gemini — để trống tạm, applyAnswerBank sẽ điền từ Hướng dẫn giải
          finalCorrectAnswer = "";
          questionNeedsReview = true;
        }
      } else if (qType === "tra_loi_ngan") {
        const rawAns = q.correct_answer !== undefined && q.correct_answer !== null ? String(q.correct_answer).trim() : "";
        if (rawAns) {
          finalCorrectAnswer = rawAns;
        } else {
          // Chưa có đáp án: để rỗng và đánh dấu needs_review, TUYỆT ĐỐI KHÔNG gán "0"
          finalCorrectAnswer = "";
          questionNeedsReview = true;
        }
      }

      // Chuẩn hóa sub_questions đúng/sai
      let normalizedSubs: TrueFalseSubQuestion[] | undefined = undefined;
      if (qType === "dung_sai") {
        if (Array.isArray(q.sub_questions) && q.sub_questions.length > 0) {
          const subs: TrueFalseSubQuestion[] = q.sub_questions.map((sq: any, sIdx: number) => {
            const sid = (["a", "b", "c", "d"] as const)[sIdx] || "a";
            let correct = sq.correct_answer;
            if (typeof correct === "string") {
              const parsed = parseTfToken(correct);
              correct = parsed === null ? true : parsed;
            } else if (typeof correct !== "boolean") {
              correct = true;
              questionNeedsReview = true;
            }
            return {
              sub_id: (sq.sub_id as "a" | "b" | "c" | "d") || sid,
              content: cleanLatexString(sq.content || `Mệnh đề ${sid}`),
              correct_answer: Boolean(correct),
            };
          });
          while (subs.length < 4) {
            const sid = (["a", "b", "c", "d"] as const)[subs.length];
            subs.push({ sub_id: sid, content: `Mệnh đề ${sid}`, correct_answer: false });
            questionNeedsReview = true;
          }
          normalizedSubs = subs;
        } else {
          questionNeedsReview = true;
          normalizedSubs = [
            { sub_id: "a", content: "Mệnh đề a", correct_answer: true },
            { sub_id: "b", content: "Mệnh đề b", correct_answer: false },
            { sub_id: "c", content: "Mệnh đề c", correct_answer: true },
            { sub_id: "d", content: "Mệnh đề d", correct_answer: false },
          ];
        }
      }

      normalizedQuestions.push({
        id: qId,
        type: qType,
        content: cleanLatexString(q.content || `Câu hỏi ${qId}`),
        image_url: detectedImg,
        options: normalizedOptions,
        sub_questions: normalizedSubs,
        correct_answer: finalCorrectAnswer,
        points: q.points || (qType === "dung_sai" ? 1.0 : qType === "tra_loi_ngan" ? 0.5 : 0.25),
        needs_review: questionNeedsReview,
      });
    }

    // Merge đáp án local từ Hướng dẫn giải / bảng đáp án (ưu tiên khi Gemini bỏ trống)
    const mergeResult = applyAnswerBankToQuestions(normalizedQuestions, localAnswerBank);
    const confirmedSet = new Set(mergeResult.confirmedIds);

    // Chỉ gắn needs_review khi THỰC SỰ thiếu dữ liệu — không cảnh báo oan câu đã có đáp án từ Gemini
    for (const q of normalizedQuestions) {
      if (q.type === "trac_nghiem") {
        const ans = (q.correct_answer || "").trim().toUpperCase();
        if (!["A", "B", "C", "D"].includes(ans)) {
          q.correct_answer = "A";
          q.needs_review = true;
        } else if (confirmedSet.has(q.id)) {
          // Đã neo được từ HDG/bảng đáp án
          const opts = q.options;
          const optsOk =
            opts &&
            [opts.A, opts.B, opts.C, opts.D].every((v) => {
              if (!v) return false;
              const clean = v.replace(/[$\s.]/g, "").toUpperCase();
              return clean.length > 0 && !/^[A-D]$/.test(clean);
            });
          if (optsOk) q.needs_review = false;
        }
        // Nếu Gemini đã trả A/B/C/D hợp lệ mà không có HDG: giữ nguyên needs_review
        // (chỉ true khi lúc normalize thiếu options / thiếu đáp án)
      } else if (q.type === "dung_sai") {
        if (confirmedSet.has(q.id)) {
          q.needs_review = false;
        }
        // Không ép needs_review chỉ vì thiếu HDG — Gemini đã điền Đúng/Sai
      } else if (q.type === "tra_loi_ngan") {
        // Có đáp án (Gemini giải hoặc HDG) → không còn "cần điền"
        q.needs_review = !q.correct_answer?.trim();
      }
    }

    const figureCount = normalizedQuestions.filter((q) => q.image_url).length;
    const flaggedFigureCount = parsedJson.questions.filter((q: any) => truthyHasFigure(q.has_figure)).length;
    const figureMsg =
      figureCount > 0
        ? ` (${figureCount}/${Math.max(flaggedFigureCount, figureCount)} câu đã gắn hình minh họa)`
        : flaggedFigureCount > 0
          ? ` (AI đánh dấu ${flaggedFigureCount} câu có hình nhưng crop thất bại — dùng nút "Cắt từ trang đề")`
          : "";
    const reviewCount = normalizedQuestions.filter((q) => q.needs_review).length;
    const answerMsg =
      mergeResult.filled > 0
        ? ` Đã gắn ${mergeResult.filled} đáp án từ phần hướng dẫn giải/bảng đáp án.`
        : localAnswerBank.mcqOrdered.length + localAnswerBank.tfOrdered.length + localAnswerBank.shortOrdered.length === 0
          ? " (Không tìm thấy bảng đáp án/hướng dẫn giải trong tài liệu — thầy nên đối chiếu đáp án trước khi giao.)"
          : "";
    const reviewMsg =
      reviewCount > 0 ? ` ${reviewCount} câu còn thiếu đáp án/phương án, cần thầy bổ sung.` : "";

    return {
      success: true,
      message: `AI đã phân tích và định dạng công thức LaTeX cho ${normalizedQuestions.length} câu hỏi thành công!${figureMsg}${answerMsg}${reviewMsg}`,
      suggested_title: parsedJson.suggested_title,
      questions: normalizedQuestions,
      total_questions: normalizedQuestions.length,
      detected_types: {
        trac_nghiem: countTracNghiem,
        dung_sai: countDungSai,
        tra_loi_ngan: countTraLoiNgan,
      },
      source_filename: filename,
      used_ai: true,
    };
  } catch (aiErr) {
    console.warn("Gemini parsing failed, fallback to local rule-based parser:", aiErr);
    return null;
  }
}

/**
 * Phân tích cú pháp văn bản thô trích xuất từ Word (.docx) hoặc PDF
 * Bộ quy tắc thông minh (Smart Rule-Based Engine)
 */
export function parseHomeworkText(
  rawText: string,
  filename?: string,
  figureMap?: Map<number, string>
): DocumentParseResult {
  const warnings: string[] = [];
  const text = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  const suggestedTitle = extractSuggestedTitle(text);

  // 1. Trích ngân hàng đáp án (bảng đáp án cổ điển + Hướng dẫn giải)
  const answerBank = extractAnswerBank(text);
  const answerTableMap = answerBank.mcqByNumber;

  // 2. Tìm vị trí xuất hiện câu hỏi đầu tiên để bỏ qua phần tóm tắt lý thuyết đầu file
  let searchStartIdx = 0;
  const firstQMatch = text.search(/\b(?:Câu\s+1[:.]|\((?:Mã|Chuyên))/i);
  if (firstQMatch !== -1) {
    searchStartIdx = firstQMatch;
  }

  const cleanText = text.slice(searchStartIdx);

  // 3. Tách văn bản thành các khối câu hỏi
  const lines = cleanText.split("\n");
  const rawBlocks: { header: string; lines: string[]; qNum?: number }[] = [];
  let currentBlock: { header: string; lines: string[]; qNum?: number } | null = null;

  const questionHeaderRegex = /^(?:Câu\s+(\d+)[:.]?|\((?:Mã\s*\d+|Chuyên|Đề|HSG|THPT)[^)]*\))/i;
  const isAnswerTableMarker = /^(?:BẢNG\s+ĐÁP\s+ÁN|ĐÁP\s+ÁN\s+TRẮC\s+NGHIỆM)/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Dừng lại khi gặp bảng đáp án ở cuối
    if (isAnswerTableMarker.test(trimmed)) {
      break;
    }

    const qMatch = trimmed.match(questionHeaderRegex);
    if (qMatch) {
      if (currentBlock) {
        rawBlocks.push(currentBlock);
      }

      const qNum = qMatch[1]
        ? parseInt(qMatch[1], 10)
        : qMatch[2]
        ? parseInt(qMatch[2], 10)
        : undefined;

      currentBlock = {
        header: trimmed,
        lines: [line],
        qNum,
      };
    } else {
      if (currentBlock) {
        currentBlock.lines.push(line);
      }
    }
  }

  if (currentBlock) {
    rawBlocks.push(currentBlock);
  }

  // Fallback nếu không chia được theo "Câu X:"
  let blocksToProcess = rawBlocks;
  if (blocksToProcess.length === 0) {
    const fallbackChunks = cleanText.split(/(?=\bCâu\s+\d+[:.]|\bBài\s+\d+[:.])/i);
    if (fallbackChunks.length > 1) {
      blocksToProcess = fallbackChunks.map((chunk, idx) => ({
        header: `Câu ${idx + 1}`,
        lines: chunk.split("\n"),
        qNum: idx + 1,
      }));
    }
  }

  if (blocksToProcess.length === 0) {
    return {
      success: false,
      error: "Không tìm thấy cấu trúc câu hỏi trong tệp. Hãy đảm bảo đề thi có tiền tố 'Câu 1:', 'Câu 2:' hoặc các phương án A., B., C., D.",
      questions: [],
      total_questions: 0,
      detected_types: { trac_nghiem: 0, dung_sai: 0, tra_loi_ngan: 0 },
      source_filename: filename,
    };
  }

  // 4. Phân loại và cấu trúc hóa từng câu hỏi
  const questions: HomeworkQuestion[] = [];
  let countTracNghiem = 0;
  let countDungSai = 0;
  let countTraLoiNgan = 0;

  for (let i = 0; i < blocksToProcess.length; i++) {
    const block = blocksToProcess[i];
    const fullBlockText = block.lines.join("\n").trim();
    if (fullBlockText.length < 5) continue;

    // Bỏ qua các khối lý thuyết nếu lọt vào
    if (/^I\.\s+TÓM TẮT KIẾN THỨC/i.test(fullBlockText) && !extractOptionsABCD(fullBlockText).hasOptions) {
      continue;
    }

    const qId = questions.length + 1;
    const originalNum = block.qNum || qId;
    const detectedImg =
      figureMap?.get(originalNum) ||
      figureMap?.get(qId) ||
      undefined;

    // A. Trắc nghiệm 4 lựa chọn (trac_nghiem)
    const optRes = extractOptionsABCD(fullBlockText);
    if (optRes.hasOptions && optRes.options) {
      let finalAns = optRes.localAnswer;
      if (!finalAns && answerTableMap.has(originalNum)) {
        finalAns = answerTableMap.get(originalNum);
      }
      if (!finalAns && answerBank.mcqOrdered[countTracNghiem]) {
        finalAns = answerBank.mcqOrdered[countTracNghiem];
      }
      const missingAns = !finalAns;
      if (!finalAns) {
        finalAns = "A";
        warnings.push(`Câu ${qId}: Chưa phát hiện rõ đáp án trắc nghiệm, tạm thời đặt là A.`);
      }

      let cleanPrompt = optRes.prompt.replace(/^(?:Câu\s+\d+[:.]?|Bài\s+\d+[:.]?)\s*/i, "").trim();
      if (!cleanPrompt) cleanPrompt = `Nội dung câu hỏi ${qId}`;

      questions.push({
        id: qId,
        type: "trac_nghiem",
        content: cleanPrompt,
        image_url: detectedImg,
        options: optRes.options,
        correct_answer: finalAns,
        points: 0.25,
        needs_review: missingAns,
      });
      countTracNghiem++;
      continue;
    }

    // B. Đúng / Sai 4 ý (dung_sai)
    const subRes = extractSubQuestionsABCD(fullBlockText);
    if (subRes.hasSub && subRes.subQuestions && subRes.subQuestions.length >= 2) {
      let cleanPrompt = subRes.prompt.replace(/^(?:Câu\s+\d+[:.]?|Bài\s+\d+[:.]?)\s*/i, "").trim();
      if (!cleanPrompt) cleanPrompt = `Cho các mệnh đề sau, xét tính đúng/sai của từng ý:`;

      let subs = subRes.subQuestions;
      const tfFlags = answerBank.tfOrdered[countDungSai];
      if (tfFlags) {
        subs = subs.map((sq, i) => ({
          ...sq,
          correct_answer: typeof tfFlags[i] === "boolean" ? tfFlags[i] : sq.correct_answer,
        }));
      }

      questions.push({
        id: qId,
        type: "dung_sai",
        content: cleanPrompt,
        image_url: detectedImg,
        sub_questions: subs,
        points: 1.0,
        needs_review: !tfFlags,
      });
      countDungSai++;
      continue;
    }

    // C. Trả lời ngắn (tra_loi_ngan)
    const shortRes = extractShortAnswer(fullBlockText);
    let cleanPrompt = shortRes.prompt.replace(/^(?:Câu\s+\d+[:.]?|Bài\s+\d+[:.]?)\s*/i, "").trim();
    if (!cleanPrompt) cleanPrompt = `Câu hỏi tự luận / trả lời ngắn ${qId}`;

    let shortAnsValue = shortRes.answer && shortRes.answer.trim().length > 0 ? shortRes.answer.trim() : "";
    if (!shortAnsValue && answerBank.shortOrdered[countTraLoiNgan]) {
      shortAnsValue = answerBank.shortOrdered[countTraLoiNgan];
    }
    const hasShortAnswer = Boolean(shortAnsValue);
    if (!hasShortAnswer) {
      warnings.push(`Câu ${qId}: Chưa phát hiện được đáp án cho câu trả lời ngắn, thầy vui lòng tự điền.`);
    }

    questions.push({
      id: qId,
      type: "tra_loi_ngan",
      content: cleanPrompt,
      image_url: detectedImg,
      correct_answer: shortAnsValue,
      needs_review: !hasShortAnswer,
      points: 0.5,
    });
    countTraLoiNgan++;
  }

  if (questions.length === 0) {
    return {
      success: false,
      error: "Không thể nhận diện nội dung câu hỏi nào từ tệp. Vui lòng kiểm tra lại định dạng tệp Word / PDF.",
      questions: [],
      total_questions: 0,
      detected_types: { trac_nghiem: 0, dung_sai: 0, tra_loi_ngan: 0 },
      source_filename: filename,
    };
  }

  // Bổ sung lần cuối từ AnswerBank (phòng trường hợp thứ tự lệch nhẹ)
  applyAnswerBankToQuestions(questions, answerBank);

  return {
    success: true,
    message: `Đã phân tích thành công ${questions.length} câu hỏi từ tệp "${filename || "Tài liệu"}"!`,
    suggested_title: suggestedTitle,
    questions,
    total_questions: questions.length,
    detected_types: {
      trac_nghiem: countTracNghiem,
      dung_sai: countDungSai,
      tra_loi_ngan: countTraLoiNgan,
    },
    source_filename: filename,
    warnings: warnings.slice(0, 5),
    used_ai: false,
  };
}

/**
 * Phân tích tệp Word (.docx) hoặc PDF bằng bộ giải mã tương ứng
 * Tự động trích xuất đồ thị, hình vẽ từ Word docx và tích hợp AI Gemini nếu có key
 */
export async function parseWordOrPdfDocument(
  buffer: Buffer | ArrayBuffer,
  mimeType: string,
  filename: string
): Promise<DocumentParseResult> {
  const nodeBuf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const lowerName = filename.toLowerCase();

  try {
    let extractedText = "";
    let figureMap = new Map<number, string>();
    const isPdf = lowerName.endsWith(".pdf") || mimeType.includes("pdf");

    if (lowerName.endsWith(".docx") || mimeType.includes("wordprocessingml")) {
      const [rawRes, htmlRes] = await Promise.all([
        mammoth.extractRawText({ buffer: nodeBuf }),
        mammoth.convertToHtml({ buffer: nodeBuf }),
      ]);
      extractedText = rawRes.value;
      figureMap = extractDocxFigures(htmlRes.value);
    } else if (isPdf) {
      extractedText = await extractPdfText(nodeBuf);
    } else {
      try {
        const [rawRes, htmlRes] = await Promise.all([
          mammoth.extractRawText({ buffer: nodeBuf }),
          mammoth.convertToHtml({ buffer: nodeBuf }),
        ]);
        extractedText = rawRes.value;
        figureMap = extractDocxFigures(htmlRes.value);
      } catch {
        extractedText = await extractPdfText(nodeBuf);
      }
    }

    // Trích xuất tài sản hình ảnh (ảnh nhúng gốc + screenshot trang) từ tệp PDF
    let pdfAssets: PdfAssets | undefined = undefined;
    if (isPdf) {
      pdfAssets = await extractPdfAssets(nodeBuf);
      console.log(
        `Đã render ${pdfAssets.pageScreenshots.size} trang PDF và bóc tách ${pdfAssets.pageEmbeddedImages.size} trang có ảnh nhúng chất lượng cao`
      );
    }

    // Kiểm tra xem có cấu hình GEMINI_API_KEY không (kèm fallback đọc file .env.local trực tiếp)
    let geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!geminiKey) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const fs = require("node:fs");
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const path = require("node:path");
        const envPath = path.resolve(process.cwd(), ".env.local");
        if (fs.existsSync(envPath)) {
          const content = fs.readFileSync(envPath, "utf8");
          for (const line of content.split("\n")) {
            const trimmed = line.trim();
            if (trimmed.startsWith("GEMINI_API_KEY=")) {
              geminiKey = trimmed.slice("GEMINI_API_KEY=".length).trim();
              break;
            }
          }
        }
      } catch (err) {
        console.warn("Could not read .env.local fallback:", err);
      }
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fs = require("node:fs");
      fs.appendFileSync(
        "parse_server_debug.log",
        `[${new Date().toISOString()}] parse: file=${filename}, isPdf=${isPdf}, keyLen=${geminiKey?.length || 0}\n`
      );
    } catch {}

    const pageScreenshotsList: { page: number; data_url: string }[] = [];
    if (pdfAssets?.pageScreenshots) {
      pdfAssets.pageScreenshots.forEach((data_url, page) => {
        pageScreenshotsList.push({ page, data_url });
      });
    }

    if (geminiKey) {
      const aiResult = await parseWithGeminiAI(
        extractedText,
        geminiKey,
        filename,
        figureMap,
        isPdf ? nodeBuf : undefined,
        pdfAssets
      );
      if (aiResult && aiResult.success && aiResult.questions.length > 0) {
        if (pageScreenshotsList.length > 0) {
          aiResult.pdf_page_screenshots = pageScreenshotsList;
        }
        return aiResult;
      }
    }

    if (!extractedText || extractedText.trim().length === 0) {
      return {
        success: false,
        error: "Không thể trích xuất văn bản từ tệp. Tệp có thể rỗng hoặc chứa toàn bộ là ảnh scan không có lớp text.",
        questions: [],
        total_questions: 0,
        detected_types: { trac_nghiem: 0, dung_sai: 0, tra_loi_ngan: 0 },
        source_filename: filename,
        pdf_page_screenshots: pageScreenshotsList.length > 0 ? pageScreenshotsList : undefined,
      };
    }

    // Chạy bộ quy tắc thông minh (Smart Rule-Based Engine)
    const fallbackResult = parseHomeworkText(extractedText, filename, figureMap);
    if (pageScreenshotsList.length > 0) {
      fallbackResult.pdf_page_screenshots = pageScreenshotsList;
    }
    if (geminiKey) {
      if (!fallbackResult.warnings) fallbackResult.warnings = [];
      fallbackResult.warnings.unshift(
        "⚠️ AI Gemini không thể kết nối hoặc bóc tách tệp này. Hệ thống đã chuyển sang chế độ bóc tách văn bản quy tắc thường (công thức toán và hình ảnh có thể chưa tối ưu)."
      );
    }
    return fallbackResult;
  } catch (err: any) {
    console.error("Lỗi parseWordOrPdfDocument:", err);
    return {
      success: false,
      error: "Lỗi khi xử lý tệp: " + (err.message || "Tệp bị lỗi hoặc không tương thích"),
      questions: [],
      total_questions: 0,
      detected_types: { trac_nghiem: 0, dung_sai: 0, tra_loi_ngan: 0 },
      source_filename: filename,
    };
  }
}
