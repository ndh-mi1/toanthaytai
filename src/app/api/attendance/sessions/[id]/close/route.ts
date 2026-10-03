import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * POST /api/attendance/sessions/[id]/close
 * Admin/TA đóng sớm phiên điểm danh (chốt sổ trước thời hạn 30 phút)
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { data: caller } = await adminSupabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "ta")) {
      return NextResponse.json(
        { error: "Bạn không có quyền đóng phiên điểm danh." },
        { status: 403 }
      );
    }

    const { id: sessionId } = params;

    const now = new Date().toISOString();

    const { data: updated, error } = await adminSupabase
      .from("attendance_sessions")
      .update({ expires_at: now })
      .eq("id", sessionId)
      .select()
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: "Không thể đóng phiên điểm danh." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Đã đóng phiên điểm danh thành công.",
      session: updated,
    });
  } catch (err: any) {
    console.error("Lỗi đóng session:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ: " + (err.message || "Không thể xử lý yêu cầu") },
      { status: 500 }
    );
  }
}
