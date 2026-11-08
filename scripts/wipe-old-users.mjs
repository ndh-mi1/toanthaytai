/**
 * Xóa toàn bộ auth + public.users trừ danh sách giữ lại.
 * Chạy: node scripts/wipe-old-users.mjs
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

const KEEP_USERNAMES = new Set(["tai.nguyenduc", "huy.nguyendinh"]);
const KEEP_EMAILS = new Set(
  [...KEEP_USERNAMES].map((u) => `${u}@lophoc.internal`)
);

async function main() {
  console.log("=== Xóa tài khoản cũ (giữ tai.nguyenduc + huy.nguyendinh) ===\n");
  const { data: listData, error } = await admin.auth.admin.listUsers({
    perPage: 1000,
  });
  if (error) {
    console.error(error.message);
    process.exit(1);
  }

  const users = listData?.users || [];
  let deleted = 0;
  let kept = 0;

  for (const user of users) {
    const username = (
      user.user_metadata?.username ||
      (user.email || "").split("@")[0] ||
      ""
    ).toLowerCase();
    const email = (user.email || "").toLowerCase();
    const keep =
      KEEP_USERNAMES.has(username) || KEEP_EMAILS.has(email);

    if (keep) {
      kept++;
      console.log(`[keep] ${username || email} (${user.id})`);
      // Đảm bảo tên sạch (không chức vụ)
      const cleanName =
        username === "tai.nguyenduc"
          ? "Nguyễn Đức Tài"
          : username === "huy.nguyendinh"
            ? "Nguyễn Đình Huy"
            : user.user_metadata?.full_name;
      if (cleanName) {
        await admin.auth.admin.updateUserById(user.id, {
          user_metadata: {
            ...(user.user_metadata || {}),
            full_name: cleanName,
            username,
          },
        });
        await admin.from("users").upsert({
          id: user.id,
          role: username === "tai.nguyenduc" ? "admin" : "student",
          full_name: cleanName,
          username,
        });
      }
      continue;
    }

    console.log(`[del] ${username || email} | ${user.user_metadata?.full_name || ""}`);
    const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
    if (delErr) {
      console.error(`  ! ${delErr.message}`);
    } else {
      deleted++;
      await admin.from("users").delete().eq("id", user.id);
    }
  }

  console.log(`\n=== Xong: xóa ${deleted}, giữ ${kept} ===`);
}

main();
