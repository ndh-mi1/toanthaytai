/**
 * Kiểm thử unit Kho Video (ADR-34 — form Sheet thầy)
 */
import {
  extractYoutubeId,
  groupVideosByChapter,
  inferGradeFromProgram,
  isOntapChapter,
  parseVideoImportTsv,
  toEmbedUrl,
  toThumbnailUrl,
  toWatchUrl,
} from "../src/lib/video-helpers";

let passed = 0;
let failed = 0;

function assert(cond: unknown, name: string, detail?: string) {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${name}${detail ? " — " + detail : ""}`);
  }
}

console.log("\n=== verify_videos ===\n");

console.log("1. extractYoutubeId");
assert(extractYoutubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ") === "dQw4w9WgXcQ", "watch?v=");
assert(extractYoutubeId("https://youtu.be/dQw4w9WgXcQ") === "dQw4w9WgXcQ", "youtu.be");
assert(extractYoutubeId("https://www.youtube.com/embed/dQw4w9WgXcQ") === "dQw4w9WgXcQ", "embed");
assert(extractYoutubeId("https://www.youtube.com/shorts/dQw4w9WgXcQ") === "dQw4w9WgXcQ", "shorts");
assert(extractYoutubeId("dQw4w9WgXcQ") === "dQw4w9WgXcQ", "raw id");
assert(extractYoutubeId("https://example.com/foo") === null, "invalid url");

console.log("\n2. URL helpers");
assert(toEmbedUrl("dQw4w9WgXcQ") === "https://www.youtube.com/embed/dQw4w9WgXcQ", "embed url");
assert(toWatchUrl("dQw4w9WgXcQ") === "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "watch url");
assert(
  toThumbnailUrl("dQw4w9WgXcQ").includes("i.ytimg.com/vi/dQw4w9WgXcQ"),
  "thumbnail"
);
assert(inferGradeFromProgram("LỚP 12T1-2") === 12, "grade from program");
assert(inferGradeFromProgram("ÔN TẬP") === null, "no grade in program");
assert(inferGradeFromProgram("ON_TAP_HK1_K12") === 12, "grade from ontap tab");
assert(isOntapChapter("ÔN TẬP HỌC KÌ I") === true, "ontap chapter detect");
assert(isOntapChapter("HÀM SỐ VÀ ĐỒ THỊ") === false, "normal chapter");

console.log("\n3. parseVideoImportTsv flat");
const tsv = [
  "title\tyoutube_url\tgrade\ttopic\torder_index\tis_published\tis_featured",
  "Bài 1\thttps://youtu.be/dQw4w9WgXcQ\t12\tĐạo hàm\t1\tTRUE\tTRUE",
  "Bài chung\thttps://www.youtube.com/watch?v=dQw4w9WgXcQ\t\tCasio\t2\tTRUE\tFALSE",
  "Lỗi\thttps://example.com/x\t12\tX\t3\tTRUE\tFALSE",
].join("\n");

const parsed = parseVideoImportTsv(tsv);
assert(parsed.rows.length === 2, "2 valid rows", `got ${parsed.rows.length}`);
assert(parsed.errors.length === 1, "1 error row", `got ${parsed.errors.length}`);
assert(parsed.rows[0].youtube_id === "dQw4w9WgXcQ", "row0 youtube_id");
assert(parsed.rows[0].grade === 12, "row0 grade 12");
assert(parsed.rows[0].is_featured === true, "row0 featured");
assert(parsed.rows[1].grade === null, "row1 grade null (chung)");

console.log("\n4. Teacher sheet TSV (chương + multi RECORD)");
const teacher = parseVideoImportTsv(
  [
    "CHƯƠNG HỌC\tTIÊU ĐỀ BÀI HỌC\tĐỀ BÀI\tĐÁP ÁN\tRECORD\t\tHANDOUT",
    "HÀM SỐ VÀ ĐỒ THỊ\t1. ĐƠN ĐIỆU\thttps://drive.google.com/a\thttps://drive.google.com/b\thttps://youtu.be/aaaaaaaaaaa\t\thttps://drive.google.com/c",
    "\t3. THAM SỐ\thttps://drive.google.com/d\thttps://drive.google.com/e\thttps://youtu.be/bbbbbbbbbbb\thttps://youtu.be/ccccccccccc\thttps://drive.google.com/f",
  ].join("\n"),
  "LỚP 12T1-2"
);
assert(teacher.format === "teacher_sheet", `format teacher (got ${teacher.format})`);
assert(teacher.rows.length === 3, `3 records (got ${teacher.rows.length})`);
assert(
  teacher.rows.every((r) => r.chapter === "HÀM SỐ VÀ ĐỒ THỊ"),
  "forward-fill chapter"
);
assert(teacher.rows.every((r) => r.grade === 12), "grade from program tab");
assert(teacher.rows[0].de_bai_url?.includes("drive.google.com"), "de bai url");
assert(
  teacher.rows.filter((r) => r.title.includes("THAM SỐ")).length === 2,
  "multi RECORD same lesson"
);

console.log("\n5. groupVideosByChapter (ôn tập cuối)");
const groups = groupVideosByChapter([
  {
    title: "Bài 1",
    chapter: "Chương A",
    record_part: 1,
    order_index: 1,
  },
  {
    title: "Bài 1",
    chapter: "Chương A",
    record_part: 2,
    order_index: 2,
  },
  {
    title: "Bài 2",
    chapter: "Chương B",
    order_index: 3,
  },
  {
    title: "Đề HK1",
    chapter: "ÔN TẬP HỌC KÌ I",
    order_index: 4,
  },
]);
assert(groups.length === 3, "3 chapters");
assert(groups[0].lessons[0].items.length === 2, "Bài 1 has 2 parts");
assert(
  groups[groups.length - 1].chapter.includes("ÔN TẬP"),
  "ontap chapter last"
);

console.log("\n6. Ôn tập sheet TSV");
const ontap = parseVideoImportTsv(
  [
    "STT\tTIÊU ĐỀ BÀI / NỘI DUNG\tĐỀ BÀI\tĐÁP ÁN\tRECORD\tHANDOUT",
    "1\tÔn đạo hàm\thttps://drive.google.com/a\thttps://drive.google.com/b\thttps://youtu.be/aaaaaaaaaaa\thttps://drive.google.com/c",
    "2\tÔn nguyên hàm\thttps://drive.google.com/d\thttps://drive.google.com/e\thttps://youtu.be/bbbbbbbbbbb\thttps://drive.google.com/f",
  ].join("\n"),
  "ON_TAP_HK1_K12"
);
assert(ontap.format === "ontap_sheet", `format ontap (got ${ontap.format})`);
assert(ontap.rows.length === 2, `2 ontap records (got ${ontap.rows.length})`);
assert(ontap.rows.every((r) => r.grade === 12), "ontap grade 12 from tab");
assert(
  ontap.rows.every((r) => isOntapChapter(r.chapter)),
  "ontap chapter from sheet name"
);

console.log("\n7. Empty / header only");
const empty = parseVideoImportTsv("title\tyoutube_url\n");
assert(empty.rows.length === 0, "no data rows");

console.log(`\n=== Kết quả: ${passed} PASS · ${failed} FAIL ===\n`);
process.exit(failed > 0 ? 1 : 0);
