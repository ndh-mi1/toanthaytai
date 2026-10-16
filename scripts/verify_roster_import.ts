/**
 * Smoke test parser + diff roster import (Phase 2)
 * npx tsx scripts/verify_roster_import.ts
 */
import {
  buildRosterDiff,
  parseRosterTsv,
  suggestClassMapping,
} from "../src/lib/roster-import-helpers";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
  console.log("OK:", msg);
}

console.log("\n1. Wide TSV (Sheet thầy)");
const wide = parseRosterTsv(
  [
    "ĐẠI D1\t\tHÌNH H1\t",
    "MÃ HS\tHỌ VÀ TÊN\tMÃ HS\tHỌ VÀ TÊN",
    "K18-001\tNguyễn Văn A\tK18-010\tTrần Thị B",
    "K18-002\tLê Văn C\t\t",
  ].join("\n")
);
assert(wide.format === "wide", `format wide (got ${wide.format})`);
assert(wide.rows.length === 3, `3 rows (got ${wide.rows.length})`);
assert(
  wide.detected_classes.length >= 2,
  `≥2 classes (got ${wide.detected_classes.join(",")})`
);

console.log("\n2. Long TSV");
const long = parseRosterTsv(
  ["Lớp\tMã HS\tHọ và tên", "Đại D1\tK18-001\tNguyễn A", "Hình H1\tK18-010\tTrần B"].join(
    "\n"
  )
);
assert(long.format === "long", `format long (got ${long.format})`);
assert(long.rows.length === 2, `2 rows (got ${long.rows.length})`);

console.log("\n3. suggestClassMapping + diff");
const classes = [
  { id: "c1", name: "Đại D1 · T4" },
  { id: "c2", name: "Hình H1" },
];
const map = suggestClassMapping(wide.detected_classes, classes);
const studentsByCode = new Map([
  [
    "K18-001",
    { id: "s1", full_name: "Nguyễn Văn A", student_code: "K18-001" },
  ],
]);
const enrollments = new Set(["c1:s1"]);
const diff = buildRosterDiff({
  rows: wide.rows,
  classMapping: map,
  studentsByCode,
  enrollments,
});
assert(diff.some((d) => d.action === "already_enrolled"), "has already_enrolled");
assert(diff.some((d) => d.action === "create_and_enroll"), "has create_and_enroll");

console.log("\nAll roster-import checks passed.\n");
