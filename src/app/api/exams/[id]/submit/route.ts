import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  gradeHomeworkSubmission,
  HomeworkQuestion,
  StudentQuestionAnswer,
} from "@/lib/assignment-helpers";
import { answersToArray, isWithinExamSubmitWindow } from "@/lib/exam-helpers";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: { id: string };
}

/**
 * POST /api/exams/[id]/submit
 * ADR-04: Chỉ tin giờ server. Chấp nhận đến deadline_at + 30s.
 * Chấm server-side, khóa submitted_at — không làm lại.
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

    const body = await req.json().catch(() => ({}));
    const clientAnswers = Array.isArray(body?.answers) ? body.answers : null;

    const { data: exam, error: examError } = await adminSupabase
      .from("exams")
      .select("id, title, answer_key")
      .eq("id", params.id)
      .single();

    if (examError || !exam) {
      return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
    }

    const { data: attempt, error: attemptError } = await adminSupabase
      .from("exam_attempts")
      .select("id, deadline_at, submitted_at, answers, score")
      .eq("exam_id", params.id)
      .eq("student_id", user.id)
      .maybeSingle();

    if (attemptError || !attempt) {
      return NextResponse.json({ error: "Bạn chưa bắt đầu bài thi này." }, { status: 404 });
    }

    if (attempt.submitted_at) {
      return NextResponse.json(
        {
          success: true,
          already_submitted: true,
          message: "Bài thi đã được nộp trước đó.",
          result: {
            score: attempt.score,
            submitted_at: attempt.submitted_at,
          },
        },
        { status: 200 }
      );
    }

    if (!isWithinExamSubmitWindow(attempt.deadline_at)) {
      // Vẫn chốt bài với answers đã autosave (quá grace) — ADR-04 auto thu
      // Nhưng vẫn cho phép nếu client gửi muộn hơn grace: dùng bản autosave
    }

    const withinWindow = isWithinExamSubmitWindow(attempt.deadline_at);
    const answers: StudentQuestionAnswer[] = withinWindow && clientAnswers
      ? clientAnswers
      : (answersToArray(attempt.answers) as StudentQuestionAnswer[]);

    // Nếu quá grace và không có autosave → vẫn chấm với mảng rỗng / last save
    if (!withinWindow && (!answers || answers.length === 0) && clientAnswers) {
      // Quá muộn: chỉ dùng autosave; bỏ qua clientAnswers nếu muốn chặt
    }

    const questions: HomeworkQuestion[] = Array.isArray(exam.answer_key) ? exam.answer_key : [];
    const grading = gradeHomeworkSubmission(answers, questions);
    const submittedAt = new Date().toISOString();

    const { data: updated, error: updateError } = await adminSupabase
      .from("exam_attempts")
      .update({
        answers,
        score: grading.score,
        submitted_at: submittedAt,
      })
      .eq("id", attempt.id)
      .is("submitted_at", null)
      .select("id, score, submitted_at")
      .maybeSingle();

    if (updateError) {
      console.error("Lỗi submit exam:", updateError);
      return NextResponse.json(
        { error: "Không thể nộp bài: " + updateError.message },
        { status: 500 }
      );
    }

    if (!updated) {
      // Race: đã nộp bởi request khác
      const { data: again } = await adminSupabase
        .from("exam_attempts")
        .select("score, submitted_at")
        .eq("id", attempt.id)
        .single();
      return NextResponse.json({
        success: true,
        already_submitted: true,
        message: "Bài thi đã được nộp.",
        result: { score: again?.score, submitted_at: again?.submitted_at },
      });
    }

    const lateNote = !withinWindow
      ? " (Thu bài tự động sau hạn + độ trễ mạng; dùng bản đã lưu gần nhất.)"
      : "";

    return NextResponse.json({
      success: true,
      message: `Đã nộp bài thi "${exam.title}". Điểm: ${grading.score}/10.${lateNote}`,
      result: {
        attempt_id: updated.id,
        score: grading.score,
        raw_score: grading.raw_score,
        max_raw_score: grading.max_raw_score,
        correct_questions_count: grading.correct_questions_count,
        total_questions: grading.total_questions,
        submitted_at: updated.submitted_at,
        details: grading.details,
        used_autosave_only: !withinWindow,
      },
    });
  } catch (err: any) {
    console.error("Lỗi POST submit exam:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ." }, { status: 500 });
  }
}
