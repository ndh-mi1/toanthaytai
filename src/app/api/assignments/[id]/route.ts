import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { gradeHomeworkSubmission, HomeworkQuestion } from "@/lib/assignment-helpers";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/assignments/[id]
 * Lấy thông tin chi tiết một bài tập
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

    const role = caller?.role || "student";
    const { id: assignmentId } = params;

    const { data: assignment, error } = await adminSupabase
      .from("assignments")
      .select(`
        id,
        class_id,
        title,
        question_file_url,
        deadline,
        created_at,
        answer_key,
        class:classes(id, name, grade, level, schedule_day)
      `)
      .eq("id", assignmentId)
      .single();

    if (error || !assignment) {
      return NextResponse.json({ error: "Không tìm thấy bài tập." }, { status: 404 });
    }

    const answerKey: HomeworkQuestion[] = Array.isArray(assignment.answer_key) ? assignment.answer_key : [];

    if (role === "admin" || role === "ta") {
      return NextResponse.json({
        assignment: {
          ...assignment,
          total_questions: answerKey.length,
          questions: answerKey,
          answer_key: answerKey,
        },
      });
    }

    // Đối với học sinh: kiểm tra xem có học lớp này không
    const { data: enrolled } = await adminSupabase
      .from("class_enrollments")
      .select("id")
      .eq("class_id", assignment.class_id)
      .eq("student_id", user.id)
      .single();

    if (!enrolled) {
      return NextResponse.json(
        { error: "Bạn không có quyền truy cập bài tập của lớp này." },
        { status: 403 }
      );
    }

    // BẢO MẬT: Chuẩn bị bộ câu hỏi đã CHE ĐÁP ÁN ĐÚNG gửi về cho học sinh
    const maskedQuestions = answerKey.map((q: HomeworkQuestion) => {
      if (q.type === "dung_sai") {
        return {
          id: q.id,
          type: "dung_sai" as const,
          content: q.content,
          image_url: q.image_url,
          points: q.points,
          sub_questions: (q.sub_questions || []).map((sub) => ({
            sub_id: sub.sub_id,
            content: sub.content,
          })),
        };
      }

      if (q.type === "tra_loi_ngan") {
        return {
          id: q.id,
          type: "tra_loi_ngan" as const,
          content: q.content,
          image_url: q.image_url,
          points: q.points,
        };
      }

      // trac_nghiem
      return {
        id: q.id,
        type: "trac_nghiem" as const,
        content: q.content,
        image_url: q.image_url,
        options: q.options,
        points: q.points,
      };
    });

    // Lấy bài nộp của học sinh (nếu đã nộp)
    const { data: submission } = await adminSupabase
      .from("submissions")
      .select("id, score, is_late, submitted_at, answers")
      .eq("assignment_id", assignmentId)
      .eq("student_id", user.id)
      .single();

    let submissionWithDetails = null;
    if (submission) {
      const answersObj = submission.answers;
      const historyList: any[] = Array.isArray(answersObj?.history)
        ? answersObj.history
        : [];

      const officialAttempt = answersObj?.official_attempt || historyList[0] || null;
      const latestAttempt = historyList.length > 0
        ? historyList[historyList.length - 1]
        : officialAttempt;

      submissionWithDetails = {
        id: submission.id,
        score: submission.score, // Điểm chính thức (Lần 1)
        official_score: submission.score,
        is_late: submission.is_late,
        submitted_at: submission.submitted_at,
        total_attempts: Math.max(historyList.length, 1),
        official_attempt: officialAttempt,
        latest_attempt: latestAttempt,
        history: historyList,
      };
    }

    return NextResponse.json({
      assignment: {
        id: assignment.id,
        class_id: assignment.class_id,
        class_name: (assignment.class as any)?.name || "Lớp học",
        title: assignment.title,
        question_file_url: assignment.question_file_url,
        deadline: assignment.deadline,
        created_at: assignment.created_at,
        total_questions: answerKey.length,
        questions: maskedQuestions, // Danh sách câu hỏi đã che đáp án
        has_submitted: !!submission,
        submission: submissionWithDetails,
      },
    });
  } catch (err: any) {
    console.error("Lỗi GET /api/assignments/[id]:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ nội bộ." }, { status: 500 });
  }
}

