/**
 * Test hygiene LaTeX — chạy: npx tsx scripts/test-latex-hygiene.ts
 */
import katex from "katex";
import {
  protectLatexEscapesInJson,
  repairLatexCorruption,
  cleanLatexField,
  preprocessLatexContent,
  deepCleanLatexFields,
} from "../src/lib/latex-hygiene";

let failed = 0;

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error("FAIL:", msg);
    failed++;
  } else {
    console.log("OK:", msg);
  }
}

function renderOk(latex: string, label: string) {
  try {
    katex.renderToString(latex, {
      displayMode: true,
      throwOnError: true,
      strict: "ignore",
      output: "html",
    });
    console.log("OK:", label);
  } catch (e: any) {
    console.error("FAIL:", label, e.message);
    failed++;
  }
}

// --- protectLatexEscapesInJson ---
{
  const under2 = '{"content":"x \\text{A} y \\frac{1}{2} z \\ne 0"}';
  const protected2 = protectLatexEscapesInJson(under2);
  const parsed2 = JSON.parse(protected2);
  assert(parsed2.content.includes("\\text{A}"), "protect \\text");
  assert(parsed2.content.includes("\\frac{1}{2}"), "protect \\frac");
  assert(parsed2.content.includes("\\ne 0"), "protect \\ne");
  assert(!parsed2.content.includes("\t"), "protect: no TAB left");
  assert(!parsed2.content.includes("\f"), "protect: no form-feed");
}

// Unprotected parse would corrupt
{
  const under = '{"content":"x \\text{A}"}';
  let corrupted = false;
  try {
    const bad = JSON.parse(under);
    corrupted = bad.content.includes("\t") || !bad.content.includes("\\text");
  } catch {
    corrupted = true;
  }
  assert(corrupted, "unprotected \\text is corrupted by JSON.parse");
}

// --- repairLatexCorruption (post-parse safety net) ---
{
  const tabBroken =
    "\\begin{array}{|c|c|c|c|c|c|} " +
    "\t" +
    "ext{Thời gian (giờ)} & [0; 2) & [2; 4) & [4; 6) & [6; 8) & [8; 10) \\\\ " +
    "\t" +
    "ext{Số học sinh} & 5 & 9 & 12 & 10 & 4 \\\\ " +
    "ext{end{array}}";
  const fixed = repairLatexCorruption(tabBroken);
  assert(fixed.includes("\\text{Thời gian (giờ)}"), "repair tab \\text");
  assert(fixed.includes("\\end{array}"), "repair ext{end{array}}");
  assert(!fixed.includes("ext{end"), "no leftover ext{end");
  const m = fixed.match(/\\begin\{array\}[\s\S]*?\\end\{array\}/);
  assert(!!m, "array block extracted");
  if (m) renderOk(m[0], "katex tab-broken stats table");
}

{
  const spaceBroken =
    "\\begin{array}{|c|c|} \\ ext{A} & 1 \\\\ \\ ext{B} & 2 \\\\ \\ ext{end{array}}";
  const fixed = repairLatexCorruption(spaceBroken);
  assert(fixed.includes("\\text{A}"), "repair \\ ext");
  assert(fixed.includes("\\end{array}"), "repair \\ ext{end}");
  assert(!/\\ext|\\ ext/.test(fixed), "no broken ext left");
  const m = fixed.match(/\\begin\{array\}[\s\S]*?\\end\{array\}/);
  if (m) renderOk(m[0], "katex space-broken array");
}

{
  const fracBroken = "y = " + "\f" + "rac{1}{2}";
  assert(repairLatexCorruption(fracBroken).includes("\\frac{1}{2}"), "repair form-feed \\frac");
}

{
  const neBroken = "$x " + "\n" + "e 1$";
  assert(repairLatexCorruption(neBroken).includes("\\ne 1"), "repair newline \\ne");
}

// --- cleanLatexField / preprocess ---
{
  const content =
    "Khảo sát: \\begin{array}{|c|c|} \\ ext{A} & 1 \\\\ \\ ext{B} & 2 \\\\ \\ ext{end{array}} Trung vị";
  const cleaned = cleanLatexField(content);
  assert(cleaned.includes("\\text{A}"), "cleanLatexField text");
  assert(cleaned.includes("\\end{array}"), "cleanLatexField end");
  const pre = preprocessLatexContent(content);
  const m = pre.match(/\\begin\{array\}[\s\S]*?\\end\{array\}/);
  if (m) renderOk(m[0], "katex cleanLatexField array");
}

// --- deepCleanLatexFields ---
{
  const obj = deepCleanLatexFields({
    suggested_title: "Đề",
    questions: [
      {
        id: 1,
        content: "Cho " + "\t" + "ext{ABC}",
        options: {
          A: "$" + "\f" + "rac{1}{2}$",
          B: "2",
        },
        points: 0.25,
      },
    ],
  });
  assert(obj.questions[0].content.includes("\\text{ABC}"), "deepClean content");
  assert(obj.questions[0].options.A.includes("\\frac{1}{2}"), "deepClean options");
  assert(obj.questions[0].points === 0.25, "deepClean keeps points");
}

// --- BBT-style array ---
{
  const bbt =
    "$$\\begin{array}{c|ccccc} x & -\\infty & & x_0 & & +\\infty \\\\ \\hline y' & & + & 0 & - & \\\\ \\hline y & & \\nearrow & y_0 & \\searrow & \\end{array}$$";
  const cleaned = cleanLatexField(bbt);
  const inner = cleaned.replace(/^\$\$/, "").replace(/\$\$$/, "");
  renderOk(inner.includes("\\begin") ? inner.match(/\\begin\{array\}[\s\S]*\\end\{array\}/)![0] : cleaned, "katex BBT");
}

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nALL PASS");
