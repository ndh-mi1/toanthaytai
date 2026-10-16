import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveSessionPin } from "@/lib/attendance-helpers";

export const dynamic = "force-dynamic";

/**
 * GET /api/attendance/active
 * Lấy danh sách các phiên điểm danh đang mở dành riêng cho học sinh đang đăng nhập
 * - Chỉ trả về phiên thuộc các lớp mà học sinh đã ghi danh (`class_enrollments`).
 * - Kèm theo trạng thái đã điểm danh hay chưa (`attendance_records`).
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

    const { data: userProfile } = await adminSupabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    // 1. Lấy danh sách lớp của học sinh
    let enrolledClassIds: string[] = [];

    if (userProfile?.role === "admin" || userProfile?.role === "ta") {
      // Admin/TA có thể thấy tất cả các phiên đang mở
      const { data: allClasses } = await adminSupabase
        .from("classes")
        .select("id");
      enrolledClassIds = (allClasses || []).map((c) => c.id);
    } else {
      const { data: enrollments } = await adminSupabase
        .from("class_enrollments")
        .select("class_id")
        .eq("student_id", user.id);
      enrolledClassIds = (enrollments || []).map((e) => e.class_id);
    }

    if (enrolledClassIds.length === 0) {
      return NextResponse.json({ active_sessions: [] });
    }

    const nowIso = new Date().toISOString();

    // 2. Tìm các phiên điểm danh đang mở (chưa quá expires_at) thuộc các lớp trên
    const { data: activeSessions, error: sessErr } = await adminSupabase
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
      .in("class_id", enrolledClassIds)
      .gt("expires_at", nowIso)
      .order("opened_at", { ascending: false });

    if (sessErr) {
      console.error("Lỗi lấy active attendance_sessions:", sessErr);
      return NextResponse.json(
        { error: "Không thể lấy thông tin phiên điểm danh." },
        { status: 500 }
      );
    }

    if (!activeSessions || activeSessions.length === 0) {
      return NextResponse.json({ active_sessions: [] });
    }

    // 3. Lấy bản ghi điểm danh của học sinh cho các phiên này (nếu đã điểm danh)
    const sessionIds = activeSessions.map((s) => s.id);
    const { data: myRecords } = await adminSupabase
      .from("attendance_records")
      .select("id, session_id, student_id, distance_m, status, checked_at")
      .in("session_id", sessionIds)
      .eq("student_id", user.id);

    const recordMap = new Map<string, any>();
    (myRecords || []).forEach((r) => {
      recordMap.set(r.session_id, r);
    });

    const isStaff =
      userProfile?.role === "admin" || userProfile?.role === "ta";

    // Học sinh: không trả pin_code (nhập từ bảng lớp / quét QR). Staff: trả PIN để chiếu.
    const result = activeSessions.map((s: any) => ({
      id: s.id,
      class_id: s.class_id,
      class_name: s.classes?.name || "Lớp học",
      grade: s.classes?.grade,
      level: s.classes?.level,
      opened_by_name: s.opened_by_user?.full_name || "Thầy/Cô",
      radius_m: s.radius_m || 200,
      ...(isStaff
        ? { pin_code: resolveSessionPin(s.id, s.pin_code) }
        : {}),
      opened_at: s.opened_at,
      expires_at: s.expires_at,
      my_record: recordMap.get(s.id) || null,
      student_record: recordMap.get(s.id) || null,
      has_checked_in: recordMap.has(s.id),
    }));

    return NextResponse.json({ active_sessions: result, sessions: result });
  } catch (err: any) {
    console.error("Lỗi lấy active sessions:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ: " + (err.message || "Không thể xử lý yêu cầu") },
      { status: 500 }
    );
  }
}
