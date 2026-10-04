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
 * POST /api/attendance/sessions/[id]/manual-checkin
 * Tính năng Duyệt Tay Điểm Danh (Dành cho Admin & Trợ Giảng)
 * - Xử lý trường hợp học sinh không mang điện thoại, hết pin, lỗi GPS, học bù.
 * - Cho phép duyệt có mặt (action = "present") hoặc hủy duyệt về vắng mặt (action = "remove").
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

    // 1. Kiểm tra quyền Admin / TA
    const { data: caller } = await adminSupabase
      .from("users")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "ta")) {
      return NextResponse.json(
        { error: "Chỉ Admin và Trợ giảng mới có quyền duyệt điểm danh tay." },
        { status: 403 }
      );
    }

    const { id: sessionId } = params;
    const body = await req.json();
    const student_id = body.student_id;
    const reason = body.reason || "Duyệt tay trực tiếp tại lớp";
    const action = body.action || "present"; // "present" | "remove"

    if (!student_id) {
      return NextResponse.json(
        { error: "Thiếu thông tin học sinh (student_id)." },
        { status: 400 }
      );
    }

    // 2. Kiểm tra phiên điểm danh tồn tại
    const { data: session, error: sessErr } = await adminSupabase
      .from("attendance_sessions")
      .select("id, class_id")
      .eq("id", sessionId)
      .single();

    if (sessErr || !session) {
      return NextResponse.json(
        { error: "Không tìm thấy phiên điểm danh." },
        { status: 404 }
      );
    }

    // 3. Thực hiện thao tác
    if (action === "remove") {
      // Hủy kết quả điểm danh -> chuyển lại thành vắng mặt
      const { error: delErr } = await adminSupabase
        .from("attendance_records")
        .delete()
        .eq("session_id", sessionId)
        .eq("student_id", student_id);

      if (delErr) {
        console.error("Lỗi xóa attendance record:", delErr);
        return NextResponse.json(
          { error: "Không thể hủy điểm danh của học sinh." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        action: "remove",
        message: "Đã hủy điểm danh thành công. Học sinh trở về trạng thái vắng mặt.",
      });
    }

    // Duyệt có mặt (present)
    const nowIso = new Date().toISOString();
    const { data: updatedRecord, error: upsertErr } = await adminSupabase
      .from("attendance_records")
      .upsert(
        {
          session_id: sessionId,
          student_id: student_id,
          distance_m: 0,
          status: "present",
          checked_at: nowIso,
        },
        { onConflict: "session_id,student_id" }
      )
      .select()
      .single();

    if (upsertErr) {
      console.error("Lỗi upsert manual check-in record:", upsertErr);
      return NextResponse.json(
        { error: "Không thể lưu bản ghi duyệt tay. Vui lòng thử lại." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      action: "present",
      message: `Đã duyệt có mặt thành công cho học sinh (Lý do: ${reason}).`,
      record: updatedRecord,
      reason,
      approved_by: caller.full_name,
    });
  } catch (err: any) {
    console.error("Lỗi manual check-in:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ: " + (err.message || "Không thể xử lý yêu cầu") },
      { status: 500 }
    );
  }
}
