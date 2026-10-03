/**
 * Hygiene LaTeX cho pipeline Gemini → JSON → KaTeX.
 *
 * Gốc lỗi hay gặp: Gemini viết `\text`, `\frac`, `\ne`… với 1 dấu `\` trong JSON.
 * JSON.parse hiểu `\t`/`\f`/`\n`/`\r`/`\b` là escape → vỡ thành TAB/form-feed/newline + phần còn lại.
 */

/** Lệnh LaTeX bắt đầu bằng b/f/n/r/t (trùng JSON escape). Dài hơn đứng trước. */
const LATEX_JSON_COLLISIONS = [
  "leftrightarrow",
  "Leftrightarrow",
  "rightarrow",
  "Rightarrow",
  "leftarrow",
  "Leftarrow",
  "textbf",
  "textit",
  "texttt",
  "textrm",
  "textsf",
  "triangle",
  "bigcup",
  "bigcap",
  "bigvee",
  "bigwedge",
  "mathbb",
  "mathbf",
  "mathrm",
  "mathit",
  "mathsf",
  "mathtt",
  "nearrow",
  "nwarrow",
  "notin",
  "forall",
  "rfloor",
  "rceil",
  "rangle",
  "binom",
  "beta",
  "bigl",
  "bigr",
  "text",
  "times",
  "theta",
  "tilde",
  "tanh",
  "frac",
  "neq",
  "neg",
  "nu",
  "ne",
  "nabla",
  "right",
  "rho",
  "tau",
  "tan",
  "top",
  "to",
];

/**
 * Trước JSON.parse: nhân đôi `\` của lệnh LaTeX trùng escape JSON.
 * Ví dụ trong raw: `\text` → `\\text` để parse ra đúng `\text`.
 */
export function protectLatexEscapesInJson(raw: string): string {
  if (!raw) return "";
  let s = raw;
  for (const cmd of LATEX_JSON_COLLISIONS) {
    s = s.replace(new RegExp(`(?<!\\\\)\\\\${cmd}(?![a-zA-Z])`, "g"), `\\\\${cmd}`);
  }
  return s;
}

/**
 * Vá chuỗi đã bị JSON nuốt escape (hoặc Gemini viết `\text{end{array}}`).
 */
