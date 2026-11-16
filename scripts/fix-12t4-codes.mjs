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

async function main() {
  const { data: klass } = await admin
    .from("classes")
    .select("id, name, grade")
    .ilike("name", "%12T4%")
    .single();
  console.log("class", klass);

  const { data: enrolls } = await admin
    .from("class_enrollments")
    .select("student_id")
    .eq("class_id", klass.id);

  const ids = (enrolls || []).map((e) => e.student_id);
  console.log("enrolled", ids.length);

  const { data: users } = await admin
    .from("users")
    .select("id, full_name, student_code, role")
    .in("id", ids);

  // Sort by current code or name
  const sorted = [...(users || [])].sort((a, b) =>
    String(a.full_name).localeCompare(String(b.full_name), "vi")
  );

  // Prefer order from CSV if available
  const csvPath = path.resolve(
    process.cwd(),
    "scripts/out/roster-credentials-2026-11-16.csv"
  );
  const csv = fs.readFileSync(csvPath, "utf8");
  const lines = csv.split(/\r?\n/).filter((l) => l.includes("12T4,"));
  // CSV: Lớp,STT,Họ và tên,Mã HS,Username,Mật khẩu,Trạng thái
  const byNamePass = new Map();
  for (const line of lines) {
    // naive CSV parse for quoted name
    const m = line.match(
      /^12T4,(\d+),"([^"]+)",([^,]+),([^,]+),([^,]+),/
    );
    if (m) {
      byNamePass.set(m[2], {
        stt: Number(m[1]),
        code: m[3].replace(/^11T4-/i, "12T4-"),
        username: m[4],
        password: m[5],
      });
    }
  }

  let updated = 0;
  for (const u of users || []) {
    const meta = byNamePass.get(u.full_name);
    const nextCode = meta?.code || String(u.student_code || "").replace(/^11T4-/i, "12T4-");
    if (!nextCode || nextCode === u.student_code) {
      if (!u.student_code && meta) {
        await admin.from("users").update({ student_code: meta.code }).eq("id", u.id);
        updated++;
        console.log(`[set] ${u.full_name} → ${meta.code}`);
      } else {
        console.log(`[skip] ${u.full_name} code=${u.student_code}`);
      }
      continue;
    }
    const { error } = await admin
      .from("users")
      .update({ student_code: nextCode })
      .eq("id", u.id);
    if (error) console.error(u.full_name, error.message);
    else {
      updated++;
      console.log(`[✓] ${u.full_name}: ${u.student_code} → ${nextCode}`);
    }
  }

  // Also sync auth metadata student_code from CSV usernames
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const au of list?.users || []) {
    const uname = au.user_metadata?.username;
    const row = [...byNamePass.values()].find((x) => x.username === uname);
    if (!row) continue;
    if (au.user_metadata?.student_code === row.code) continue;
    await admin.auth.admin.updateUserById(au.id, {
      user_metadata: {
        ...(au.user_metadata || {}),
        student_code: row.code,
      },
    });
  }

  console.log("updated rows", updated, "csv rows", lines.length, "sorted sample", sorted.slice(0, 3));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
