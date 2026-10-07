import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  HomeworkQuestion,
  maskQuestionsForStudent,
} from "@/lib/assignment-helpers";
import { answersToArray } from "@/lib/exam-helpers";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: { id: string };
}

/**
 * POST /api/exams/[id]/start
 * ADR-04: Server chốt started_at + deadline_at. Không tin giờ client.
 * Nếu đã bắt đầu chưa nộp → resume. Nếu đã nộp → từ chối.
 */
export async function POST(_req: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const examId = params.id;

    const { data: exam, error: examError } = await adminSupabase
      .from("exams")
      .select("id, class_id, title, duration_minutes, opens_at, answer_key")
      .eq("id", examId)
      .single();

    if (examError || !exam) {
      return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
    }

    if (new Date(exam.opens_at).getTime() > Date.now()) {
      return NextResponse.json({ error: "Đề thi chưa đến giờ mở." }, { status: 403 });
    }

    const { data: enrolled } = await adminSupabase
      .from("class_enrollments")
      .select("id")
      .eq("class_id", exam.class_id)
      .eq("student_id", user.id)
      .maybeSingle();

    const { data: profile } = await adminSupabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!enrolled && profile?.role !== "admin") {
      return NextResponse.json(
        { error: "Bạn không thuộc danh sách học sinh của lớp này." },
        { status: 403 }
      );
    }

    const questions: HomeworkQuestion[] = Array.isArray(exam.answer_key) ? exam.answer_key : [];
    if (questions.length === 0) {
      return NextResponse.json({ error: "Đề thi chưa có câu hỏi." }, { status: 400 });
    }

    const { data: existing } = await adminSupabase
      .from("exam_attempts")
      .select("id, started_at, deadline_at, answers, score, submitted_at")
      .eq("exam_id", examId)
      .eq("student_id", user.id)
      .maybeSingle();

    if (existing?.submitted_at) {
      return NextResponse.json(
        {
          error: "Bạn đã nộp bài thi này. Không thể làm lại.",
          result: {
            score: existing.score,
            submitted_at: existing.submitted_at,
          },
        },
        { status: 409 }
      );
    }

    let attempt = existing;

    if (!attempt) {
      const startedAt = new Date();
      const deadlineAt = new Date(startedAt.getTime() + exam.duration_minutes * 60 * 1000);

      const { data: created, error: insertError } = await adminSupabase
        .from("exam_attempts")
        .insert({
          exam_id: examId,
          student_id: user.id,
          started_at: startedAt.toISOString(),
          deadline_at: deadlineAt.toISOString(),
          answers: [],
        })
        .select("id, started_at, deadline_at, answers, score, submitted_at")
        .single();

      if (insertError || !created) {
        // Race: unique constraint → fetch again
        if (insertError?.code === "23505") {
          const { data: raced } = await adminSupabase
            .from("exam_attempts")
            .select("id, started_at, deadline_at, answers, score, submitted_at")
            .eq("exam_id", examId)
            .eq("student_id", user.id)
            .single();
          attempt = raced;
        } else {
          console.error("Lỗi tạo exam_attempt:", insertError);
          return NextResponse.json(
            { error: "Không thể bắt đầu bài thi: " + (insertError?.message || "") },
            { status: 500 }
          );
        }
      } else {
        attempt = created;
      }
    }

    if (!attempt) {
      return NextResponse.json({ error: "Không thể khởi tạo phiên thi." }, { status: 500 });
    }

    const serverNow = new Date().toISOString();

    return NextResponse.json({
      success: true,
      resumed: !!existing,
      server_now: serverNow,
      attempt: {
        id: attempt.id,
        started_at: attempt.started_at,
        deadline_at: attempt.deadline_at,
        answers: answersToArray(attempt.answers),
      },
      exam: {
        id: exam.id,
        title: exam.title,
        duration_minutes: exam.duration_minutes,
        total_questions: questions.length,
        questions: maskQuestionsForStudent(questions),
      },
    });
  } catch (err: any) {
    console.error("Lỗi POST /api/exams/[id]/start:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ." }, { status: 500 });
  }
}
