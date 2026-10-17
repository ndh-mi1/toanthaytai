/**
 * Smoke test parser + diff roster import (Phase 2)
 * npx tsx scripts/verify_roster_import.ts
 */
import * as XLSX from "xlsx";
import {
  buildRosterDiff,
  inferClassFieldsFromHeader,
  parseRosterExcel,
  parseRosterTsv,
  pendingClassId,
  shortClassLabel,
  suggestClassMapping,
} from "../src/lib/roster-import-helpers";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
  console.log("OK:", msg);
}

console.log("\n1. Wide TSV (Sheet thầy — có hàng sĩ số)");
const wide = parseRosterTsv(
  [
    "ĐẠI D1 • T4 19H30–21H\t\tĐẠI D2 • T6 19H30–21H\t\tHÌNH H1 • T7\t",
    "57 học sinh\t\t44 học sinh\t\t48 học sinh\t",
    "MÃ HS\tHỌ VÀ TÊN\tMÃ HS\tHỌ VÀ TÊN\tMÃ HS\tHỌ VÀ TÊN",
    "K10-002\tTrần Nguyễn Gia An\tK10-010\tNguyễn B\tK10-020\tLê C",
    "K10-003\tBùi Ngọc Phan Anh\tK10-011\tTrần D\t\t",
  ].join("\n")
);
assert(wide.format === "wide", `format wide (got ${wide.format})`);
assert(wide.rows.length === 5, `5 student-slots (got ${wide.rows.length})`);
assert(
  wide.detected_classes.includes("ĐẠI D1"),
  `class ĐẠI D1 (${wide.detected_classes.join(" | ")})`
);
assert(
  wide.detected_classes.includes("HÌNH H1"),
  `class HÌNH H1 (${wide.detected_classes.join(" | ")})`
);

console.log("\n2. Wide không hàng sĩ số (vẫn OK)");
const wide2 = parseRosterTsv(
  [
    "ĐẠI D1\t\tHÌNH H1\t",
    "MÃ HS\tHỌ VÀ TÊN\tMÃ HS\tHỌ VÀ TÊN",
    "K18-001\tNguyễn Văn A\tK18-010\tTrần Thị B",
  ].join("\n")
);
assert(wide2.rows.length === 2, `2 rows (got ${wide2.rows.length})`);

console.log("\n3. Long TSV");
const long = parseRosterTsv(
  ["Lớp\tMã HS\tHọ và tên", "Đại D1\tK18-001\tNguyễn A", "Hình H1\tK18-010\tTrần B"].join(
    "\n"
  )
);
assert(long.format === "long", `format long (got ${long.format})`);
assert(long.rows.length === 2, `2 rows (got ${long.rows.length})`);

console.log("\n4. suggestClassMapping + shortClassLabel");
assert(shortClassLabel("ĐẠI D1 • T4 19H30–21H") === "ĐẠI D1", "short label");
const classes = [
  { id: "c1", name: "Đại D1 · T4" },
  { id: "c2", name: "Hình H1" },
];
const map = suggestClassMapping(wide.detected_classes, classes);
assert(!!map["ĐẠI D1"], "mapped ĐẠI D1");
assert(!!map["HÌNH H1"], "mapped HÌNH H1");

const studentsByCode = new Map([
  [
    "K10-002",
    { id: "s1", full_name: "Trần Nguyễn Gia An", student_code: "K10-002" },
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

console.log("\n5. Excel sheet tên Sheet1 (không nhầm class_key = Sheet1)");
const wb = XLSX.utils.book_new();
const aoa = [
  ["ĐẠI D1 • T4", "", "ĐẠI D2 • T6", "", "HÌNH H1", ""],
  ["57 học sinh", "", "44 học sinh", "", "48 học sinh", ""],
  ["MÃ HS", "HỌ VÀ TÊN", "MÃ HS", "HỌ VÀ TÊN", "MÃ HS", "HỌ VÀ TÊN"],
  ["K10-001", "Nguyễn A", "K10-010", "Trần B", "K10-020", "Lê C"],
  ["K10-002", "Bùi Anh", "K10-011", "Hoàng", "", ""],
];
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "Sheet1");
const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
const fromExcel = parseRosterExcel(buf);
assert(fromExcel.format === "wide", `excel format wide (got ${fromExcel.format})`);
assert(
  !fromExcel.detected_classes.includes("Sheet1"),
  `not Sheet1 (${fromExcel.detected_classes.join("|")})`
);
assert(
  fromExcel.detected_classes.includes("ĐẠI D1"),
  `excel has ĐẠI D1 (${fromExcel.detected_classes.join("|")})`
);
assert(fromExcel.rows.length >= 4, `excel rows >=4 (got ${fromExcel.rows.length})`);

console.log("\n6. inferClassFields + pending auto-create diff");
const meta = inferClassFieldsFromHeader("ĐẠI D1 • T4 19H30–21H", [
  "K10-001",
  "K10-002",
]);
assert(meta.name === "ĐẠI D1", `name ĐẠI D1 (got ${meta.name})`);
assert(meta.grade === 10, `grade 10 (got ${meta.grade})`);
assert(meta.schedule_day === "Thứ 4", `day T4 (got ${meta.schedule_day})`);
assert(
  !!meta.schedule_time && meta.schedule_time.includes("19:30"),
  `time ${meta.schedule_time}`
);
const autoMap: Record<string, string> = {};
for (const k of wide.detected_classes) autoMap[k] = pendingClassId(k);
const autoDiff = buildRosterDiff({
  rows: wide.rows,
  classMapping: autoMap,
  studentsByCode: new Map(),
  enrollments: new Set(),
});
assert(
  autoDiff.every((d) => d.action === "create_and_enroll"),
  "pending → create_and_enroll"
);
assert(
  autoDiff.every((d) => d.will_create_class),
  "will_create_class flag"
);

console.log("\nAll roster-import checks passed.\n");
