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

const newAccounts = [
  {
    username: "tai.nguyenduc",
    full_name: "Nguyễn Đức Tài",
    role: "admin",
    password: "ThayTai@2026#admin",
    phone: "0961223680",
    email: "tai.nguyenduc@lophoc.internal",
  },
  {
    username: "duc.nguyenminh",
    full_name: "Nguyễn Minh Đức",
    role: "ta",
    password: "ThayTai@2026#ta",
    phone: "0988776655",
    email: "duc.nguyenminh@lophoc.internal",
  },
  {
    username: "huy.nguyendinh",
    full_name: "Nguyễn Đình Huy",
    role: "student",
    password: "ThayTai@2026#student",
    phone: "0912345678",
    email: "huy.nguyendinh@lophoc.internal",
  },
];

async function seed() {
  console.log("=== BẮT ĐẦU CẬP NHẬT 3 TÀI KHOẢN MẪU THEO CHUẨN USERNAME MỚI ===");

  // 1. Dọn dẹp tài khoản cũ trong auth.users
  const { data: listData } = await adminSupabase.auth.admin.listUsers({ perPage: 1000 });
  const oldEmailsToDelete = [
    "admin@toanthaytai.edu.vn",
    "ta.minhduc@gmail.com",
    "hocsinh.test@gmail.com",
    "admin@lophoc.internal",
    "tai.nguyenduc@lophoc.internal",
    "duc.nguyenminh@lophoc.internal",
    "huy.nguyendinh@lophoc.internal",
  ];

  for (const user of listData?.users || []) {
    if (oldEmailsToDelete.includes(user.email)) {
      console.log(`[-] Xóa tài khoản cũ: ${user.email} (ID: ${user.id})`);
      await adminSupabase.auth.admin.deleteUser(user.id);
    }
  }

  // 2. Tạo 3 tài khoản chuẩn mới
  for (const acc of newAccounts) {
    try {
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
        console.log(`[✓] Tạo thành công: Username [${acc.username}] | Role: ${acc.role} | Password: ${acc.password}`);

        // Đồng bộ vào public.users
        await adminSupabase.from("users").upsert({
          id: data.user.id,
          role: acc.role,
          full_name: acc.full_name,
          phone: acc.phone,
        });
      }
    } catch (err) {
      console.error(`Lỗi ngoại lệ với ${acc.username}:`, err);
    }
  }

  console.log("=== HOÀN TẤT SEEDING ===");
}

seed();
