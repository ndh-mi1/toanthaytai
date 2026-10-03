import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
    studentId: string;
  };
}

/**
 * DELETE /api/classes/[id]/enrollments/[studentId]
 * Xóa học sinh ra khỏi lớp học
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const { data: caller } = await adminSupabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "ta")) {
      return NextResponse.json(
        { error: "Bạn không có quyền thực hiện thao tác này." },
        { status: 403 }
      );
    }

    const { id: classId, studentId } = params;

    const { error: deleteError } = await adminSupabase
      .from("class_enrollments")
      .delete()
      .eq("class_id", classId)
      .eq("student_id", studentId);

    if (deleteError) {
      console.error("Lỗi xóa student khỏi class:", deleteError);
      return NextResponse.json(
        { error: "Không thể gỡ học sinh khỏi lớp: " + deleteError.message },
        { status: 500 }
      );
    }

    // Lấy lại sĩ số sau khi xóa
    const { count: currentTotal } = await adminSupabase
      .from("class_enrollments")
      .select("*", { count: "exact", head: true })
      .eq("class_id", classId);

    return NextResponse.json({
      message: "Đã gỡ học sinh khỏi lớp thành công.",
      current_total: currentTotal || 0,
    });
  } catch (err: any) {
    console.error("Lỗi API DELETE enrollment student:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
