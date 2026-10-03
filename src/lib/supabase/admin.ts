import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase Admin Client
 * CẢNH BÁO: Chỉ sử dụng ở Server-side!
 * Client này dùng service_role key để bypass RLS phục vụ các tác vụ quản trị hệ thống.
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not defined in environment variables");
  }

  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
