/**
 * Xóa data các phần Soon (Lớp / Bài tập / Kiểm tra / Điểm danh / Đăng ký tư vấn).
 * Không đụng videos / video_views / video_comments / users.
 * Chạy: node scripts/wipe-soon-domain-data.mjs
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  console.error("Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/** Thứ tự: bảng con trước, bảng cha sau */
const TABLES = [
  "attendance_records",
  "attendance_sessions",
  "submissions",
  "assignments",
  "exam_attempts",
  "exams",
  "class_enrollments",
  "classes",
  "consultation_leads",
];

async function wipeTable(name) {
  // Đếm trước
  const { count: before } = await admin
    .from(name)
    .select("*", { count: "exact", head: true });

  // Xóa hết (neq id null = mọi row; một số bảng dùng uuid)
  const { error } = await admin.from(name).delete().neq("id", "00000000-0000-0000-0000-000000000000");
  if (error) {
    // fallback: thử filter luôn-true khác
    const { error: err2 } = await admin.from(name).delete().gte("created_at", "1970-01-01");
    if (err2) throw new Error(`${name}: ${error.message} / ${err2.message}`);
  }

  const { count: after } = await admin
    .from(name)
    .select("*", { count: "exact", head: true });

  console.log(`[ok] ${name}: ${before ?? "?"} → ${after ?? "?"}`);
}

async function main() {
  console.log("=== Xóa data Lớp / Bài tập / Kiểm tra / Điểm danh / Leads ===\n");
  for (const t of TABLES) {
    try {
      await wipeTable(t);
    } catch (err) {
      console.error(`[X] ${t}:`, err.message || err);
    }
  }
  console.log("\n=== Xong (giữ nguyên videos + 2 tài khoản) ===");
}

main();
