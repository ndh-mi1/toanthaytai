import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: { id: string };
}

/**
 * DELETE /api/admin/users/[id]
 * Xóa tài khoản thật: auth.users (+ cascade public.users & enrollment…).
 * - Admin: xóa TA / học sinh / admin khác (không xóa chính mình).
 * - TA: chỉ xóa học sinh.
 */
export async function DELETE(_req: NextRequest, { params }: RouteParams) {
  try {
    const targetId = params.id;
    if (!targetId) {
      return NextResponse.json({ error: "Thiếu id tài khoản." }, { status: 400 });
    }

    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const adminClient = createAdminClient();
    const { data: callerProfile } = await adminClient
      .from("users")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    const callerRole = callerProfile?.role;
    if (!callerRole || (callerRole !== "admin" && callerRole !== "ta")) {
      return NextResponse.json(
        { error: "Bạn không có quyền xóa tài khoản." },
        { status: 403 }
      );
    }

    if (targetId === user.id) {
      return NextResponse.json(
        { error: "Không thể tự xóa tài khoản đang đăng nhập." },
        { status: 400 }
      );
    }

    const { data: target, error: targetError } = await adminClient
      .from("users")
      .select("id, role, full_name")
      .eq("id", targetId)
      .maybeSingle();

    if (targetError || !target) {
      return NextResponse.json({ error: "Không tìm thấy tài khoản." }, { status: 404 });
    }

    if (callerRole === "ta") {
      if (target.role !== "student") {
        return NextResponse.json(
          { error: "Trợ giảng chỉ được xóa tài khoản học sinh." },
          { status: 403 }
        );
      }
    }

    // opened_by không cascade — chuyển phiên điểm danh sang người xóa để tránh lỗi FK
    const { error: reassignError } = await adminClient
      .from("attendance_sessions")
      .update({ opened_by: user.id })
      .eq("opened_by", targetId);

    if (reassignError) {
      console.error("Lỗi reassign attendance_sessions:", reassignError);
      return NextResponse.json(
        {
          error:
            "Không thể giải phóng phiên điểm danh của tài khoản này: " +
            reassignError.message,
        },
        { status: 500 }
      );
    }

    // Xóa Auth → public.users CASCADE (enrollment, submissions, exam_attempts…)
    const { error: deleteAuthError } = await adminClient.auth.admin.deleteUser(targetId);

    if (deleteAuthError) {
      console.error("Lỗi auth.admin.deleteUser:", deleteAuthError);
      return NextResponse.json(
        { error: "Không xóa được tài khoản Auth: " + deleteAuthError.message },
        { status: 500 }
      );
    }

    // Đảm bảo bản ghi public.users đã sạch (phòng trigger chậm)
    await adminClient.from("users").delete().eq("id", targetId);

    return NextResponse.json({
      success: true,
      message: `Đã xóa vĩnh viễn tài khoản «${target.full_name}» (${target.role}) khỏi hệ thống.`,
      deleted_id: targetId,
    });
  } catch (err: any) {
    console.error("Lỗi DELETE /api/admin/users/[id]:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ khi xóa tài khoản." },
      { status: 500 }
    );
  }
}
