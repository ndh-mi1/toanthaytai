import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: { id: string };
}

/**
 * GET /api/admin/students/[id]/snapshot
 * Hồ sơ nhanh Phase 1: ca đang học, điểm danh gần đây, BTVN chưa nộp / muộn.
 */
export async function GET(_req: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createClient();
    const admin = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: caller } = await admin
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "ta")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const studentId = params.id;

    const { data: student, error: studentErr } = await admin
      .from("users")
      .select("id, full_name, phone, student_code, role")
      .eq("id", studentId)
      .single();

    if (studentErr || !student || student.role !== "student") {
      return NextResponse.json(
        { error: "Không tìm thấy học sinh." },
        { status: 404 }
      );
    }

    const { data: enrollments } = await admin
      .from("class_enrollments")
      .select(
        `
        class_id,
        classes:classes(id, name, grade, schedule_day, schedule_time)
      `
      )
      .eq("student_id", studentId);

    const classIds = (enrollments || []).map((e) => e.class_id);
    const classes = (enrollments || []).map((e: any) => ({
      class_id: e.class_id,
      name: e.classes?.name || "Lớp",
      grade: e.classes?.grade,
      schedule_day: e.classes?.schedule_day || null,
      schedule_time: e.classes?.schedule_time || null,
    }));

    // Điểm danh gần đây (tối đa 8 bản ghi)
    let recentAttendance: {
      session_id: string;
      class_name: string;
      status: string;
      distance_m: number | null;
      checked_at: string;
    }[] = [];

    if (classIds.length > 0) {
      const { data: records } = await admin
        .from("attendance_records")
        .select("session_id, status, distance_m, checked_at")
        .eq("student_id", studentId)
        .order("checked_at", { ascending: false })
        .limit(8);

      const sessionIds = (records || []).map((r) => r.session_id);
      const { data: sessions } =
        sessionIds.length > 0
          ? await admin
              .from("attendance_sessions")
              .select("id, class_id, classes:classes(name)")
              .in("id", sessionIds)
          : { data: [] as any[] };

      const sessionNameMap = new Map<string, string>();
      (sessions || []).forEach((s: any) => {
        sessionNameMap.set(s.id, s.classes?.name || "Lớp");
      });

      recentAttendance = (records || []).map((r: any) => ({
        session_id: r.session_id,
        class_name: sessionNameMap.get(r.session_id) || "Lớp",
        status: r.status,
        distance_m: r.distance_m,
        checked_at: r.checked_at,
      }));
    }

    // BTVN của các lớp: chưa nộp / nộp muộn
    type HwItem = {
      id: string;
      title: string;
      class_id: string;
      class_name: string;
      deadline: string;
      has_submitted: boolean;
      is_late: boolean | null;
      score: number | null;
    };

    let homework: HwItem[] = [];
    if (classIds.length > 0) {
      const { data: assignments } = await admin
        .from("assignments")
        .select(
          `
          id,
          title,
          class_id,
          deadline,
          classes:classes(name)
        `
        )
        .in("class_id", classIds)
        .order("deadline", { ascending: true });

      const assignmentIds = (assignments || []).map((a) => a.id);
      const { data: subs } =
        assignmentIds.length > 0
          ? await admin
              .from("submissions")
              .select("assignment_id, score, is_late, submitted_at")
              .eq("student_id", studentId)
              .in("assignment_id", assignmentIds)
          : { data: [] as any[] };

      const subMap = new Map<string, any>();
      (subs || []).forEach((s) => subMap.set(s.assignment_id, s));

      homework = (assignments || []).map((a: any) => {
        const sub = subMap.get(a.id);
        return {
          id: a.id,
          title: a.title,
          class_id: a.class_id,
          class_name: a.classes?.name || "Lớp",
          deadline: a.deadline,
          has_submitted: !!sub,
          is_late: sub ? !!sub.is_late : null,
          score: sub ? Number(sub.score) : null,
        };
      });
    }

    const now = Date.now();
    const pendingHomework = homework.filter((h) => !h.has_submitted);
    const overdueHomework = pendingHomework.filter(
      (h) => new Date(h.deadline).getTime() < now
    );
    const lateSubmitted = homework.filter((h) => h.has_submitted && h.is_late);

    return NextResponse.json({
      student: {
        id: student.id,
        full_name: student.full_name,
        phone: student.phone,
        student_code: student.student_code,
      },
      classes,
      recent_attendance: recentAttendance,
      homework_summary: {
        pending_count: pendingHomework.length,
        overdue_count: overdueHomework.length,
        late_submitted_count: lateSubmitted.length,
        pending: pendingHomework.slice(0, 6),
        overdue: overdueHomework.slice(0, 6),
      },
    });
  } catch (err: any) {
    console.error("GET student snapshot:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
