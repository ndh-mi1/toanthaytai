/**
 * Cấp tài khoản học sinh thật theo ca 12T1–12T4 (mật khẩu riêng từng em).
 * Chạy: node scripts/provision-roster-2026.mjs
 * Xuất: scripts/out/roster-credentials-*.csv + .md
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import crypto from "crypto";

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

function removeVietnameseTones(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim();
}

function generateBaseUsername(fullName) {
  const words = removeVietnameseTones(fullName).split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  if (words.length === 1) return words[0];
  return `${words[words.length - 1]}.${words.slice(0, -1).join("")}`;
}

function resolveUniqueUsername(base, existing) {
  const set = new Set(existing.map((u) => u.toLowerCase()));
  if (!set.has(base.toLowerCase())) return base;
  let n = 1;
  while (set.has(`${base}${n}`.toLowerCase())) n += 1;
  return `${base}${n}`;
}

function generateSecurePassword(length = 8) {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;
  const pick = (s) => s[crypto.randomInt(s.length)];
  const chars = [pick(upper), pick(lower), pick(digits)];
  for (let i = 3; i < length; i++) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function usernameToInternalEmail(username) {
  return `${username.trim().toLowerCase()}@lophoc.internal`;
}

/** Làm sạch họ tên: bỏ (dd/m), chuẩn hóa khoảng trắng, NFC */
function cleanFullName(raw) {
  let s = String(raw || "")
    .normalize("NFC")
    .replace(/\u00A0/g, " ")
    .trim();
  // (7/12) Nguyễn Mai Phương  OR  Nguyễn Thị Thuỳ Linh (18/7)
  s = s.replace(/^\(\s*\d{1,2}\s*\/\s*\d{1,2}\s*\)\s*/g, "");
  s = s.replace(/\s*\(\s*\d{1,2}\s*\/\s*\d{1,2}\s*\)\s*$/g, "");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

function extractBirthHint(raw) {
  const s = String(raw || "");
  const m =
    s.match(/\(\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\)/) ||
    s.match(/^\(\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\)/);
  if (!m) return null;
  return `${m[1].padStart(2, "0")}${m[2].padStart(2, "0")}`;
}

const ROSTER = {
  "12T1": {
    grade: 12,
    level: "khó",
    names: [
      "Nguyễn Duy Bảo An",
      "Đinh Thị Ngọc Ánh",
      "Đỗ Trần Thùy Dương",
      "Bùi Hoàng Đạt",
      "Nguyễn Văn Đạt",
      "Nguyễn Anh Đức",
      "Nguyễn Hương Giang",
      "Bùi Đỗ Huệ Giang",
      "Uông Chân Hoa",
      "Nguyễn Thy Lan",
      "Bùi Nguyễn Phương Linh",
      "Bùi Thị Hiền Mai",
      "Đặng Gia Minh",
      "Nguyễn Hà My",
      "Cù Bảo Ngọc",
      "Đào Yến Nhi",
      "Hoàng Thị Thanh Phương",
      "Nguyễn Vinh Quang",
      "Đào Mạnh Quân",
      "Nguyễn Văn Quân",
      "Cao Minh Thư",
      "Đỗ Anh Thư",
      "Nguyễn Mai Trang",
      "Nguyễn Thùy Trang",
      "Nguyễn Ngọc Trung",
      "Nguyễn Khánh Trung",
      "Ngô Văn Tú",
      "Nguyễn Thuỷ Yên",
      "Nguyễn Gia Linh",
    ],
  },
  "12T2": {
    grade: 12,
    level: "khó",
    names: [
      "Nguyễn Thiện An",
      "Nguyễn Bùi Thế Anh",
      "Nguyễn Viết Việt Anh",
      "Bùi Ngọc Tuấn Anh",
      "Nguyễn Thị Kiều Chang",
      "Nguyễn Bùi Hương Chi",
      "Ngô Việt Đức",
      "Nguyễn Minh Hiếu",
      "Nguyễn Bùi Thế Hưng",
      "Nguyễn Quốc Huy",
      "Nguyễn Minh Khang",
      "Đàm Ngọc Khánh Linh",
      "Nguyễn Thị Phương Linh",
      "Trần Yến Linh",
      "Đông Tiến Minh",
      "Nguyễn Thị Trà My",
      "Trương Ngọc Nam",
      "Vương Thanh Nhi",
      "Bùi Văn Phú",
      "Nguyễn Thị Thúy Quỳnh",
      "Lê Ngọc Đoan Trang",
      "Nguyễn Thị Thu Trang",
      "Chu Bảo Tú",
      "Phạm Duy Tùng",
      "Nguyễn Minh Quang",
      "Nguyễn Nguyên Bảo",
      "Đào Thị Diệu Linh",
    ],
  },
  "12T3": {
    grade: 12,
    level: "khó",
    names: [
      "Đỗ Nhật Anh",
      "Bùi Hồng Bích",
      "Nguyễn Thị Uyển Chi",
      "Trần Quốc Điệp",
      "Tạ Ngọc Điệp",
      "Nguyễn Thị Ngân Hà",
      "Đỗ Hoành Ngọc Hải",
      "Nguyễn Bá Hiệp",
      "Nguyễn Minh Hiếu",
      "Hồ Thu Hương",
      "Nguyễn Duy Khánh",
      "Trần Đăng Khoa",
      "Nguyễn Hữu Anh Kiệt",
      "Nguyễn Thị Thuỳ Linh (18/7)",
      "Ngô Hoàng Minh",
      "Đinh Ngọc Minh",
      "Phạm Yến Nhi",
      "Hoàng Thị Yến Nhi",
      "Tạ Tâm Như",
      "Nguyễn Thị Hoài Phương",
      "Nguyễn Thị Thảo Phương",
      "Hoàng Minh Phương",
      "Nguyễn Công Quyết",
      "Nguyễn Thị Thúy Quỳnh",
      "Bùi Thanh Tân",
      "Phạm Ngọc Tấn",
      "Bùi Thanh Thuỷ",
      "Đào Thị Diệu Thúy",
      "Nguyễn Thị Việt Thương",
      "Phí Huyền Trang",
      "Nguyễn Văn Hải Việt",
      "Trương Minh Vũ",
      "Hà Bảo Hân",
      "Nguyễn Minh Phong",
      "Nguyễn Việt Anh",
      "Nguyễn Hà Trang",
      "Trần Việt Hoàng",
    ],
  },
  "12T4": {
    grade: 12,
    level: "khó",
    names: [
      "Nguyễn Ngọc Anh",
      "Nguyễn Thế Anh",
      "Nguyễn Thị Vân Anh",
      "Nguyễn Ngọc Ánh",
      "Trịnh Minh Đạt",
      "Trần Đức Tuấn Hải",
      "Bùi Quang Huy",
      "Nguyễn Trọng Khang",
      "Nguyễn Khánh Linh",
      "Phạm Khánh Linh",
      "Nguyễn Hà Linh",
      "Nguyễn Thị Thùy Linh (16/8)",
      "Nguyễn Vũ Tuấn Minh",
      "Nguyễn Hoàng Ngân",
      "Phùng Thị Như Ngọc",
      "Trương Thị Minh Ngọc",
      "Nguyễn Bảo Nhi",
      "Hoàng Thị Nhung",
      "(7/12) Nguyễn Mai Phương",
      "(22/4) Nguyễn Mai Phương",
      "Nguyễn Thanh Thảo",
      "Lê Thùy Trang",
      "Bùi Vinh Trung",
      "Lê Hữu Anh Tuấn",
      "Trần Thị Tuyền",
      "Lê Trang Uyên",
      "Nguyễn Thị Thảo Vy",
      "Bùi Văn Toàn",
      "Nguyễn Minh Trang",
      "Lê Thị Thùy Trang",
      "Hoàng Thị Khánh Huyền",
      "Nguyễn Thế An",
      "Nguyễn Hoàng Anh Phan",
      "Nguyễn Minh Quang",
      "Hoàng Quốc Việt",
      "Nguyễn Minh Quân",
      "Bùi Gia Linh",
      "Vương Tất Vũ",
      "Hoàng Minh Hiếu",
    ],
  },
};

async function ensureClass(classKey, meta, classMap) {
  if (classMap.has(classKey)) return classMap.get(classKey);
  const name = `Toán ${classKey}`;
  const { data: existing } = await admin
    .from("classes")
    .select("id, name")
    .ilike("name", `%${classKey}%`)
    .maybeSingle();
  if (existing?.id) {
    classMap.set(classKey, existing);
    return existing;
  }
  const { data, error } = await admin
    .from("classes")
    .insert({
      name,
      grade: meta.grade,
      level: meta.level,
      schedule_day: null,
      schedule_time: null,
    })
    .select("id, name")
    .single();
  if (error) throw new Error(`Tạo lớp ${classKey}: ${error.message}`);
  classMap.set(classKey, data);
  console.log(`[+] Lớp ${data.name} (${data.id})`);
  return data;
}

async function main() {
  console.log("=== Cấp tài khoản roster 12T1/12T2/12T3/11T4 ===\n");

  const { data: listData } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existingUsernames = (listData?.users || [])
    .map((u) => u.user_metadata?.username || u.email?.split("@")[0])
    .filter(Boolean);

  // student_code đã dùng
  const { data: codeRows } = await admin
    .from("users")
    .select("student_code")
    .not("student_code", "is", null);
  const usedCodes = new Set(
    (codeRows || []).map((r) => String(r.student_code).toLowerCase())
  );

  const classMap = new Map();
  const results = [];
  let ok = 0;
  let fail = 0;

  for (const [classKey, meta] of Object.entries(ROSTER)) {
    const klass = await ensureClass(classKey, meta, classMap);
    let idx = 0;
    for (const rawName of meta.names) {
      idx += 1;
      const birth = extractBirthHint(rawName);
      const fullName = cleanFullName(rawName);
      if (!fullName) continue;

      let base = generateBaseUsername(fullName);
      // Hai Nguyễn Mai Phương cùng lớp → phân biệt bằng ngày sinh nếu có
      if (birth && fullName.toLowerCase() === "nguyễn mai phương") {
        base = `${base}${birth}`;
      }

      const username = resolveUniqueUsername(base, existingUsernames);
      existingUsernames.push(username);

      const password = generateSecurePassword(8);
      let studentCode = `${classKey}-${String(idx).padStart(3, "0")}`;
      while (usedCodes.has(studentCode.toLowerCase())) {
        studentCode = `${classKey}-${String(idx).padStart(3, "0")}-${crypto.randomInt(10, 99)}`;
      }
      usedCodes.add(studentCode.toLowerCase());

      try {
        const { data, error } = await admin.auth.admin.createUser({
          email: usernameToInternalEmail(username),
          password,
          email_confirm: true,
          user_metadata: {
            role: "student",
            full_name: fullName,
            username,
            student_code: studentCode,
          },
        });
        if (error) throw error;

        await admin.from("users").upsert({
          id: data.user.id,
          role: "student",
          full_name: fullName,
          username,
          student_code: studentCode,
        });

        await admin.from("class_enrollments").upsert(
          { class_id: klass.id, student_id: data.user.id },
          { onConflict: "class_id,student_id", ignoreDuplicates: true }
        );

        results.push({
          class_key: classKey,
          stt: idx,
          full_name: fullName,
          student_code: studentCode,
          username,
          password,
          status: "ok",
        });
        ok += 1;
        console.log(
          `[✓] ${classKey} #${idx} ${fullName} → ${username} / ${password}`
        );
      } catch (err) {
        fail += 1;
        results.push({
          class_key: classKey,
          stt: idx,
          full_name: fullName,
          student_code: studentCode,
          username,
          password: "",
          status: `fail: ${err.message || err}`,
        });
        console.error(`[X] ${classKey} #${idx} ${fullName}:`, err.message || err);
      }
    }
  }

  const outDir = path.resolve(process.cwd(), "scripts/out");
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const csvPath = path.join(outDir, `roster-credentials-${stamp}.csv`);
  const mdPath = path.join(outDir, `roster-credentials-${stamp}.md`);

  const header = "Lớp,STT,Họ và tên,Mã HS,Username,Mật khẩu,Trạng thái\n";
  const csvBody = results
    .map((r) =>
      [
        r.class_key,
        r.stt,
        `"${r.full_name}"`,
        r.student_code,
        r.username,
        r.password,
        `"${r.status}"`,
      ].join(",")
    )
    .join("\n");
  fs.writeFileSync(csvPath, "\uFEFF" + header + csvBody, "utf8");

  let md = `# Tài khoản học sinh — cấp ${stamp}\n\n`;
  md += `Tổng: **${ok}** OK · **${fail}** lỗi\n\n`;
  let cur = "";
  for (const r of results) {
    if (r.class_key !== cur) {
      cur = r.class_key;
      md += `\n## ${cur}\n\n| STT | Họ tên | Mã HS | Username | Mật khẩu |\n|:---:|:---|:---|:---|:---|\n`;
    }
    md += `| ${r.stt} | ${r.full_name} | ${r.student_code} | \`${r.username}\` | \`${r.password || "—"}\` |\n`;
  }
  fs.writeFileSync(mdPath, md, "utf8");

  console.log(`\n=== Xong: ${ok} OK, ${fail} lỗi ===`);
  console.log(`CSV: ${csvPath}`);
  console.log(`MD:  ${mdPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
