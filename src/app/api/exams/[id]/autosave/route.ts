import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { EXAM_NETWORK_GRACE_MS } from "@/lib/exam-helpers";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: { id: string };
}

/**
 * PATCH /api/exams/[id]/autosave
 * Body: { answers: StudentQuestionAnswer[] }
 * Chỉ cho phép khi chưa nộp và còn trong cửa sổ thời gian (+ grace).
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

    const body = await req.json();
    const { answers } = body;

    if (!Array.isArray(answers)) {
      return NextResponse.json({ error: "answers phải là mảng." }, { status: 400 });
    }

    const { data: attempt, error } = await adminSupabase
      .from("exam_attempts")
      .select("id, deadline_at, submitted_at, student_id, exam_id")
      .eq("exam_id", params.id)
      .eq("student_id", user.id)
      .maybeSingle();

    if (error || !attempt) {
      return NextResponse.json(
        { error: "Chưa bắt đầu bài thi. Hãy bấm «Bắt đầu làm bài»." },
        { status: 404 }
      );
    }

    if (attempt.submitted_at) {
      return NextResponse.json({ error: "Bài thi đã nộp, không thể lưu thêm." }, { status: 409 });
    }

    const now = Date.now();
    const hardLimit = new Date(attempt.deadline_at).getTime() + EXAM_NETWORK_GRACE_MS;
    if (now > hardLimit) {
      return NextResponse.json(
        { error: "Đã hết giờ làm bài. Hệ thống sẽ thu bài." },
        { status: 403 }
      );
    }

    const { error: updateError } = await adminSupabase
      .from("exam_attempts")
      .update({ answers })
      .eq("id", attempt.id)
      .is("submitted_at", null);

    if (updateError) {
      console.error("Lỗi autosave:", updateError);
      return NextResponse.json({ error: "Không thể lưu bài: " + updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      saved_at: new Date().toISOString(),
      server_now: new Date().toISOString(),
      deadline_at: attempt.deadline_at,
    });
  } catch (err: any) {
    console.error("Lỗi PATCH autosave:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ." }, { status: 500 });
  }
}
