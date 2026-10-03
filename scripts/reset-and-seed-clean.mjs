import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

// Đọc trực tiếp .env.local
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf-8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const [key, ...vals] = trimmed.split("=");
      if (key && vals.length > 0) {
        process.env[key.trim()] = vals.join("=").trim();
      }
    }
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Lỗi: Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const adminSupabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const TARGET_USERS = [
  {
    username: "tai.nguyenduc",
    full_name: "Thầy Tài (Admin)",
    role: "admin",
    password: "ThayTai@2026#admin",
    phone: "0961223680",
    email: "tai.nguyenduc@lophoc.internal",
  },
  {
    username: "hoa.lekim",
    full_name: "Lê Kim Hoa (Trợ Giảng)",
    role: "ta",
    password: "ThayTai@2026#ta",
    phone: "0988776655",
    email: "hoa.lekim@lophoc.internal",
  },
  {
    username: "huy.nguyendinh",
    full_name: "Nguyễn Đình Huy (Học Sinh)",
    role: "student",
    password: "ThayTai@2026#student",
    phone: "0912345678",
    email: "huy.nguyendinh@lophoc.internal",
  },
];

async function resetAndSeed() {
  console.log("=== BẮT ĐẦU RESET TOÀN BỘ DATABASE & TẠO 3 TÀI KHOẢN MẪU ===");

  // 1. Xóa toàn bộ ghi danh
  console.log("[-] Xóa toàn bộ class_enrollments...");
  await adminSupabase.from("class_enrollments").delete().neq("id", "00000000-0000-0000-0000-000000000000");

  // 2. Xóa toàn bộ lớp học để người dùng tự test tạo mới
  console.log("[-] Xóa toàn bộ classes...");
  await adminSupabase.from("classes").delete().neq("id", "00000000-0000-0000-0000-000000000000");

  // 3. Xóa toàn bộ tài khoản trong auth.users
  console.log("[-] Dọn dẹp toàn bộ auth.users...");
  const { data: listData } = await adminSupabase.auth.admin.listUsers({ perPage: 1000 });
  for (const user of listData?.users || []) {
    console.log(`    [-] Xóa auth user: ${user.email} (${user.id})`);
    await adminSupabase.auth.admin.deleteUser(user.id);
  }

  // 4. Xóa các bản ghi mồ côi trong public.users (nếu có)
  console.log("[-] Dọn dẹp public.users...");
  await adminSupabase.from("users").delete().neq("id", "00000000-0000-0000-0000-000000000000");

  // 5. Tạo đúng 3 tài khoản theo yêu cầu
  console.log("[+] Tạo mới 3 tài khoản...");
  for (const acc of TARGET_USERS) {
    const { data, error } = await adminSupabase.auth.admin.createUser({
      email: acc.email,
      password: acc.password,
      email_confirm: true,
      user_metadata: {
        role: acc.role,
        full_name: acc.full_name,
        username: acc.username,
        phone: acc.phone,
      },
    });

    if (error) {
      console.error(`[X] Lỗi tạo ${acc.username}:`, error.message);
    } else {
      console.log(`[✓] Đã tạo thành công: @${acc.username} (${acc.role}) - ID: ${data.user.id}`);
    }
  }

  // 6. Kiểm tra lại dữ liệu
  const { count: classesCount } = await adminSupabase.from("classes").select("*", { count: "exact", head: true });
  const { data: finalUsers } = await adminSupabase.from("users").select("id, full_name, role");

  console.log("\n=== KẾT QUẢ RESET ===");
  console.log(`- Số lượng lớp trong DB: ${classesCount} lớp (trống để người dùng tự tạo).`);
  console.log(`- Danh sách tài khoản trong DB:`);
  finalUsers?.forEach((u) => console.log(`  + [${u.role.toUpperCase()}] ${u.full_name}`));
}

resetAndSeed().catch((err) => {
  console.error("Lỗi:", err);
  process.exit(1);
});
