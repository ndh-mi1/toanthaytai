import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  HomeworkQuestion,
  normalizeHomeworkQuestions,
} from "@/lib/assignment-helpers";

export const dynamic = "force-dynamic";

/**
 * GET /api/exams
 * Admin/TA: danh sách đề thi + số lượt nộp.
 * Học sinh: đề thi lớp mình đã mở (opens_at <= now), không trả answer_key.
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

    const role = caller?.role || "student";
    const { searchParams } = new URL(req.url);
    const filterClassId = searchParams.get("class_id");

    if (role === "admin" || role === "ta") {
      let query = adminSupabase
        .from("exams")
        .select(
          `
          id,
          class_id,
          title,
          duration_minutes,
          opens_at,
          created_at,
          answer_key,
          class:classes(id, name, grade, level, schedule_day),
          exam_attempts(id, student_id, score, submitted_at, started_at)
        `
        )
        .order("created_at", { ascending: false });

      if (filterClassId) query = query.eq("class_id", filterClassId);

      const { data: exams, error } = await query;
      if (error) {
        console.error("Lỗi GET exams:", error);
        return NextResponse.json({ error: "Không thể tải danh sách đề thi." }, { status: 500 });
      }

      const classIds = Array.from(new Set((exams || []).map((e: any) => e.class_id)));
      const enrollmentCounts: Record<string, number> = {};
      if (classIds.length > 0) {
        const { data: enrollData } = await adminSupabase.from("class_enrollments").select("class_id");
        for (const e of enrollData || []) {
          enrollmentCounts[e.class_id] = (enrollmentCounts[e.class_id] || 0) + 1;
        }
      }

      const formatted = (exams || []).map((e: any) => {
        const key: HomeworkQuestion[] = Array.isArray(e.answer_key) ? e.answer_key : [];
        const attempts = e.exam_attempts || [];
        const submitted = attempts.filter((a: any) => a.submitted_at);
        return {
          id: e.id,
          class_id: e.class_id,
          class_name: e.class?.name || "Lớp không xác định",
          grade: e.class?.grade || 12,
          level: e.class?.level || "vừa",
          title: e.title,
          duration_minutes: e.duration_minutes,
          opens_at: e.opens_at,
          created_at: e.created_at,
          total_questions: key.length,
          attempt_count: attempts.length,
          submitted_count: submitted.length,
          total_students: enrollmentCounts[e.class_id] || 0,
          answer_key: key,
          is_open: new Date(e.opens_at).getTime() <= Date.now(),
        };
      });

      return NextResponse.json({ exams: formatted });
    }

    // Học sinh
    const { data: enrollments } = await adminSupabase
      .from("class_enrollments")
      .select("class_id")
      .eq("student_id", user.id);

    const enrolledClassIds = (enrollments || []).map((e: any) => e.class_id);
    if (enrolledClassIds.length === 0) {
      return NextResponse.json({ exams: [] });
    }

    let query = adminSupabase
      .from("exams")
      .select(
        `
        id,
        class_id,
        title,
        duration_minutes,
        opens_at,
        created_at,
        answer_key,
        class:classes(id, name, grade, level)
      `
      )
      .in("class_id", enrolledClassIds)
      .lte("opens_at", new Date().toISOString())
      .order("opens_at", { ascending: false });

    if (filterClassId && enrolledClassIds.includes(filterClassId)) {
      query = query.eq("class_id", filterClassId);
    }

    const { data: exams, error } = await query;
    if (error) {
      console.error("Lỗi GET exams student:", error);
      return NextResponse.json({ error: "Không thể tải đề thi." }, { status: 500 });
    }

    const examIds = (exams || []).map((e: any) => e.id);
    const { data: myAttempts } = await adminSupabase
      .from("exam_attempts")
      .select("id, exam_id, score, submitted_at, started_at, deadline_at")
      .in("exam_id", examIds.length ? examIds : ["00000000-0000-0000-0000-000000000000"])
      .eq("student_id", user.id);

    const attemptMap = new Map<string, any>();
    for (const a of myAttempts || []) attemptMap.set(a.exam_id, a);

    const formatted = (exams || []).map((e: any) => {
      const key = Array.isArray(e.answer_key) ? e.answer_key : [];
      const my = attemptMap.get(e.id) || null;
      return {
        id: e.id,
        class_id: e.class_id,
        class_name: e.class?.name || "Lớp học",
        grade: e.class?.grade || 12,
        level: e.class?.level || "vừa",
        title: e.title,
        duration_minutes: e.duration_minutes,
        opens_at: e.opens_at,
        created_at: e.created_at,
        total_questions: key.length,
        attempt: my
          ? {
              id: my.id,
              score: my.score,
              submitted_at: my.submitted_at,
              started_at: my.started_at,
              deadline_at: my.deadline_at,
              is_submitted: !!my.submitted_at,
              in_progress: !my.submitted_at,
            }
          : null,
      };
    });

    return NextResponse.json({ exams: formatted });
  } catch (err: any) {
    console.error("Lỗi GET /api/exams:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ." }, { status: 500 });
  }
}

/**
 * POST /api/exams — Admin/TA tạo đề thi
 * Body: class_id, title, duration_minutes, opens_at, questions | answer_key
 */
export async function POST(req: NextRequest) {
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
      return NextResponse.json({ error: "Bạn không có quyền tạo đề thi." }, { status: 403 });
    }

    const body = await req.json();
    const { class_id, title, duration_minutes, opens_at } = body;
    const rawQuestions = body.questions || body.answer_key;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Tiêu đề đề thi không được để trống." }, { status: 400 });
    }
    if (!class_id) {
      return NextResponse.json({ error: "Vui lòng chọn lớp học." }, { status: 400 });
    }
    const duration = Number(duration_minutes);
    if (!Number.isFinite(duration) || duration < 1 || duration > 300) {
      return NextResponse.json(
        { error: "Thời gian làm bài phải từ 1 đến 300 phút." },
        { status: 400 }
      );
    }
    if (!opens_at) {
      return NextResponse.json({ error: "Vui lòng chọn thời điểm mở đề." }, { status: 400 });
    }
    if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
      return NextResponse.json({ error: "Đề thi cần ít nhất 1 câu hỏi." }, { status: 400 });
    }

    const { data: targetClass, error: classError } = await adminSupabase
      .from("classes")
      .select("id, name")
      .eq("id", class_id)
      .single();

    if (classError || !targetClass) {
      return NextResponse.json({ error: "Lớp học không tồn tại." }, { status: 404 });
    }

    const formattedQuestions = normalizeHomeworkQuestions(rawQuestions);

    const { data: newExam, error: insertError } = await adminSupabase
      .from("exams")
      .insert({
        class_id,
        title: title.trim(),
        duration_minutes: Math.round(duration),
        opens_at: new Date(opens_at).toISOString(),
        answer_key: formattedQuestions,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Lỗi insert exam:", insertError);
      return NextResponse.json(
        { error: "Không thể tạo đề thi: " + insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Đã tạo đề thi "${newExam.title}" cho lớp "${targetClass.name}".`,
      exam: newExam,
    });
  } catch (err: any) {
    console.error("Lỗi POST /api/exams:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ." }, { status: 500 });
  }
}