export function repairLatexCorruption(text: string): string {
  if (!text) return "";
  let s = text;

  // Form feed (\f = \x0C) từ `\frac`, `\forall`
  s = s.replace(/\x0C(rac|orall)/g, "\\f$1");
  // Backspace (\b = \x08) từ `\beta`, `\binom`, `\mathbb`, ...
  // (Không dùng /\b/ — trong regex đó là word-boundary!)
  s = s.replace(
    /\x08(eta|inom|igcup|igcap|igvee|igwedge|igl|igr|athbb|athbf|athrm|athit|athsf|athtt)/g,
    "\\b$1"
  );
  // CR (`\r`) từ `\right`, `\rho`, ...
  s = s.replace(/\r(ightarrow|ight|ho|angle|floor|ceil)/g, "\\r$1");

  // `\end` / `\begin` bị Gemini viết thành `\text{end{...}}` rồi JSON nuốt `\t`
  // Không dùng `\\?` — sẽ nuốt nhầm một `\` của `\\` (xuống hàng).
  s = s.replace(/(^|[^\\])[ \t]*ext\{end\{([a-zA-Z*]+)\}\}/g, "$1\\end{$2}");
  s = s.replace(/(^|[^\\])[ \t]*ext\{begin\{([a-zA-Z*]+)\}\}/g, "$1\\begin{$2}");
  s = s.replace(/\\[ \t]*ext\{end\{([a-zA-Z*]+)\}\}/g, "\\end{$1}");
  s = s.replace(/\\[ \t]*ext\{begin\{([a-zA-Z*]+)\}\}/g, "\\begin{$1}");

  // TAB từ `\text`, `\times`, `\theta`, ...
  s = s.replace(
    /\t(extbf|extit|exttt|extrm|extsf|ext|imes|riangle|heta|au|ilde|anh|an|op|o(?![a-z]))/g,
    "\\t$1"
  );
  // Biến thể `\ ext` (backslash + space/tab)
  s = s.replace(
    /\\[ \t]+(extbf|extit|exttt|extrm|extsf|ext|imes|riangle|heta|au|ilde|anh|an|op)/g,
    "\\t$1"
  );
  s = s.replace(/\\[ \t]+(end|begin|hline)/g, "\\$1");

  // Newline từ `\ne`, `\neq`, `\notin`, `\nu`, ...
  // Cho phép khoảng trắng trước (vd `$x \ne 1$`). Tránh đụng xuống dòng câu (`\neveryone`).
  s = s.replace(
    /([$\d}A-Za-z=\\|+\-*([\],]\s*)\n(earrow|warrow|otin|eq(?![a-z])|eg(?![a-z])|u(?![a-z])|e(?![a-z])|abla)/g,
    "$1\\n$2"
  );

  // Còn sót `ext{...}` → `\text{...}`
  s = s.replace(/(^|[^\\a-zA-Z])ext\{/g, "$1\\text{");
  // Còn sót `rac{...}` → `\frac{...}`
  s = s.replace(/(^|[^\\a-zA-Z])rac\{/g, "$1\\frac{");

  // `\begin{array}` thiếu `\end{array}`
  if (/\\begin\{array\}/.test(s) && !/\\end\{array\}/.test(s)) {
    s = s.replace(/(\\begin\{array\}[\s\S]+?)(?:\s*$)/, "$1 \\end{array}");
  }

  return s;
}

/** Chỉ unescape `\n` literal (markdown table). Không đụng `\t` / `\r`. */
export function unescapeLiteralNewlines(text: string): string {
  if (!text) return "";
  return text.replace(/\\n(?![a-z])/g, "\n");
}

/**
 * Sửa lỗi thường gặp của bảng array (BBT / thống kê):
 * - Thiếu \\ trước \hline
 * - colspec lệch số cột
 */
export function sanitizeLatexArrayEnv(latex: string): string {
  if (!latex || !/\\begin\{array\}/.test(latex)) return latex;

  let s = repairLatexCorruption(latex);

  s = s.replace(/([^\\])\s*\\hline/g, "$1 \\\\ \\hline");
  s = s.replace(/\s*\\\\\s*/g, " \\\\ ");

  const beginMatch = s.match(/\\begin\{array\}\s*\{([^}]*)\}/);
  if (beginMatch) {
    const body = s
      .slice((beginMatch.index || 0) + beginMatch[0].length)
      .replace(/\\end\{array\}[\s\S]*$/, "");
    const rows = body
      .split(/\\\\/)
      .map((r) => r.replace(/\\hline/g, "").trim())
      .filter(Boolean);
    let maxCols = 0;
    for (const row of rows) {
      maxCols = Math.max(maxCols, row.split("&").length);
    }
    if (maxCols >= 2) {
      const oldSpec = beginMatch[1];
      const oldColCount = (oldSpec.match(/[clr]/gi) || []).length;
      if (oldColCount > 0 && oldColCount !== maxCols) {
        const hasPipe = /\|/.test(oldSpec);
        const newSpec = hasPipe
          ? "|" + Array(maxCols).fill("c").join("|") + "|"
          : oldSpec.includes("|")
            ? "c|" + "c".repeat(Math.max(0, maxCols - 1))
            : "c".repeat(maxCols);
        s = s.replace(/\\begin\{array\}\s*\{[^}]*\}/, `\\begin{array}{${newSpec}}`);
      }
    }
  }

  return s;
}

