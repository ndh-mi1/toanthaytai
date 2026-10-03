import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  gradeHomeworkSubmission,
  HomeworkQuestion,
  StudentQuestionAnswer,
} from "@/lib/assignment-helpers";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * POST /api/assignments/[id]/submit
 * Học sinh nộp bài tập về nhà online (hỗ trợ 3 loại câu hỏi):
 * - Server-side grading chuẩn Bộ GD&ĐT
 * - Hỗ trợ làm bài nhiều lần để ôn luyện
 * - QUY TẮC BẮT BUỘC: Chỉ lấy điểm LẦN ĐẦU TIÊN (Attempt 1) làm điểm chính thức trong sổ điểm.
 * - Kiểm tra deadline và gắn cờ is_late đỏ rực nếu nộp muộn.
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập để nộp bài." }, { status: 401 });
    }

    const { id: assignmentId } = params;
    const body = await req.json();
    const { answers } = body;

    if (!Array.isArray(answers)) {
      return NextResponse.json(
        { error: "Dữ liệu câu trả lời không đúng định dạng." },
        { status: 400 }
      );
    }

    // 1. Lấy thông tin bài tập và danh sách câu hỏi
    const { data: assignment, error: assignmentError } = await adminSupabase
      .from("assignments")
      .select("id, class_id, title, deadline, answer_key")
      .eq("id", assignmentId)
      .single();

    if (assignmentError || !assignment) {
      return NextResponse.json({ error: "Không tìm thấy bài tập." }, { status: 404 });
    }

    // 2. Kiểm tra quyền của học sinh trong lớp
    const { data: enrollment } = await adminSupabase
      .from("class_enrollments")
      .select("id")
      .eq("class_id", assignment.class_id)
      .eq("student_id", user.id)
      .single();

    const { data: userProfile } = await adminSupabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!enrollment && userProfile?.role !== "admin") {
      return NextResponse.json(
        { error: "Bạn không thuộc danh sách học sinh của lớp học này." },
        { status: 403 }
      );
    }

    // 3. Tiến hành chấm điểm phía Server (Server-Side Grading)
    const questions: HomeworkQuestion[] = Array.isArray(assignment.answer_key)
      ? assignment.answer_key
      : [];

    const grading = gradeHomeworkSubmission(answers as StudentQuestionAnswer[], questions);

    // 4. Kiểm tra nộp đúng hạn hay nộp muộn
    const deadlineTime = new Date(assignment.deadline).getTime();
    const submitTime = Date.now();
    const isLate = submitTime > deadlineTime;

    // 5. Kiểm tra lịch sử nộp bài trước đó
    const { data: existingSub } = await adminSupabase
      .from("submissions")
      .select("id, score, is_late, answers, submitted_at")
      .eq("assignment_id", assignmentId)
      .eq("student_id", user.id)
      .maybeSingle();

    let attemptNumber = 1;
    let officialScore = grading.score;
    let submissionIsLate = isLate;
    let history: any[] = [];
    let officialAttempt: any = null;

    const currentAttemptRecord = {
      attempt_number: 1,
      score: grading.score,
      raw_score: grading.raw_score,
      max_raw_score: grading.max_raw_score,
      total_questions: grading.total_questions,
      correct_questions_count: grading.correct_questions_count,
      is_late: isLate,
      submitted_at: new Date(submitTime).toISOString(),
      details: grading.details,
      answers: answers,
    };

    if (existingSub) {
      // Đã nộp từ trước -> Đây là lần làm lại (Attempt 2, 3...)
      const existingAnswers = existingSub.answers;
      if (existingAnswers && Array.isArray(existingAnswers.history)) {
        history = [...existingAnswers.history];
      } else if (Array.isArray(existingAnswers)) {
        history = [
          {
            attempt_number: 1,
            score: existingSub.score,
            is_late: existingSub.is_late,
            submitted_at: existingSub.submitted_at,
            answers: existingAnswers,
          },
        ];
      }

      attemptNumber = history.length + 1;
      currentAttemptRecord.attempt_number = attemptNumber;

      // QUY TẮC CỐT LÕI: Giữ nguyên điểm của lần đầu tiên (Attempt 1)
      officialScore = existingSub.score;
      submissionIsLate = existingSub.is_late;
      officialAttempt = existingAnswers?.official_attempt || history[0] || currentAttemptRecord;

      history.push(currentAttemptRecord);
    } else {
      // Lần đầu tiên nộp bài (Attempt 1)
      attemptNumber = 1;
      currentAttemptRecord.attempt_number = 1;
      officialScore = grading.score;
      submissionIsLate = isLate;
      officialAttempt = currentAttemptRecord;
      history = [currentAttemptRecord];
    }

    const answersPayload = {
      official_attempt: officialAttempt,
      history: history,
    };

    // 6. Lưu vào bảng submissions
    const { data: submission, error: submitError } = await adminSupabase
      .from("submissions")
      .upsert(
        {
          assignment_id: assignmentId,
          student_id: user.id,
          answers: answersPayload,
          score: officialScore, // Lưu điểm chính thức của Lần 1
          is_late: submissionIsLate,
          submitted_at: existingSub ? existingSub.submitted_at : new Date(submitTime).toISOString(),
        },
        { onConflict: "assignment_id,student_id" }
      )
      .select()
      .single();

    if (submitError) {
      console.error("Lỗi lưu submission:", submitError);
      return NextResponse.json(
        { error: "Không thể lưu kết quả bài làm: " + submitError.message },
        { status: 500 }
      );
    }

    let message = "";
    if (attemptNumber === 1) {
      message = isLate
        ? `Đã nộp bài thành công (Cảnh báo: Nộp muộn sau Deadline)! Điểm chính thức: ${officialScore}/10`
        : `Chúc mừng bạn đã hoàn thành bài tập đúng hạn! Điểm chính thức: ${officialScore}/10`;
    } else {
      message = `Bạn đã hoàn thành lượt làm bài thứ ${attemptNumber} với ${grading.score}/10 điểm! (Lưu ý: Điểm chính thức lưu vào sổ điểm là Lần 1: ${officialScore}/10).`;
    }

    return NextResponse.json({
      success: true,
      message,
      result: {
        submission_id: submission.id,
        attempt_number: attemptNumber,
        score: grading.score,
        official_score: officialScore,
        correct_questions_count: grading.correct_questions_count,
        total_questions: grading.total_questions,
        is_late: isLate,
        submitted_at: currentAttemptRecord.submitted_at,
        details: grading.details,
        total_attempts: history.length,
        history: history,
      },
    });
  } catch (err: any) {
    console.error("Lỗi POST /api/assignments/[id]/submit:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ nội bộ." }, { status: 500 });
  }
}
