/**
 * Đổi lớp + mã HS 11T4 → 12T4, cập nhật file bàn giao.
 * node scripts/rename-11t4-to-12t4.mjs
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

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function main() {
  const { data: klass, error } = await admin
    .from("classes")
    .select("id, name, grade")
    .ilike("name", "%11T4%")
    .maybeSingle();
  if (error) throw error;
  if (!klass) {
    // đã đổi rồi?
    const { data: already } = await admin
      .from("classes")
      .select("id, name, grade")
      .ilike("name", "%12T4%")
      .maybeSingle();
    if (!already) throw new Error("Không tìm thấy lớp 11T4 / 12T4");
    console.log("Lớp đã là", already.name, already.grade);
  } else {
    const { error: updErr } = await admin
      .from("classes")
      .update({ name: "Toán 12T4", grade: 12 })
      .eq("id", klass.id);
    if (updErr) throw updErr;
    console.log(`[✓] Lớp ${klass.name} → Toán 12T4 (grade 12)`);
  }

  const { data: users, error: uErr } = await admin
    .from("users")
    .select("id, student_code, full_name")
    .like("student_code", "11T4-%");
  if (uErr) throw uErr;

  console.log(`Đổi mã HS: ${(users || []).length} em`);
  for (const u of users || []) {
    const next = String(u.student_code).replace(/^11T4-/i, "12T4-");
    const { error: cErr } = await admin
      .from("users")
      .update({ student_code: next })
      .eq("id", u.id);
    if (cErr) {
      console.error(`[X] ${u.full_name}:`, cErr.message);
    } else {
      console.log(`[✓] ${u.student_code} → ${next}`);
    }
  }

  // Cập nhật file bàn giao nếu có
  const outDir = path.resolve(process.cwd(), "scripts/out");
  for (const file of fs.readdirSync(outDir)) {
    if (!file.includes("roster-credentials")) continue;
    const p = path.join(outDir, file);
    let text = fs.readFileSync(p, "utf8");
    text = text.replaceAll("11T4", "12T4");
    fs.writeFileSync(p, text, "utf8");
    console.log(`[✓] Updated ${file}`);
  }

  console.log("=== Xong ===");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
