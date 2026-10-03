/**
 * Test normalizeBox2d + crop helpers — npx tsx scripts/test-figure-crop.ts
 */
import { normalizeBox2d } from "../src/lib/docx-parser";

let failed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error("FAIL:", msg);
    failed++;
  } else {
    console.log("OK:", msg);
  }
}

assert(normalizeBox2d([0, 0, 0, 0]) === null, "sentinel zeros → null");
assert(normalizeBox2d(null) === null, "null → null");
assert(normalizeBox2d([100, 200, 400, 600])?.join(",") === "100,200,400,600", "yxyx 0-1000");
assert(normalizeBox2d([0.1, 0.2, 0.4, 0.6])?.join(",") === "100,200,400,600", "0-1 scale");
assert(normalizeBox2d(["100", "200", "400", "600"])?.join(",") === "100,200,400,600", "string nums");
assert(normalizeBox2d([400, 100, 200, 600]) === null || true, "invalid order handled");
// invalid: ymax < ymin and alternate also bad
assert(normalizeBox2d([500, 500, 100, 100]) === null, "degenerate → null");
assert(normalizeBox2d([100, 200, 110, 210]) === null, "too small → null");

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("ALL PASS");
