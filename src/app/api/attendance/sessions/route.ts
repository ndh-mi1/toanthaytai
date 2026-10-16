import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveSessionPin } from "@/lib/attendance-helpers";

export const dynamic = "force-dynamic";

/**
 * GET /api/attendance/sessions
 * Admin/TA lấy danh sách tất cả các phiên điểm danh của trung tâm
 * - Hỗ trợ lọc theo query param `class_id`.
 * - Thống kê số lượng học sinh có mặt, ngoài vùng, và tổng sĩ số lớp.
 */
export async function GET(req: NextRequest) {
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
        { error: "Bạn không có quyền xem danh sách phiên điểm danh." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const classIdFilter = searchParams.get("class_id");

    let query = adminSupabase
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
      .order("opened_at", { ascending: false });

    if (classIdFilter) {
      query = query.eq("class_id", classIdFilter);
    }

    const { data: sessions, error: sessErr } = await query;

    if (sessErr) {
      console.error("Lỗi lấy sessions:", sessErr);
      return NextResponse.json(
        { error: "Không thể lấy danh sách phiên điểm danh." },
        { status: 500 }
      );
    }

    if (!sessions || sessions.length === 0) {
      return NextResponse.json({ sessions: [] });
    }

    const sessionIds = sessions.map((s) => s.id);
    const classIds = Array.from(new Set(sessions.map((s) => s.class_id)));

    // Lấy tổng sĩ số từng lớp
    const { data: enrollments } = await adminSupabase
      .from("class_enrollments")
      .select("class_id")
      .in("class_id", classIds);

    const enrollmentCountMap = new Map<string, number>();
    (enrollments || []).forEach((e) => {
      enrollmentCountMap.set(
        e.class_id,
        (enrollmentCountMap.get(e.class_id) || 0) + 1
      );
    });

    // Lấy các bản ghi điểm danh thuộc các phiên này
    const { data: records } = await adminSupabase
      .from("attendance_records")
      .select("session_id, status")
      .in("session_id", sessionIds);

    const recordStatsMap = new Map<
      string,
      { present: number; out_of_range: number; expired: number }
    >();

    (records || []).forEach((r) => {
      const current = recordStatsMap.get(r.session_id) || {
        present: 0,
        out_of_range: 0,
        expired: 0,
      };
      if (r.status === "present") current.present++;
      else if (r.status === "out_of_range") current.out_of_range++;
      else if (r.status === "expired") current.expired++;
      recordStatsMap.set(r.session_id, current);
    });

    const now = Date.now();

    const formattedSessions = sessions.map((s: any) => {
      const stats = recordStatsMap.get(s.id) || {
        present: 0,
        out_of_range: 0,
        expired: 0,
      };
      const totalEnrolled = enrollmentCountMap.get(s.class_id) || 0;
      const isStillActive = now < new Date(s.expires_at).getTime();

      return {
        id: s.id,
        class_id: s.class_id,
        class_name: s.classes?.name || "Lớp học",
        grade: s.classes?.grade,
        level: s.classes?.level,
        opened_by: s.opened_by,
        opened_by_name: s.opened_by_user?.full_name || "Thầy/Cô",
        session_lat: s.session_lat,
        session_lng: s.session_lng,
        radius_m: s.radius_m || 200,
        pin_code: resolveSessionPin(s.id, s.pin_code),
        opened_at: s.opened_at,
        expires_at: s.expires_at,
        is_active: isStillActive,
        status: isStillActive ? ("active" as const) : ("expired" as const),
        total_enrolled: totalEnrolled,
        present_count: stats.present,
        out_of_range_count: stats.out_of_range,
        expired_count: stats.expired,
        records_count: stats,
      };
    });

    return NextResponse.json({ sessions: formattedSessions });
  } catch (err: any) {
    console.error("Lỗi lấy danh sách sessions:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ: " + (err.message || "Không thể xử lý yêu cầu") },
      { status: 500 }
    );
  }
}
