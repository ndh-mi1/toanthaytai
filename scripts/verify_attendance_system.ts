/**
 * Kiểm thử tính đúng đắn của Phân hệ Điểm danh GPS (Tuần 3)
 * Tuân thủ ADR-02, ADR-03, ADR-14:
 * 1. Thuật toán Haversine: Khoảng cách chính xác (R = 6371e3 m).
 * 2. Ngưỡng bán kính: 200m (dưới 200m -> present, trên 200m -> out_of_range).
 * 3. Thời hạn phiên: 30 phút (expires_at = opened_at + 30m).
 * 4. Quyền riêng tư (ADR-03): Tuyệt đối không lưu student_lat / student_lng trong database schema.
 */

import {
  calculateHaversineDistance,
  formatDistance,
  getSessionRemainingTime,
  isSessionActive,
} from "../src/lib/attendance-helpers";
import * as fs from "fs";
import * as path from "path";

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${msg}`);
}

console.log("=== 1. KIỂM THỬ THUẬT TOÁN HAVERSINE & BÁN KÍNH 200M (ADR-02) ===");
// Tọa độ phòng học mẫu tại Hà Nội: 21.028511, 105.854444 (Khu vực Hoàn Kiếm)
const classroomLat = 21.028511;
const classroomLng = 105.854444;

// Điểm A: Rất gần phòng học (~45 mét)
const studentALat = 21.028800;
const studentALng = 105.854700;
const distA = calculateHaversineDistance(classroomLat, classroomLng, studentALat, studentALng);
console.log(`- Khoảng cách Học sinh A: ${Math.round(distA)}m`);
assert(distA < 200, `Học sinh A nằm trong bán kính 200m (thực tế: ${Math.round(distA)}m)`);
assert(formatDistance(distA) === `${Math.round(distA)}m`, "formatDistance trả về đúng định dạng 'Xm'");

// Điểm B: Ngay sát ranh giới 200m (~190 mét)
const studentBLat = 21.029800;
const studentBLng = 105.855600;
const distB = calculateHaversineDistance(classroomLat, classroomLng, studentBLat, studentBLng);
console.log(`- Khoảng cách Học sinh B: ${Math.round(distB)}m`);
assert(distB < 200, `Học sinh B hợp lệ < 200m (thực tế: ${Math.round(distB)}m)`);

// Điểm C: Ngoài bán kính (~350 mét)
const studentCLat = 21.031000;
const studentCLng = 105.857000;
const distC = calculateHaversineDistance(classroomLat, classroomLng, studentCLat, studentCLng);
console.log(`- Khoảng cách Học sinh C: ${Math.round(distC)}m`);
assert(distC > 200, `Học sinh C vượt quá bán kính 200m (thực tế: ${Math.round(distC)}m)`);

console.log("\n=== 2. KIỂM THỬ THỜI HẠN PHIÊN 30 PHÚT (ADR-02) ===");
const now = new Date();
const expiresFuture = new Date(now.getTime() + 25 * 60 * 1000).toISOString(); // Còn 25 phút
const expiresPast = new Date(now.getTime() - 5 * 60 * 1000).toISOString(); // Đã hết hạn 5 phút trước

assert(isSessionActive(expiresFuture) === true, "Phiên còn 25 phút phải là active");
assert(isSessionActive(expiresPast) === false, "Phiên hết hạn phải là inactive");

const remaining = getSessionRemainingTime(expiresFuture);
assert(!remaining.isExpired, "Remaining time không đánh dấu expired");
assert(remaining.minutes === 24 || remaining.minutes === 25, `Phút còn lại nằm trong khoảng 24-25 phút (thực tế: ${remaining.minutes})`);
console.log(`- Hiển thị đếm ngược: ${remaining.displayText}`);

console.log("\n=== 3. KIỂM THỬ BẢO VỆ QUYỀN RIÊNG TƯ (ADR-03) ===");
// Kiểm tra mã nguồn endpoint check-in và database migration
const checkInRouteCode = fs.readFileSync(
  path.join(__dirname, "../src/app/api/attendance/check-in/route.ts"),
  "utf8"
);

// Verify check-in route does NOT save student coordinates into attendance_records insert
assert(
  !checkInRouteCode.includes("student_lat:") && !checkInRouteCode.includes("student_lng:"),
  "Endpoint POST /api/attendance/check-in không bao giờ chèn student_lat / student_lng vào DB"
);
assert(
  checkInRouteCode.includes("distance_m: distanceM"),
  "Endpoint chỉ lưu distance_m đã làm tròn theo mét"
);
assert(
  checkInRouteCode.includes("status: status"),
  "Endpoint lưu status (present | out_of_range | expired)"
);

// Verify attendance_records table schema in supabase/schema.sql
const schemaSql = fs.readFileSync(
  path.join(__dirname, "../supabase/schema.sql"),
  "utf8"
);
const attendanceRecordsDef = schemaSql.match(
  /create table if not exists (?:public\.)?attendance_records \([\s\S]*?\);/
);
assert(Boolean(attendanceRecordsDef), "Tìm thấy định nghĩa bảng attendance_records trong schema");

if (attendanceRecordsDef) {
  const tableDef = attendanceRecordsDef[0];
  assert(!tableDef.includes("lat ") && !tableDef.includes("lng "), "Bảng attendance_records không có cột lat/lng (ADR-03)");
  assert(tableDef.includes("distance_m"), "Bảng attendance_records có cột distance_m");
  assert(tableDef.includes("unique(session_id, student_id)"), "Bảng attendance_records có unique (session_id, student_id) chống spam");
}

console.log("\n=======================================================");
console.log("🎉 TOÀN BỘ BỘ KIỂM THỬ TUẦN 3 (ĐIỂM DANH GPS) ĐÃ ĐẠT 100% PASS!");
console.log("=======================================================\n");