/** Tiền xử lý content trước khi tokenize / hiển thị. */
export function preprocessLatexContent(raw: string): string {
  if (!raw) return "";
  let s = repairLatexCorruption(String(raw));
  s = unescapeLiteralNewlines(s);
  s = s.replace(/\\begin\{array\}[\s\S]*?\\end\{array\}/g, (block) =>
    sanitizeLatexArrayEnv(block)
  );
  return s;
}

function autoBalanceDelimiters(latex: string): string {
  let res = latex;
  const leftMatches = res.match(/\\left\s*\\?[\{\[\(\.\|]/g) || [];
  const rightMatches = res.match(/\\right\s*\\?[\}\]\)\.\|]/g) || [];
  let diff = leftMatches.length - rightMatches.length;
  while (diff > 0) {
    res += "\\right.";
    diff--;
  }
  return res;
}

/** Làm sạch công thức trước khi đưa vào KaTeX. */
export function cleanMathFormula(rawMath: string): string {
  if (!rawMath) return "";
  let math = repairLatexCorruption(rawMath.trim());

  math = math.replace(/^(\$\$|\\\[|\\\(|\$)/, "");
  math = math.replace(/(\$\$|\\\]|\\\)|\$)$/, "");
  math = math.replace(
    /(\\end\{[a-zA-Z*]+\}|\\right\s*\\?[\}\]\)\.\|])\s*\$?\$?>?.*$/,
    "$1"
  );
  math = math.replace(/^<math>/i, "").replace(/<\/math>$/i, "");
  math = math.replace(/^<+/, "");
  math = math.replace(/\$?\$?>+$/, "");
  math = math.replace(/\$$/, "");
  math = math.replace(/(^|[^\\])\$/g, "$1");
  math = autoBalanceDelimiters(math);

  return math.trim();
}

/** Đóng dấu $ lẻ trong chuỗi đề / phương án. */
export function normalizeMathDelimiters(text: string): string {
  if (!text) return "";
  let res = text.trim();

  if (/^\$(?!\$)[^$]+$/.test(res)) {
    res = res + "$";
  }

  const dollars = res.match(/(?<!\\)\$/g) || [];
  if (dollars.length % 2 === 1) {
    res = res + "$";
  }

  return res;
}

/**
 * Làm sạch chuỗi field sau khi parse (content, options, ...).
 * Gồm repair corruption + cân bằng $ / \left\right + sanitize array.
 */
export function cleanLatexField(str: string): string {
  if (!str) return "";
  let res = preprocessLatexContent(str.trim());
  res = normalizeMathDelimiters(res);

  res = res.replace(
    /(\\end\{(?:tabular\*?|array|matrix|pmatrix|bmatrix|cases|aligned|align|gather)\})\s*\$?\$?>+/g,
    "$1"
  );

  const leftCount = (res.match(/\\left\s*\\?[\{\[\(\.\|]/g) || []).length;
  const rightCount = (res.match(/\\right\s*\\?[\}\]\)\.\|]/g) || []).length;
  let diff = leftCount - rightCount;
  while (diff > 0) {
    if (res.endsWith("$")) {
      res = res.slice(0, -1) + "\\right.$";
    } else {
      res = res + "\\right.";
    }
    diff--;
  }

  return res.trim();
}

/** Duyệt mọi string trong object Gemini đã parse và chạy cleanLatexField. */
export function deepCleanLatexFields<T>(value: T): T {
  if (typeof value === "string") {
    return cleanLatexField(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((v) => deepCleanLatexFields(v)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      // Không đụng id/type/points/box_2d/...
      if (
        typeof v === "string" &&
        /^(content|correct_answer|suggested_title|A|B|C|D|solution|answer)$/i.test(k)
      ) {
        out[k] = cleanLatexField(v);
      } else if (k === "options" || k === "sub_questions" || k === "questions") {
        out[k] = deepCleanLatexFields(v);
      } else if (typeof v === "object" && v !== null) {
        out[k] = deepCleanLatexFields(v);
      } else {
        out[k] = v;
      }
    }
    return out as T;
  }
  return value;
}
