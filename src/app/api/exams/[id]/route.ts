import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  HomeworkQuestion,
  maskQuestionsForStudent,
} from "@/lib/assignment-helpers";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: { id: string };
}

/**
 * GET /api/exams/[id]
 * Staff: full answer_key. Student: metadata only (không trả câu hỏi — phải qua /start).
 */
export async function GET(_req: NextRequest, { params }: RouteParams) {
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
    const examId = params.id;

    const { data: exam, error } = await adminSupabase
      .from("exams")
      .select(
        `
        id, class_id, title, duration_minutes, opens_at, created_at, answer_key,
        class:classes(id, name, grade, level)
      `
      )
      .eq("id", examId)
      .single();

    if (error || !exam) {
      return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
    }

    const answerKey: HomeworkQuestion[] = Array.isArray(exam.answer_key) ? exam.answer_key : [];

    if (role === "admin" || role === "ta") {
      const { data: attempts } = await adminSupabase
        .from("exam_attempts")
        .select(
          `
          id, student_id, started_at, deadline_at, score, submitted_at,
          student:users!exam_attempts_student_id_fkey(id, full_name, phone)
        `
        )
        .eq("exam_id", examId)
        .order("submitted_at", { ascending: false, nullsFirst: false });

      return NextResponse.json({
        exam: {
          ...exam,
          total_questions: answerKey.length,
          questions: answerKey,
          answer_key: answerKey,
          attempts: attempts || [],
        },
      });
    }

    const { data: enrolled } = await adminSupabase
      .from("class_enrollments")
      .select("id")
      .eq("class_id", exam.class_id)
      .eq("student_id", user.id)
      .maybeSingle();

    if (!enrolled) {
      return NextResponse.json({ error: "Bạn không thuộc lớp của đề thi này." }, { status: 403 });
    }

    if (new Date(exam.opens_at).getTime() > Date.now()) {
      return NextResponse.json({ error: "Đề thi chưa đến giờ mở." }, { status: 403 });
    }

    const { data: attempt } = await adminSupabase
      .from("exam_attempts")
      .select("id, started_at, deadline_at, score, submitted_at, answers")
      .eq("exam_id", examId)
      .eq("student_id", user.id)
      .maybeSingle();

    return NextResponse.json({
      exam: {
        id: exam.id,
        class_id: exam.class_id,
        class_name: (exam.class as any)?.name,
        grade: (exam.class as any)?.grade,
        title: exam.title,
        duration_minutes: exam.duration_minutes,
        opens_at: exam.opens_at,
        total_questions: answerKey.length,
        // Chỉ trả câu hỏi đã làm (đã nộp) kèm chi tiết chấm; đang làm thì dùng /start
        questions:
          attempt?.submitted_at
            ? maskQuestionsForStudent(answerKey)
            : undefined,
        attempt: attempt
          ? {
              id: attempt.id,
              started_at: attempt.started_at,
              deadline_at: attempt.deadline_at,
              score: attempt.score,
              submitted_at: attempt.submitted_at,
              is_submitted: !!attempt.submitted_at,
            }
          : null,
      },
    });
  } catch (err: any) {
    console.error("Lỗi GET /api/exams/[id]:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ." }, { status: 500 });
  }
}

/**
 * DELETE /api/exams/[id] — Admin/TA xóa đề (chỉ khi chưa có ai nộp)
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
      return NextResponse.json({ error: "Không có quyền xóa đề thi." }, { status: 403 });
    }

    const { count } = await adminSupabase
      .from("exam_attempts")
      .select("id", { count: "exact", head: true })
      .eq("exam_id", params.id)
      .not("submitted_at", "is", null);

    if ((count || 0) > 0) {
      return NextResponse.json(
        { error: "Không thể xóa đề thi đã có học sinh nộp bài." },
        { status: 400 }
      );
    }

    const { error } = await adminSupabase.from("exams").delete().eq("id", params.id);
    if (error) {
      return NextResponse.json({ error: "Không thể xóa: " + error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "Đã xóa đề thi." });
  } catch (err: any) {
    console.error("Lỗi DELETE /api/exams/[id]:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ." }, { status: 500 });
  }
}
