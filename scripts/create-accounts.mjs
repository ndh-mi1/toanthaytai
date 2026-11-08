/**
 * Tạo / cập nhật 2 tài khoản chính thức (không gắn chức vụ trong họ tên).
 * Chạy: node scripts/create-accounts.mjs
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

function genPassword(length = 8) {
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

const accounts = [
  {
    username: "tai.nguyenduc",
    full_name: "Nguyễn Đức Tài",
    role: "admin",
    password: genPassword(8),
  },
  {
    username: "huy.nguyendinh",
    full_name: "Nguyễn Đình Huy",
    role: "student",
    password: genPassword(8),
  },
];

async function upsertAccount(acc) {
  const email = usernameToInternalEmail(acc.username);
  const { data: listData } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const users = listData?.users || [];

  const existing =
    users.find(
      (u) =>
        (u.user_metadata?.username || "").toLowerCase() === acc.username ||
        (u.email || "").toLowerCase() === email
    ) || null;

  if (existing) {
    console.log(`[~] Đã có ${acc.username} → cập nhật tên/role/mật khẩu`);
    const { error: updErr } = await admin.auth.admin.updateUserById(existing.id, {
      password: acc.password,
      email_confirm: true,
      user_metadata: {
        ...(existing.user_metadata || {}),
        role: acc.role,
        full_name: acc.full_name,
        username: acc.username,
      },
    });
    if (updErr) throw new Error(updErr.message);

    const { error: profileErr } = await admin.from("users").upsert({
      id: existing.id,
      role: acc.role,
      full_name: acc.full_name,
      username: acc.username,
    });
    if (profileErr) {
      // username column có thể chưa có trên mọi môi trường
      await admin.from("users").upsert({
        id: existing.id,
        role: acc.role,
        full_name: acc.full_name,
      });
    }
    return { id: existing.id, created: false };
  }

  console.log(`[+] Tạo mới ${acc.username}`);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: acc.password,
    email_confirm: true,
    user_metadata: {
      role: acc.role,
      full_name: acc.full_name,
      username: acc.username,
    },
  });
  if (error) throw new Error(error.message);

  await admin.from("users").upsert({
    id: data.user.id,
    role: acc.role,
    full_name: acc.full_name,
    username: acc.username,
  });

  return { id: data.user.id, created: true };
}

async function main() {
  console.log("=== Tạo / cập nhật tài khoản ===\n");
  for (const acc of accounts) {
    try {
      const result = await upsertAccount(acc);
      console.log(
        `  ${acc.role.toUpperCase()} | ${acc.full_name}\n` +
          `  username: ${acc.username}\n` +
          `  password: ${acc.password}\n` +
          `  id: ${result.id} (${result.created ? "mới" : "đã cập nhật"})\n`
      );
    } catch (err) {
      console.error(`[X] ${acc.username}:`, err.message || err);
    }
  }
  console.log("=== Xong ===");
}

main();
