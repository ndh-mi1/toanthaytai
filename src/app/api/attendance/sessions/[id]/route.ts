import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveSessionPin } from "@/lib/attendance-helpers";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/attendance/sessions/[id]
 * Báo cáo chi tiết buổi điểm danh (Tuần 3 - DoD 4.1)
 * - Trả về thông tin phiên điểm danh.
 * - Danh sách TOÀN BỘ học sinh trong lớp:
 *   + Có mặt (present): kèm distance_m và checked_at.
 *   + Ngoài vùng (out_of_range): cự ly vượt 200m.
 *   + Vắng mặt (absent): học sinh trong lớp chưa thực hiện điểm danh.
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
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
        { error: "Bạn không có quyền xem báo cáo điểm danh này." },
        { status: 403 }
      );
    }

    const { id: sessionId } = params;

    // 1. Lấy thông tin phiên điểm danh
    const { data: session, error: sessErr } = await adminSupabase
      .from("attendance_sessions")
      .select(`
        id,
        class_id,
        opened_by,
        session_lat,
        session_lng,
        radius_m,
        pin_code,
        opened_at,
        expires_at,
        classes:classes(id, name, grade, level, schedule_day, schedule_time),
        opened_by_user:users!attendance_sessions_opened_by_fkey(full_name)
      `)
      .eq("id", sessionId)
      .single();

    if (sessErr || !session) {
      return NextResponse.json(
        { error: "Không tìm thấy phiên điểm danh." },
        { status: 404 }
      );
    }

    // 2. Lấy toàn bộ danh sách học sinh được ghi danh trong lớp
    const { data: enrollments, error: enrError } = await adminSupabase
      .from("class_enrollments")
      .select(`
        student_id,
        created_at,
        student:users!class_enrollments_student_id_fkey(id, full_name, phone)
      `)
      .eq("class_id", session.class_id);

    if (enrError) {
      console.error("Lỗi lấy enrollments của session:", enrError);
    }

    // Lấy thông tin username từ auth metadata
    const { data: authData } = await adminSupabase.auth.admin.listUsers();
    const usernameMap = new Map<string, string>();
    (authData?.users || []).forEach((u) => {
      usernameMap.set(u.id, u.user_metadata?.username || u.email?.split("@")[0] || "");
    });

    // 3. Lấy tất cả bản ghi điểm danh của phiên này
    const { data: records } = await adminSupabase
      .from("attendance_records")
      .select("id, student_id, distance_m, status, checked_at")
      .eq("session_id", sessionId);

    const recordMap = new Map<string, any>();
    (records || []).forEach((r) => {
      recordMap.set(r.student_id, r);
    });

    let presentCount = 0;
    let outOfRangeCount = 0;
    let expiredCount = 0;
    let absentCount = 0;

    // 4. Ghép nối để tạo báo cáo đầy đủ
    const studentReports = (enrollments || []).map((e: any) => {
      const student = e.student;
      const rec = recordMap.get(e.student_id);

      let finalStatus: "present" | "out_of_range" | "expired" | "absent" = "absent";
      let distanceM: number | null = null;
      let checkedAt: string | null = null;

      if (rec) {
        finalStatus = rec.status;
        distanceM = rec.distance_m;
        checkedAt = rec.checked_at;

        if (rec.status === "present") presentCount++;
        else if (rec.status === "out_of_range") outOfRangeCount++;
        else if (rec.status === "expired") expiredCount++;
      } else {
        absentCount++;
      }

      const resolvedUsername =
        usernameMap.get(e.student_id) ||
        (student?.phone ? student.phone : "hocsinh");

      return {
        student_id: e.student_id,
        full_name: student?.full_name || "Học sinh",
        username: resolvedUsername,
        phone: student?.phone || null,
        status: finalStatus,
        distance_m: distanceM,
        checked_at: checkedAt,
        check_in_time: checkedAt,
      };
    });

    const totalEnrolled = studentReports.length;
    const attendanceRate =
      totalEnrolled > 0 ? Math.round((presentCount / totalEnrolled) * 100) : 0;
    const isStillActive = Date.now() < new Date(session.expires_at).getTime();

    return NextResponse.json({
      session: {
        id: session.id,
        class_id: session.class_id,
        class_name: (session as any).classes?.name || "Lớp học",
        grade: (session as any).classes?.grade,
        level: (session as any).classes?.level,
        opened_by: session.opened_by,
        opened_by_name: (session as any).opened_by_user?.full_name || "Thầy/Cô",
        session_lat: session.session_lat,
        session_lng: session.session_lng,
        radius_m: session.radius_m || 200,
        pin_code: resolveSessionPin(session.id, session.pin_code),
        opened_at: session.opened_at,
        expires_at: session.expires_at,
        is_active: isStillActive,
      },
      summary: {
        total_enrolled: totalEnrolled,
        present: presentCount,
        present_count: presentCount,
        present_rate: attendanceRate,
        attendance_rate: attendanceRate,
        out_of_range: outOfRangeCount,
        out_of_range_count: outOfRangeCount,
        expired: expiredCount,
        expired_count: expiredCount,
        absent: absentCount,
        absent_count: absentCount,
      },
      students: studentReports,
    });
  } catch (err: any) {
    console.error("Lỗi lấy báo cáo session:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ: " + (err.message || "Không thể xử lý yêu cầu") },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/attendance/sessions/[id]
 * Xóa vĩnh viễn phiên điểm danh (+ cascade attendance_records).
 * Quyền: Admin / TA.
 */
export async function DELETE(_req: NextRequest, { params }: RouteParams) {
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
        { error: "Bạn không có quyền xóa phiên điểm danh." },
        { status: 403 }
      );
    }

    const sessionId = params.id;

    const { data: session, error: findErr } = await adminSupabase
      .from("attendance_sessions")
      .select("id, class_id, classes:classes(name)")
      .eq("id", sessionId)
      .maybeSingle();

    if (findErr || !session) {
      return NextResponse.json({ error: "Không tìm thấy phiên điểm danh." }, { status: 404 });
    }

    const { error: deleteErr } = await adminSupabase
      .from("attendance_sessions")
      .delete()
      .eq("id", sessionId);

    if (deleteErr) {
      console.error("Lỗi xóa attendance_sessions:", deleteErr);
      return NextResponse.json(
        { error: "Không xóa được phiên: " + deleteErr.message },
        { status: 500 }
      );
    }

    const className = (session.classes as any)?.name || "lớp";

    return NextResponse.json({
      success: true,
      message: `Đã xóa vĩnh viễn phiên điểm danh của «${className}» (kèm toàn bộ bản ghi có mặt).`,
      deleted_id: sessionId,
    });
  } catch (err: any) {
    console.error("Lỗi DELETE attendance session:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ khi xóa phiên." },
      { status: 500 }
    );
  }
}
