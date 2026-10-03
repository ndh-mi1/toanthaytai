import React, { useMemo } from "react";
import katex from "katex";
import {
  cleanMathFormula,
  normalizeMathDelimiters,
  preprocessLatexContent,
  sanitizeLatexArrayEnv,
} from "@/lib/latex-hygiene";

export interface MathTextProps {
  content: string | number | null | undefined;
  className?: string;
  as?: "span" | "div" | "p";
  inlineOnly?: boolean;
}

export interface TableData {
  colSpec?: string;
  rows: string[][];
}

interface TextToken {
  type: "text" | "math" | "table";
  value: string;
  tableData?: TableData;
  isBlock?: boolean;
}

// Danh sách các môi trường toán học chuẩn KaTeX (tabular không phải môi trường KaTeX)
const MATH_ENVIRONMENTS = [
  "array",
  "matrix",
  "pmatrix",
  "bmatrix",
  "Bmatrix",
  "vmatrix",
  "Vmatrix",
  "smallmatrix",
  "cases",
  "dcases",
  "rcases",
  "drcases",
  "aligned",
  "alignedat",
  "align",
  "align\\*",
  "gather",
  "gather\\*",
  "split",
  "equation",
  "equation\\*",
].join("|");

export { cleanMathFormula } from "@/lib/latex-hygiene";

/**
 * Phân tích cấu trúc bảng LaTeX tabular thành các ô và hàng
 */
function parseTabular(body: string, colSpec: string): TableData {
  const rawRows = body.split(/\\\\|\\cr/g);
  const rows: string[][] = [];

  for (const rawRow of rawRows) {
    const cleanRow = rawRow
      .replace(/\\(?:hline|cline\{[^}]*\}|toprule|midrule|bottomrule)/g, "")
      .trim();
    if (!cleanRow) continue;

    const cells = cleanRow.split("&").map((c) => c.trim());
    if (cells.length > 0 && cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  }

  return {
    colSpec: colSpec.trim(),
    rows,
  };
}

/**
 * Trích xuất toàn bộ các khối bảng (LaTeX tabular và Markdown table)
 */
function extractTableBlocks(text: string): {
  start: number;
  end: number;
  raw: string;
  tableData: TableData;
}[] {
  const blocks: {
    start: number;
    end: number;
    raw: string;
    tableData: TableData;
  }[] = [];

  const tabularRegex =
    /(?:\$\$|\\\[|\$)?\s*(?:\\begin\{center\}\s*)?\\begin\{tabular\*?\}\s*\{([^}]*)\}([\s\S]*?)\\end\{tabular\*?\}(?:\s*\\end\{center\})?\s*(?:\$\$|\\\]|\$)?/g;
  let match: RegExpExecArray | null;
  while ((match = tabularRegex.exec(text)) !== null) {
    blocks.push({
      start: match.index,
      end: match.index + match[0].length,
      raw: match[0],
      tableData: parseTabular(match[2], match[1]),
    });
  }

  const lines = text.split(/\r?\n/);
  let currentMdLines: string[] = [];
  let mdStartLine = -1;
  let lineOffset = 0;
  const lineOffsets: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    lineOffsets.push(lineOffset);
    lineOffset += lines[i].length + 1;
  }

  const flushMdTable = (endLineIdx: number) => {
    if (
      currentMdLines.length >= 2 &&
      currentMdLines.some((x) => /^\|(?:\s*:?-+:?\s*\|)+$/.test(x))
    ) {
      const startChar = lineOffsets[mdStartLine];
      const endChar = lineOffsets[endLineIdx] + lines[endLineIdx].length;
      const rows: string[][] = [];
      for (const mLine of currentMdLines) {
        if (/^\|(?:\s*:?-+:?\s*\|)+$/.test(mLine)) continue;
        const cells = mLine
          .slice(1, -1)
          .split("|")
          .map((c) => c.trim());
        if (cells.length > 0 && cells.some((c) => c.length > 0)) {
          rows.push(cells);
        }
      }
      if (rows.length > 0) {
        blocks.push({
          start: startChar,
          end: endChar,
          raw: text.slice(startChar, endChar),
          tableData: { rows },
        });
      }
    }
    currentMdLines = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (l.startsWith("|") && l.endsWith("|")) {
      if (currentMdLines.length === 0) {
        mdStartLine = i;
      }
      currentMdLines.push(l);
    } else if (currentMdLines.length > 0) {
      flushMdTable(i - 1);
    }
  }
  if (currentMdLines.length > 0) {
    flushMdTable(lines.length - 1);
  }

  blocks.sort((a, b) => a.start - b.start);
  const validBlocks: typeof blocks = [];
  let lastEnd = -1;
  for (const b of blocks) {
    if (b.start >= lastEnd) {
      validBlocks.push(b);
      lastEnd = b.end;
    }
  }
  return validBlocks;
}

