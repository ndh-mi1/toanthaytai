import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/assignments/[id]/submissions
 * Bảng thống kê danh sách nộp bài & kết quả điểm số của lớp (Admin/TA)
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

    if (!caller || (caller.role !== "admin" && caller.role !== "ta")) {
      return NextResponse.json({ error: "Từ chối truy cập." }, { status: 403 });
    }

    const { id: assignmentId } = params;

    // 1. Lấy thông tin bài tập
    const { data: assignment, error: assignmentError } = await adminSupabase
      .from("assignments")
      .select(`
        id,
        class_id,
        title,
        deadline,
        answer_key,
        class:classes(id, name, grade)
      `)
      .eq("id", assignmentId)
      .single();

    if (assignmentError || !assignment) {
      return NextResponse.json({ error: "Không tìm thấy bài tập." }, { status: 404 });
    }

    // 2. Lấy danh sách học sinh thuộc lớp này
    const { data: enrollments, error: enrollError } = await adminSupabase
      .from("class_enrollments")
      .select(`
        student_id,
        student:users!class_enrollments_student_id_fkey(
          id,
          full_name,
          phone,
          role
        )
      `)
      .eq("class_id", assignment.class_id);

    if (enrollError) {
      console.error("Lỗi lấy danh sách học sinh:", enrollError);
      return NextResponse.json({ error: "Không thể lấy danh sách học sinh." }, { status: 500 });
    }

    // Lấy metadata username từ auth.users để hiển thị chính xác
    const { data: authUsers } = await adminSupabase.auth.admin.listUsers({ perPage: 1000 });
    const userMetadataMap = new Map<string, string>();
    for (const u of authUsers?.users || []) {
      const username =
        u.user_metadata?.username ||
        u.email?.replace("@lophoc.internal", "") ||
        "";
      userMetadataMap.set(u.id, username);
    }

    // 3. Lấy toàn bộ bài nộp của bài tập này
    const { data: submissions, error: subError } = await adminSupabase
      .from("submissions")
      .select("id, student_id, score, is_late, submitted_at, answers")
      .eq("assignment_id", assignmentId);

    if (subError) {
      console.error("Lỗi lấy submissions:", subError);
      return NextResponse.json({ error: "Không thể tải danh sách bài nộp." }, { status: 500 });
    }

    const subMap = new Map<string, any>();
    for (const s of submissions || []) {
      subMap.set(s.student_id, s);
    }

    // 4. Kết hợp dữ liệu từng học sinh
    const studentList = (enrollments || []).map((e: any) => {
      const st = e.student;
      if (!st) return null;

      const sub = subMap.get(st.id);
      const answersObj = sub?.answers;
      const historyList: any[] = Array.isArray(answersObj?.history)
        ? answersObj.history
        : answersObj && Array.isArray(answersObj)
        ? [
            {
              attempt_number: 1,
              score: sub.score,
              is_late: sub.is_late,
              submitted_at: sub.submitted_at,
              answers: answersObj,
            },
          ]
        : [];

      const officialAttempt = answersObj?.official_attempt || historyList[0] || null;
      const latestAttempt = historyList.length > 0
        ? historyList[historyList.length - 1]
        : officialAttempt;

      return {
        student_id: st.id,
        full_name: st.full_name,
        username: userMetadataMap.get(st.id) || "",
        phone: st.phone || "",
        has_submitted: !!sub,
        score: sub ? sub.score : null, // Điểm chính thức (Attempt 1)
        official_score: sub ? sub.score : null,
        is_late: sub ? sub.is_late : null,
        submitted_at: sub ? sub.submitted_at : null,
        total_attempts: sub ? Math.max(historyList.length, 1) : 0,
        official_attempt: officialAttempt,
        latest_attempt: latestAttempt,
        history: historyList,
      };
    }).filter(Boolean);

    // Tính toán thống kê
    const submittedCount = (submissions || []).length;
    const totalCount = studentList.length;
    const scores = (submissions || []).map((s: any) => Number(s.score)).filter((n) => !isNaN(n));
    const avgScore = scores.length > 0
      ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
      : 0;
    const maxScore = scores.length > 0 ? Math.max(...scores) : 0;

    return NextResponse.json({
      assignment: {
        id: assignment.id,
        title: assignment.title,
        class_name: (assignment.class as any)?.name || "Lớp học",
        deadline: assignment.deadline,
        total_questions: Array.isArray(assignment.answer_key) ? assignment.answer_key.length : 0,
        answer_key: assignment.answer_key,
      },
      stats: {
        total_students: totalCount,
        submitted_count: submittedCount,
        unsubmitted_count: Math.max(0, totalCount - submittedCount),
        completion_rate: totalCount > 0 ? Math.round((submittedCount / totalCount) * 100) : 0,
        average_score: avgScore,
        highest_score: maxScore,
      },
      students: studentList,
    });
  } catch (err: any) {
    console.error("Lỗi GET /api/assignments/[id]/submissions:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ nội bộ." }, { status: 500 });
  }
}
