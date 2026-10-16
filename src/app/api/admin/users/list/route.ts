import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { internalEmailToUsername } from "@/lib/auth-helpers";

export async function GET() {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const adminClient = createAdminClient();
    const { data: callerProfile } = await adminClient
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    const callerRole = callerProfile?.role;

    if (!callerRole || (callerRole !== "admin" && callerRole !== "ta")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // 1. Lấy danh sách từ public.users
    let query = adminClient
      .from("users")
      .select("id, role, full_name, phone, student_code, created_at")
      .order("created_at", { ascending: false });

    if (callerRole === "ta") {
      query = query.eq("role", "student");
    }

    const { data: dbUsers, error: dbError } = await query;
    if (dbError) {
      return NextResponse.json({ error: dbError.message }, { status: 500 });
    }

    // 2. Lấy metadata từ auth.users để trích xuất username chính xác
    const { data: authData } = await adminClient.auth.admin.listUsers({
      perPage: 1000,
    });

    const authMap = new Map<string, any>();
    (authData?.users || []).forEach((u) => {
      authMap.set(u.id, u);
    });

    // 3. Kết hợp dữ liệu
    const mergedUsers = (dbUsers || []).map((u) => {
      const authUser = authMap.get(u.id);
      const rawUsername =
        authUser?.user_metadata?.username ||
        (authUser?.email ? internalEmailToUsername(authUser.email) : "");

      return {
        id: u.id,
        role: u.role,
        full_name: u.full_name,
        username: rawUsername || "chua_dat",
        phone: u.phone,
        student_code: (u as { student_code?: string | null }).student_code || null,
        created_at: u.created_at,
      };
    });

    return NextResponse.json({ users: mergedUsers });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