/**
 * Phân tích chuỗi văn bản hỗn hợp (Tiếng Việt + Bảng biểu + Công thức Toán học KaTeX)
 */
function tokenizeContent(raw: string, inlineOnly: boolean): TextToken[] {
  if (!raw) return [];

  const preprocessed = preprocessLatexContent(raw);

  if (!inlineOnly) {
    const tableBlocks = extractTableBlocks(preprocessed);
    if (tableBlocks.length > 0) {
      const allTokens: TextToken[] = [];
      let lastPos = 0;

      for (const block of tableBlocks) {
        if (block.start > lastPos) {
          const nonTableChunk = preprocessed.slice(lastPos, block.start);
          allTokens.push(...tokenizeContent(nonTableChunk, inlineOnly));
        }
        allTokens.push({
          type: "table",
          value: block.raw,
          tableData: block.tableData,
          isBlock: true,
        });
        lastPos = block.end;
      }

      if (lastPos < preprocessed.length) {
        allTokens.push(...tokenizeContent(preprocessed.slice(lastPos), inlineOnly));
      }

      return allTokens;
    }
  }

  const cleanInput = preprocessed
    .replace(/\\begin\{center\}/gi, "")
    .replace(/\\end\{center\}/gi, "");

  const normalized = normalizeMathDelimiters(cleanInput);
  const trimmed = normalized.trim();

  const envPattern = `(?:\\\\left\\s*\\\\?[\\{\\[\\(\\.\\|]\\s*)?\\\\begin\\{(?:${MATH_ENVIRONMENTS})\\}[\\s\\S]+?\\\\end\\{(?:${MATH_ENVIRONMENTS})\\}(?:\\s*\\\\right\\s*\\\\?[\\}\\]\\)\\.\\|])?(?:\\$?>?)?`;

  const regex = new RegExp(
    `(\\$\\$[\\s\\S]+?\\$\\$|\\\\\\[[\\s\\S]+?\\\\\\]|${envPattern}|\\$(?!\\$)(?:[^$]|\\\\\\$)+?\\$|\\\\\\([\\s\\S]+?\\\\\\))`,
    "g"
  );

  const isPureLatex =
    !trimmed.includes("$") &&
    /^\\[a-zA-Z]+(\{[\s\S]+?\}|\[[\s\S]+?\])*[\s\S]*$/.test(trimmed) &&
    !new RegExp(`^${envPattern}$`).test(trimmed);

  regex.lastIndex = 0;

  if (isPureLatex) {
    return [{ type: "math", value: cleanMathFormula(trimmed), isBlock: !inlineOnly }];
  }

  const tokens: TextToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: "text",
        value: normalized.slice(lastIndex, match.index),
      });
    }

    const chunk = match[0];
    let isBlock = false;
    let math = "";

    if (chunk.startsWith("$$") && chunk.endsWith("$$")) {
      isBlock = !inlineOnly;
      math = chunk.slice(2, -2);
    } else if (chunk.startsWith("\\[") && chunk.endsWith("\\]")) {
      isBlock = !inlineOnly;
      math = chunk.slice(2, -2);
    } else if (chunk.startsWith("\\(") && chunk.endsWith("\\)")) {
      isBlock = false;
      math = chunk.slice(2, -2);
    } else if (
      new RegExp(`(?:\\\\left|\\\\begin\\{(?:${MATH_ENVIRONMENTS})\\})`).test(chunk)
    ) {
      isBlock = !inlineOnly;
      math = chunk;
    } else if (chunk.startsWith("$") && chunk.endsWith("$")) {
      isBlock = false;
      math = chunk.slice(1, -1);
      if (new RegExp(`\\\\begin\\{(?:${MATH_ENVIRONMENTS})\\}`).test(math)) {
        isBlock = !inlineOnly;
      }
    } else {
      math = chunk;
    }

    tokens.push({
      type: "math",
      value: cleanMathFormula(math),
      isBlock,
    });

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    tokens.push({
      type: "text",
      value: normalized.slice(lastIndex),
    });
  }

  return tokens;
}