/**
 * PATCH /api/assignments/[id]
 * Cập nhật thông tin bài tập (Dành cho Admin/TA)
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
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
      return NextResponse.json({ error: "Từ chối truy cập." }, { status: 403 });
    }

    const { id: assignmentId } = params;
    const body = await req.json();
    const { title, deadline, question_file_url } = body;
    const rawQuestions = body.questions || body.answer_key;

    const updates: any = {};
    if (title !== undefined) updates.title = title.trim();
    if (deadline !== undefined) updates.deadline = new Date(deadline).toISOString();
    if (question_file_url !== undefined) updates.question_file_url = question_file_url?.trim() || null;

    if (Array.isArray(rawQuestions) && rawQuestions.length > 0) {
      const defaultPoints = +(10 / rawQuestions.length).toFixed(4);
      updates.answer_key = rawQuestions.map((q: any, idx: number) => {
        const qId = q.id || q.question_no || idx + 1;
        const rawType = (q.type || "trac_nghiem").toLowerCase();
        let type: "trac_nghiem" | "dung_sai" | "tra_loi_ngan" = "trac_nghiem";

        if (rawType.includes("dung_sai") || rawType.includes("tf")) {
          type = "dung_sai";
        } else if (rawType.includes("tra_loi_ngan") || rawType.includes("short")) {
          type = "tra_loi_ngan";
        }

        const points = typeof q.points === "number" && q.points > 0 ? q.points : defaultPoints;

        if (type === "dung_sai") {
          return {
            id: qId,
            type: "dung_sai",
            content: q.content || `Câu ${qId}: Xét tính đúng/sai:`,
            image_url: q.image_url || undefined,
            points,
            sub_questions: Array.isArray(q.sub_questions)
              ? q.sub_questions.map((sub: any) => ({
                  sub_id: sub.sub_id,
                  content: sub.content || "",
                  correct_answer: Boolean(sub.correct_answer),
                }))
              : [],
          };
        }

        if (type === "tra_loi_ngan") {
          return {
            id: qId,
            type: "tra_loi_ngan",
            content: q.content || `Câu ${qId}:`,
            image_url: q.image_url || undefined,
            points,
            correct_answer: (q.correct_answer || "").trim(),
          };
        }

        return {
          id: qId,
          type: "trac_nghiem",
          content: q.content || `Câu ${qId}:`,
          image_url: q.image_url || undefined,
          options: q.options
            ? {
                A: q.options.A || "",
                B: q.options.B || "",
                C: q.options.C || "",
                D: q.options.D || "",
              }
            : (q.optA || q.optB || q.optC || q.optD)
            ? {
                A: q.optA || "",
                B: q.optB || "",
                C: q.optC || "",
                D: q.optD || "",
              }
            : undefined,
          correct_answer: (q.correct_answer || "A").trim().toUpperCase(),
          points,
        };
      });
    }

    const { data: updated, error } = await adminSupabase
      .from("assignments")
      .update(updates)
      .eq("id", assignmentId)
      .select()
      .single();

    if (error) {
      console.error("Lỗi update assignment:", error);
      return NextResponse.json({ error: "Không thể cập nhật bài tập." }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "Cập nhật bài tập thành công!",
      assignment: updated,
    });
  } catch (err: any) {
    console.error("Lỗi PATCH /api/assignments/[id]:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ nội bộ." }, { status: 500 });
  }
}

/**
 * DELETE /api/assignments/[id]
 * Xóa bài tập và các bài nộp liên quan (Admin/TA)
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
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
      return NextResponse.json({ error: "Từ chối truy cập." }, { status: 403 });
    }

    const { id: assignmentId } = params;

    const { error } = await adminSupabase
      .from("assignments")
      .delete()
      .eq("id", assignmentId);

    if (error) {
      console.error("Lỗi xóa assignment:", error);
      return NextResponse.json({ error: "Không thể xóa bài tập." }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "Đã xóa bài tập thành công.",
    });
  } catch (err: any) {
    console.error("Lỗi DELETE /api/assignments/[id]:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ nội bộ." }, { status: 500 });
  }
}
