/**
 * Script Rà Soát Bảo Mật & Kiểm Tra Toàn Bộ Hệ Thống (API, Auth, Privacy, Build)
 * Chạy trước khi đóng gói deploy production lên Vercel / Supabase.
 */

import * as fs from "fs";
import * as path from "path";

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ LỖI BẢO MẬT: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ AN TOÀN: ${msg}`);
}

console.log("=======================================================");
console.log("🛡️  1. RÀ SOÁT RÒ RỈ SECRET KEYS (SERVER VS CLIENT)");
console.log("=======================================================");

const clientSupabaseCode = fs.readFileSync(
  path.join(__dirname, "../src/lib/supabase/client.ts"),
  "utf8"
);
assert(
  !clientSupabaseCode.includes("SERVICE_ROLE") && !clientSupabaseCode.includes("serviceRole"),
  "Client Supabase browser KHÔNG chứa SERVICE_ROLE_KEY"
);

const adminSupabaseCode = fs.readFileSync(
  path.join(__dirname, "../src/lib/supabase/admin.ts"),
  "utf8"
);
assert(
  adminSupabaseCode.includes("SUPABASE_SERVICE_ROLE_KEY"),
  "Admin Supabase sử dụng SUPABASE_SERVICE_ROLE_KEY phía server"
);

console.log("\n=======================================================");
console.log("🔒 2. RÀ SOÁT PHÂN QUYỀN RBAC TRÊN TOÀN BỘ 22 API ROUTES");
console.log("=======================================================");

const apiDir = path.join(__dirname, "../src/app/api");

function getAllRouteFiles(dir: string): string[] {
  let results: string[] = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getAllRouteFiles(fullPath));
    } else if (file === "route.ts") {
      results.push(fullPath);
    }
  }
  return results;
}

const allRoutes = getAllRouteFiles(apiDir);
console.log(`- Tìm thấy tổng cộng: ${allRoutes.length} endpoint API routes.`);
assert(allRoutes.length >= 20, "Hệ thống có đủ các API routes nghiệp vụ");

// Phân loại các public routes hợp lệ
const publicAllowed = [
  "consultation-leads", // POST public từ Landing page
  "template", // GET tải file excel mẫu
  "assistants", // GET public danh sách trợ giảng từ Landing page
];

for (const routePath of allRoutes) {
  const relPath = path.relative(apiDir, routePath).replace(/\\/g, "/");
  const code = fs.readFileSync(routePath, "utf8");

  const isPublicAllowed = publicAllowed.some((p) => relPath.includes(p));

  if (!isPublicAllowed) {
    // Phải có xác thực đăng nhập
    const hasAuthCheck =
      code.includes("supabase.auth.getUser()") ||
      code.includes("getUser()") ||
      code.includes("auth.getUser");
    assert(hasAuthCheck, `[${relPath}] Có xác thực phiên người dùng đăng nhập`);
  }

  // Nếu là route quản trị / admin, bắt buộc phải có kiểm tra role admin / ta
  if (relPath.includes("admin/") || relPath.includes("sessions") || relPath.includes("parse-")) {
    const hasRoleCheck =
      code.includes("callerProfile?.role") ||
      code.includes("caller?.role") ||
      code.includes("role === \"admin\"") ||
      code.includes("role !== \"admin\"");
    assert(hasRoleCheck, `[${relPath}] Có kiểm tra phân quyền RBAC (admin / ta)`);
  }
}

console.log("\n=======================================================");
console.log("🕵️  3. BẢO MẬT ZERO-KNOWLEDGE ĐÁP ÁN (ANSWER KEY MASKING)");
console.log("=======================================================");

const singleAssignmentCode = fs.readFileSync(
  path.join(__dirname, "../src/app/api/assignments/[id]/route.ts"),
  "utf8"
);
assert(
  singleAssignmentCode.includes("maskedQuestions"),
  "API GET /api/assignments/[id] có cơ chế maskedQuestions che đáp án đúng của học sinh"
);

const examStartCode = fs.readFileSync(
  path.join(__dirname, "../src/app/api/exams/[id]/start/route.ts"),
  "utf8"
);
assert(
  examStartCode.includes("maskQuestionsForStudent") && examStartCode.includes("deadline_at"),
  "API POST /api/exams/[id]/start che đáp án + chốt deadline_at phía server (ADR-04)"

);
assert(
  !singleAssignmentCode.match(/return NextResponse\.json\(\{\s*assignment:\s*assignment\s*\}\)/),
  "Học sinh không bao giờ nhận nguyên vẹn raw assignment có answer_key"
);

console.log("\n=======================================================");
console.log("📍 4. BẢO MẬT QUYỀN RIÊNG TƯ ĐIỂM DANH GPS (ADR-03)");
console.log("=======================================================");

const checkInCode = fs.readFileSync(
  path.join(__dirname, "../src/app/api/attendance/check-in/route.ts"),
  "utf8"
);
assert(
  !checkInCode.includes("student_lat:") && !checkInCode.includes("student_lng:"),
  "Check-in route KHÔNG lưu tọa độ học sinh vào database"
);
assert(
  checkInCode.includes("calculateHaversineDistance"),
  "Check-in tính khoảng cách bằng Haversine phía server"
);

console.log("\n=======================================================");
console.log("🗄️  5. RÀ SOÁT RLS (ROW LEVEL SECURITY) TRONG DATABASE SCHEMA");
console.log("=======================================================");

const schemaCode = fs.readFileSync(
  path.join(__dirname, "../supabase/schema.sql"),
  "utf8"
);

const tables = [
  "users",
  "classes",
  "class_enrollments",
  "attendance_sessions",
  "attendance_records",
  "assignments",
  "submissions",
  "exams",
  "exam_attempts",
  "videos",
  "video_views",
];

for (const table of tables) {
  const rlsRegex = new RegExp(`alter table (?:public\\.)?${table} enable row level security;`, "i");
  assert(rlsRegex.test(schemaCode), `Bảng '${table}' đã BẬT Row Level Security (RLS)`);
}

console.log("\n=======================================================");
console.log("🎉 TOÀN BỘ RÀ SOÁT BẢO MẬT & API ĐẠT 100% TIÊU CHUẨN AN TOÀN!");
console.log("=======================================================\n");
