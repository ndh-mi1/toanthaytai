/**
 * Xuất lại file bàn giao từ DB + mật khẩu trong CSV cũ (map theo username).
 * node scripts/export-roster-credentials.mjs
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

function parseOldPasswords(csvText) {
  const map = new Map();
  for (const line of csvText.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const m = line.match(/^(12T[1-4]),(\d+),"([^"]*)",([^,]*),([^,]+),([^,]+),/);
    if (!m) continue;
    map.set(m[5].toLowerCase(), m[6]);
  }
  return map;
}

async function main() {
  const outDir = path.resolve(process.cwd(), "scripts/out");
  const oldCsv = path.join(outDir, "roster-credentials-2026-11-16.csv");
  const passMap = parseOldPasswords(fs.readFileSync(oldCsv, "utf8"));

  const { data: classes } = await admin
    .from("classes")
    .select("id, name, grade")
    .or("name.ilike.%12T1%,name.ilike.%12T2%,name.ilike.%12T3%,name.ilike.%12T4%")
    .order("name");

  const { data: authList } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const authById = new Map((authList?.users || []).map((u) => [u.id, u]));

  const rows = [];
  for (const klass of classes || []) {
    const key = (klass.name.match(/12T[1-4]/) || [])[0];
    if (!key) continue;
    const { data: enrolls } = await admin
      .from("class_enrollments")
      .select("student_id")
      .eq("class_id", klass.id);
    const ids = (enrolls || []).map((e) => e.student_id);
    if (!ids.length) continue;
    const { data: users } = await admin
      .from("users")
      .select("id, full_name, student_code")
      .in("id", ids);

    const enriched = (users || []).map((u) => {
      const auth = authById.get(u.id);
      const username = auth?.user_metadata?.username || "";
      return {
        class_key: key,
        full_name: u.full_name,
        student_code: u.student_code || "",
        username,
        password: passMap.get(String(username).toLowerCase()) || "",
        stt: Number(String(u.student_code || "").split("-").pop()) || 999,
      };
    });
    enriched.sort((a, b) => a.stt - b.stt || a.full_name.localeCompare(b.full_name, "vi"));
    let i = 0;
    for (const r of enriched) {
      i += 1;
      rows.push({ ...r, stt: r.stt < 900 ? r.stt : i });
    }
  }

  rows.sort(
    (a, b) =>
      a.class_key.localeCompare(b.class_key) ||
      a.stt - b.stt ||
      a.full_name.localeCompare(b.full_name, "vi")
  );

  const stamp = "2026-11-16";
  const csvPath = path.join(outDir, `roster-credentials-${stamp}.csv`);
  const mdPath = path.join(outDir, `roster-credentials-${stamp}.md`);

  const header = "Lớp,STT,Họ và tên,Mã HS,Username,Mật khẩu,Trạng thái\n";
  const body = rows
    .map((r) =>
      [
        r.class_key,
        r.stt,
        `"${r.full_name}"`,
        r.student_code,
        r.username,
        r.password,
        '"ok"',
      ].join(",")
    )
    .join("\n");
  fs.writeFileSync(csvPath, "\uFEFF" + header + body, "utf8");

  let md = `# Tài khoản học sinh — ${stamp} (12T1–12T4)\n\nTổng: **${rows.length}** em\n\n`;
  let cur = "";
  for (const r of rows) {
    if (r.class_key !== cur) {
      cur = r.class_key;
      md += `\n## ${cur}\n\n| STT | Họ tên | Mã HS | Username | Mật khẩu |\n|:---:|:---|:---|:---|:---|\n`;
    }
    md += `| ${r.stt} | ${r.full_name} | ${r.student_code} | \`${r.username}\` | \`${r.password || "—"}\` |\n`;
  }
  fs.writeFileSync(mdPath, md, "utf8");

  console.log(`Exported ${rows.length} → ${csvPath}`);
  console.log(mdPath);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
