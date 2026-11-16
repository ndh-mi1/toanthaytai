/**
 * Bổ sung student_code từ CSV bàn giao (các lớp 12T1–12T4).
 * node scripts/fix-all-student-codes.mjs
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const envPath = path.resolve(process.cwd(), ".env.local");
for (const line of fs.readFileSync(envPath, "utf-8").split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const eq = trimmed.indexOf("=");
  if (eq <= 0) continue;
  let val = trimmed.slice(eq + 1).trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  )
    val = val.slice(1, -1);
  process.env[trimmed.slice(0, eq).trim()] = val;
}

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

function parseCsv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const m = line.match(
      /^(12T[1-4]),(\d+),"([^"]+)",([^,]+),([^,]+),([^,]+),/
    );
    if (!m) continue;
    rows.push({
      class_key: m[1],
      stt: Number(m[2]),
      full_name: m[3],
      student_code: m[4].replace(/^11T4-/i, "12T4-"),
      username: m[5],
      password: m[6],
    });
  }
  return rows;
}

async function main() {
  const csvPath = path.resolve(
    process.cwd(),
    "scripts/out/roster-credentials-2026-11-16.csv"
  );
  const rows = parseCsv(fs.readFileSync(csvPath, "utf8"));
  console.log("CSV rows", rows.length);

  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const byUsername = new Map();
  for (const u of list?.users || []) {
    const uname = (u.user_metadata?.username || "").toLowerCase();
    if (uname) byUsername.set(uname, u);
  }

  let ok = 0;
  let miss = 0;
  for (const row of rows) {
    const authUser = byUsername.get(row.username.toLowerCase());
    if (!authUser) {
      miss++;
      console.error(`[miss auth] ${row.username}`);
      continue;
    }
    const { error } = await admin
      .from("users")
      .update({ student_code: row.student_code })
      .eq("id", authUser.id);
    if (error) {
      console.error(`[X] ${row.username} ${row.student_code}:`, error.message);
      continue;
    }
    await admin.auth.admin.updateUserById(authUser.id, {
      user_metadata: {
        ...(authUser.user_metadata || {}),
        student_code: row.student_code,
      },
    });
    ok++;
  }

  const { count: nullCodes } = await admin
    .from("users")
    .select("*", { count: "exact", head: true })
    .eq("role", "student")
    .is("student_code", null);

  console.log(`=== set ${ok}, miss ${miss}, student null code còn: ${nullCodes} ===`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