function renderKatex(latex: string, displayMode: boolean): { html: string; isError: boolean } {
  const cleanedVal = cleanMathFormula(
    /\\begin\{array\}/.test(latex) ? sanitizeLatexArrayEnv(latex) : latex
  );

  try {
    return {
      html: katex.renderToString(cleanedVal, {
        displayMode,
        throwOnError: true,
        output: "html",
        strict: "ignore",
      }),
      isError: false,
    };
  } catch {
    try {
      const fallbackClean = cleanedVal
        .replace(/\$/g, "")
        .replace(/\\\\+$/, "")
        .trim();
      return {
        html: katex.renderToString(fallbackClean, {
          displayMode,
          throwOnError: true,
          output: "html",
          strict: "ignore",
        }),
        isError: false,
      };
    } catch {
      try {
        const html = katex.renderToString(cleanedVal, {
          displayMode,
          throwOnError: false,
          output: "html",
          strict: "ignore",
        });
        return { html, isError: html.includes("katex-error") };
      } catch {
        return { html: "", isError: true };
      }
    }
  }
}

/**
 * Component hiển thị văn bản kèm công thức toán học KaTeX và bảng biểu
 */
export const MathText: React.FC<MathTextProps> = ({
  content,
  className = "",
  as = "span",
  inlineOnly = false,
}) => {
  const textStr = content === null || content === undefined ? "" : String(content);

  const tokens = useMemo(() => {
    return tokenizeContent(textStr, inlineOnly);
  }, [textStr, inlineOnly]);

  if (!textStr) return null;

  const hasSpecial = tokens.some((t) => t.type === "math" || t.type === "table");
  if (!hasSpecial) {
    const Component = as;
    const plain = preprocessLatexContent(textStr);
    return (
      <Component
        className={className}
        style={{ whiteSpace: as === "span" ? undefined : "pre-wrap" }}
      >
        {plain}
      </Component>
    );
  }

  const hasBlockElement = tokens.some((t) => t.type === "table" || t.isBlock);
  const Component = (as === "span" || as === "p") && hasBlockElement ? "div" : as;

  const renderedElements = tokens.map((token, idx) => {
    if (token.type === "text") {
      return <React.Fragment key={idx}>{token.value}</React.Fragment>;
    }

    if (token.type === "table" && token.tableData) {
      return (
        <div key={idx} className="my-3 overflow-x-auto w-full max-w-full">
          <table className="border-collapse border border-ink/40 bg-paper-white mx-auto text-xs sm:text-sm font-sans shadow-2xs rounded">
            <tbody>
              {token.tableData.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={
                    rIdx === 0
                      ? "bg-paper-cream/90 font-semibold text-ink border-b border-ink/40"
                      : "border-b border-border-subtle/80 hover:bg-paper-cream/30"
                  }
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="border border-border-subtle px-3 py-1.5 text-center whitespace-nowrap"
                    >
                      <MathText content={cell} inlineOnly />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    const { html, isError } = renderKatex(token.value, !!token.isBlock);

    if (isError || !html) {
      return (
        <code
          key={idx}
          className="font-mono text-accent-orange text-xs bg-paper-cream px-1 py-0.5 rounded"
        >
          {token.value}
        </code>
      );
    }

    if (token.isBlock) {
      return (
        <div
          key={idx}
          className="my-2 overflow-x-auto py-1 text-center"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    return (
      <span
        key={idx}
        className="inline-math mx-0.5 align-baseline"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  });

  return <Component className={className}>{renderedElements}</Component>;
};

export default MathText;
