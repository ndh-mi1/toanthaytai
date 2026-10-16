/**
 * Kiểm thử unit Kho Video (Tuần 7 — ADR-34)
 */
import {
  extractYoutubeId,
  parseVideoImportTsv,
  toEmbedUrl,
  toThumbnailUrl,
  toWatchUrl,
} from "../src/lib/video-helpers";

let passed = 0;
let failed = 0;

function assert(cond: boolean, name: string, detail?: string) {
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

console.log("\n3. parseVideoImportTsv");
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

console.log("\n4. Empty / header only");
const empty = parseVideoImportTsv("title\tyoutube_url\n");
assert(empty.rows.length === 0, "no data rows");

console.log(`\n=== Kết quả: ${passed} PASS · ${failed} FAIL ===\n`);
process.exit(failed > 0 ? 1 : 0);
