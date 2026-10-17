import { NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isScheduleToday } from "@/lib/class-board-helpers";

export const dynamic = "force-dynamic";

/**
 * GET /api/classes/roster-board
 * Roster nhiều lớp một phát — phục vụ Bàn điều khiển ca.
 */
export async function GET() {
  try {
    const supabase = createServerClient();
    const admin = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { data: caller } = await admin
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "ta")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data: classesData, error: classesError } = await admin
      .from("classes")
      .select(
        `
        id,
        name,
        grade,
        level,
        schedule_day,
        schedule_time,
        ta_id,
        created_at,
        ta:users(id, full_name, phone)
      `
      )
      .order("grade", { ascending: true })
      .order("name", { ascending: true });

    if (classesError) {
      console.error("roster-board classes:", classesError);
      return NextResponse.json(
        { error: "Không tải được danh sách lớp." },
        { status: 500 }
      );
    }

    const classes = classesData || [];
    const classIds = classes.map((c) => c.id);

    const nowIso = new Date().toISOString();
    let activeByClass = new Map<
      string,
      { id: string; expires_at: string }
    >();

    const presentBySession = new Map<string, string[]>();

    if (classIds.length > 0) {
      const { data: activeSessions } = await admin
        .from("attendance_sessions")
        .select("id, class_id, expires_at")
        .in("class_id", classIds)
        .gt("expires_at", nowIso);

      (activeSessions || []).forEach((s) => {
        const prev = activeByClass.get(s.class_id);
        if (!prev || new Date(s.expires_at) > new Date(prev.expires_at)) {
          activeByClass.set(s.class_id, {
            id: s.id,
            expires_at: s.expires_at,
          });
        }
      });

      const sessionIds = Array.from(activeByClass.values()).map((s) => s.id);
      if (sessionIds.length > 0) {
        const { data: presentRecs } = await admin
          .from("attendance_records")
          .select("session_id, student_id")
          .in("session_id", sessionIds)
          .eq("status", "present");
        for (const r of presentRecs || []) {
          const list = presentBySession.get(r.session_id) || [];
          list.push(r.student_id);
          presentBySession.set(r.session_id, list);
        }
      }
    }

    const { data: enrollments, error: enrollError } = classIds.length
      ? await admin
          .from("class_enrollments")
          .select(
            `
            id,
            class_id,
            created_at,
            student:users!class_enrollments_student_id_fkey(
              id,
              full_name,
              phone,
              student_code,
              role
            )
          `
          )
          .in("class_id", classIds)
      : { data: [], error: null };

    if (enrollError) {
      console.error("roster-board enrollments:", enrollError);
      return NextResponse.json(
        { error: "Không tải được danh sách học sinh." },
        { status: 500 }
      );
    }

    const { data: authUsers } = await admin.auth.admin.listUsers({
      perPage: 1000,
    });
    const usernameMap = new Map<string, string>();
    for (const u of authUsers?.users || []) {
      const username =
        u.user_metadata?.username ||
        u.email?.replace("@lophoc.internal", "") ||
        "";
      usernameMap.set(u.id, username);
    }

    type BoardStudent = {
      student_id: string;
      enrollment_id: string;
      full_name: string;
      student_code: string | null;
      username: string;
      phone: string | null;
      enrolled_at: string;
    };

    const byClass = new Map<string, BoardStudent[]>();
    for (const id of classIds) byClass.set(id, []);

    for (const e of enrollments || []) {
      const student = (e as any).student;
      if (!student || student.role !== "student") continue;
      const list = byClass.get(e.class_id);
      if (!list) continue;
      list.push({
        student_id: student.id,
        enrollment_id: e.id,
        full_name: student.full_name,
        student_code: student.student_code || null,
        username: usernameMap.get(student.id) || "",
        phone: student.phone || null,
        enrolled_at: e.created_at,
      });
    }

    Array.from(byClass.values()).forEach((list) => {
      list.sort((a: BoardStudent, b: BoardStudent) => {
        const ac = (a.student_code || "").localeCompare(b.student_code || "", "vi");
        if (ac !== 0) return ac;
        return a.full_name.localeCompare(b.full_name, "vi");
      });
    });

    // Học sinh khả dụng (để xếp thêm trong drawer / cột)
    const { data: allStudents } = await admin
      .from("users")
      .select("id, full_name, phone, student_code")
      .eq("role", "student")
      .order("full_name", { ascending: true });

    const availableStudents = (allStudents || []).map((s) => ({
      id: s.id,
      full_name: s.full_name,
      phone: s.phone || null,
      student_code: s.student_code || null,
      username: usernameMap.get(s.id) || "",
    }));

    const columns = classes.map((c: any) => {
      const students = byClass.get(c.id) || [];
      const active = activeByClass.get(c.id) || null;
      return {
        class_id: c.id,
        name: c.name,
        grade: c.grade,
        level: c.level,
        schedule_day: c.schedule_day,
        schedule_time: c.schedule_time,
        ta_id: c.ta_id,
        ta_name: c.ta?.full_name
          ? String(c.ta.full_name)
              .replace(/\s*\((Trợ Giảng|TA)\)/gi, "")
              .trim()
          : null,
        enrollment_count: students.length,
        is_today: isScheduleToday(c.schedule_day),
        over_capacity: students.length > 50,
        active_session: active
          ? {
              ...active,
              present_student_ids: presentBySession.get(active.id) || [],
            }
          : null,
        students,
      };
    });

    return NextResponse.json({
      columns,
      available_students: availableStudents,
    });
  } catch (err: any) {
    console.error("GET /api/classes/roster-board:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
