/**
 * Smoke test parser + diff roster import (Phase 2)
 * npx tsx scripts/verify_roster_import.ts
 */
import * as XLSX from "xlsx";
import {
  buildRosterDiff,
  buildRosterTemplateWorkbook,
  inferClassFieldsFromHeader,
  parseRosterExcel,
  parseRosterTsv,
  parseScheduleBlob,
  pendingClassId,
  shortClassLabel,
  suggestClassMapping,
} from "../src/lib/roster-import-helpers";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
  console.log("OK:", msg);
}

function hasClass(keys: string[], short: string) {
  return keys.some(
    (k) => shortClassLabel(k) === short || k === short || k.includes(short)
  );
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
  hasClass(wide.detected_classes, "ĐẠI D1"),
  `class ĐẠI D1 (${wide.detected_classes.join(" | ")})`
);
assert(
  hasClass(wide.detected_classes, "HÌNH H1"),
  `class HÌNH H1 (${wide.detected_classes.join(" | ")})`
);
const d1Key = wide.detected_classes.find((k) =>
  shortClassLabel(k).includes("ĐẠI D1")
)!;
assert(
  !!wide.class_meta?.[d1Key]?.schedule_day?.includes("Thứ 4"),
  `meta day T4 (${wide.class_meta?.[d1Key]?.schedule_day})`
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
assert(!!map[d1Key], "mapped ĐẠI D1");
const h1Key = wide.detected_classes.find((k) =>
  shortClassLabel(k).includes("HÌNH H1")
)!;
assert(!!map[h1Key], "mapped HÌNH H1");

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
  hasClass(fromExcel.detected_classes, "ĐẠI D1"),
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

console.log("\n7. Nhiều thứ + hàng lịch riêng + khối");
const multi = parseRosterTsv(
  [
    "ĐẠI D1 • T4, T7 19H30–21H\t\tHÌNH H1 • T7, CN 7H30–9H\t",
    "Lịch: Thứ 4, Thứ 7 · 19:30–21:00\t\tLịch: Thứ 7, Chủ nhật · 07:30–09:00\t",
    "Khối 10 · Vừa\t\tKhối 11 · Khó\t",
    "3 học sinh\t\t2 học sinh\t",
    "MÃ HS\tHỌ VÀ TÊN\tMÃ HS\tHỌ VÀ TÊN",
    "K10-001\tNguyễn A\tK11-020\tLê C",
    "K10-002\tBùi Anh\tK11-021\tĐỗ Lan",
  ].join("\n")
);
assert(multi.format === "wide", "multi format wide");
assert(multi.rows.length === 4, `multi 4 rows (got ${multi.rows.length})`);
const mD1 = multi.detected_classes.find((k) =>
  shortClassLabel(k).includes("ĐẠI D1")
)!;
const mH1 = multi.detected_classes.find((k) =>
  shortClassLabel(k).includes("HÌNH H1")
)!;
const metaD1 = multi.class_meta?.[mD1];
assert(
  !!metaD1?.schedule_day &&
    metaD1.schedule_day.includes("Thứ 4") &&
    metaD1.schedule_day.includes("Thứ 7"),
  `multi days D1 (${metaD1?.schedule_day})`
);
assert(
  !!metaD1?.schedule_time?.includes("19:30"),
  `multi time D1 (${metaD1?.schedule_time})`
);
assert(metaD1?.grade === 10, `grade 10 from row (${metaD1?.grade})`);
assert(metaD1?.level === "vừa", `level vừa (${metaD1?.level})`);
const metaH1 = multi.class_meta?.[mH1];
assert(metaH1?.grade === 11, `grade 11 (${metaH1?.grade})`);
assert(metaH1?.level === "khó", `level khó (${metaH1?.level})`);
assert(
  !!metaH1?.schedule_day?.includes("Chủ nhật"),
  `CN in H1 (${metaH1?.schedule_day})`
);

const inferred = inferClassFieldsFromHeader(mD1, ["K10-001"], metaD1);
assert(
  !!inferred.schedule_day?.includes("Thứ 4") &&
    !!inferred.schedule_day?.includes("Thứ 7"),
  `infer multi days (${inferred.schedule_day})`
);
assert(inferred.level === "vừa", "infer level");

const blob = parseScheduleBlob("T3, T6 19H30–21H");
assert(
  blob.schedule_day === "Thứ 3, Thứ 6",
  `blob days (${blob.schedule_day})`
);

console.log("\n8. Template workbook có hàng lịch");
const twb = buildRosterTemplateWorkbook();
const tSheet = twb.Sheets["Danh_sach_ca"];
const tMatrix = XLSX.utils.sheet_to_json<string[]>(tSheet, {
  header: 1,
  defval: "",
  raw: false,
}) as string[][];
assert(tMatrix.length >= 6, `template rows >=6 (got ${tMatrix.length})`);
assert(
  /l[iíìỉĩị]ch/i.test(String(tMatrix[1]?.[0] || "")),
  `template schedule row (${tMatrix[1]?.[0]})`
);
const tParsed = parseRosterExcel(
  XLSX.write(twb, { type: "buffer", bookType: "xlsx" }) as Buffer
);
assert(tParsed.format === "wide", "template parses wide");
assert(tParsed.rows.length >= 7, `template students (got ${tParsed.rows.length})`);
const tKey = tParsed.detected_classes.find((k) =>
  shortClassLabel(k).includes("ĐẠI D1")
)!;
assert(
  !!tParsed.class_meta?.[tKey]?.schedule_day?.includes("Thứ 4"),
  `template meta (${tParsed.class_meta?.[tKey]?.schedule_day})`
);

console.log("\n9. Cùng mã HS → 1 tạo TK, xếp nhiều lớp (không theo tên)");
const multiClass = buildRosterDiff({
  rows: [
    {
      class_key: "ĐẠI D1",
      student_code: "K10-099",
      full_name: "Nguyễn Văn A",
      rowNumber: 1,
    },
    {
      class_key: "HÌNH H1",
      student_code: "k10-099", // cùng mã, khác hoa thường
      full_name: "NGUYEN VAN A", // khác tên — vẫn cùng người
      rowNumber: 2,
    },
    {
      class_key: "ĐẠI D2",
      student_code: "K10-100",
      full_name: "Trần B",
      rowNumber: 3,
    },
  ],
  classMapping: {
    "ĐẠI D1": pendingClassId("ĐẠI D1"),
    "HÌNH H1": pendingClassId("HÌNH H1"),
    "ĐẠI D2": "c-existing",
  },
  studentsByCode: new Map(),
  enrollments: new Set(),
});
const creates = multiClass.filter((d) => d.action === "create_and_enroll");
const enrolls = multiClass.filter((d) => d.action === "enroll_existing");
assert(creates.length === 2, `2 mã mới → 2 create (got ${creates.length})`);
assert(
  creates.filter((d) => d.student_code === "K10-099").length === 1,
  "K10-099 chỉ create 1 lần"
);
assert(
  enrolls.some((d) => d.student_code === "K10-099" && d.class_key === "HÌNH H1"),
  "K10-099 xếp thêm HÌNH H1"
);

const existingMap = new Map([
  [
    "K10-099",
    { id: "s99", full_name: "Nguyễn Văn A", student_code: "K10-099" },
  ],
]);
const reimport = buildRosterDiff({
  rows: [
    {
      class_key: "ĐẠI D1",
      student_code: "K10-099",
      full_name: "Tên Khác Trên Sheet",
      rowNumber: 1,
    },
    {
      class_key: "HÌNH H1",
      student_code: "K10-099",
      full_name: "Tên Khác Trên Sheet",
      rowNumber: 2,
    },
  ],
  classMapping: { "ĐẠI D1": "c1", "HÌNH H1": "c2" },
  studentsByCode: existingMap,
  enrollments: new Set(["c1:s99"]),
});
assert(
  reimport.every((d) => d.action !== "create_and_enroll"),
  "mã đã có → không tạo TK mới"
);
assert(
  reimport.some((d) => d.action === "already_enrolled" && d.class_key === "ĐẠI D1"),
  "đã có trong ĐẠI D1"
);
assert(
  reimport.some(
    (d) =>
      (d.action === "enroll_existing" || d.action === "rename_and_enroll") &&
      d.class_key === "HÌNH H1" &&
      d.existing_student_id === "s99"
  ),
  "cùng mã xếp thêm HÌNH H1 theo id sẵn có"
);

console.log("\nAll roster-import checks passed.\n");
