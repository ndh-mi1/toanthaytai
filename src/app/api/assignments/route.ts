import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/assignments
 * Lấy danh sách bài tập về nhà theo phân quyền:
 * - Admin / TA: Thấy tất cả bài tập (hoặc lọc theo class_id) kèm số lượng nộp / sĩ số lớp.
 * - Học sinh: Chỉ thấy bài tập của các lớp mình đã ghi danh kèm trạng thái nộp bài của bản thân.
 *   (BẢO MẬT: Tuyệt đối KHÔNG trả về answer_key cho học sinh).
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để xem danh sách bài tập." },
        { status: 401 }
      );
    }

    const { data: callerProfile } = await adminSupabase
      .from("users")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    const role = callerProfile?.role || "student";
    const { searchParams } = new URL(req.url);
    const filterClassId = searchParams.get("class_id");

    if (role === "admin" || role === "ta") {
      // 1. DÀNH CHO ADMIN & TA
      let query = adminSupabase
        .from("assignments")
        .select(`
          id,
          class_id,
          title,
          question_file_url,
          deadline,
          created_at,
          answer_key,
          class:classes(id, name, grade, level, schedule_day),
          submissions(id, score, is_late, submitted_at, student_id)
        `)
        .order("created_at", { ascending: false });

      if (filterClassId) {
        query = query.eq("class_id", filterClassId);
      }

      const { data: assignments, error } = await query;

      if (error) {
        console.error("Lỗi lấy assignments:", error);
        return NextResponse.json({ error: "Không thể tải danh sách bài tập." }, { status: 500 });
      }

      // Lấy sĩ số của từng lớp để tính tỷ lệ nộp bài
      const classIds = Array.from(new Set((assignments || []).map((a: any) => a.class_id)));
      const enrollmentCounts: { [classId: string]: number } = {};

      if (classIds.length > 0) {
        const { data: enrollData } = await adminSupabase
          .from("class_enrollments")
          .select("class_id");

        for (const e of enrollData || []) {
          enrollmentCounts[e.class_id] = (enrollmentCounts[e.class_id] || 0) + 1;
        }
      }

      const formatted = (assignments || []).map((a: any) => {
        const answerKey = Array.isArray(a.answer_key) ? a.answer_key : [];
        const submissionList = a.submissions || [];
        const totalEnrolled = enrollmentCounts[a.class_id] || 0;

        return {
          id: a.id,
          class_id: a.class_id,
          class_name: a.class?.name || "Lớp không xác định",
          grade: a.class?.grade || 12,
          level: a.class?.level || "vừa",
          title: a.title,
          question_file_url: a.question_file_url,
          deadline: a.deadline,
          created_at: a.created_at,
          total_questions: answerKey.length,
          submission_count: submissionList.length,
          total_students: totalEnrolled,
          answer_key: answerKey, // Admin/TA được xem answer_key
        };
      });

      return NextResponse.json({ assignments: formatted });
    } else {
      // 2. DÀNH CHO HỌC SINH
      // Lấy danh sách lớp học sinh đã tham gia
      const { data: enrollments } = await adminSupabase
        .from("class_enrollments")
        .select("class_id")
        .eq("student_id", user.id);

      const enrolledClassIds = (enrollments || []).map((e: any) => e.class_id);

      if (enrolledClassIds.length === 0) {
        return NextResponse.json({ assignments: [] });
      }

      let query = adminSupabase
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
        .in("class_id", enrolledClassIds)
        .order("deadline", { ascending: false });

      if (filterClassId && enrolledClassIds.includes(filterClassId)) {
        query = query.eq("class_id", filterClassId);
      }

      const { data: assignments, error } = await query;

      if (error) {
        console.error("Lỗi lấy assignments học sinh:", error);
        return NextResponse.json({ error: "Không thể tải bài tập." }, { status: 500 });
      }

      // Lấy danh sách bài nộp của riêng học sinh này
      const assignmentIds = (assignments || []).map((a: any) => a.id);
      const { data: mySubmissions } = await adminSupabase
        .from("submissions")
        .select("id, assignment_id, score, is_late, submitted_at, answers")
        .in("assignment_id", assignmentIds)
        .eq("student_id", user.id);

      const submissionMap = new Map<string, any>();
      for (const sub of mySubmissions || []) {
        submissionMap.set(sub.assignment_id, sub);
      }

      const formatted = (assignments || []).map((a: any) => {
        const answerKey = Array.isArray(a.answer_key) ? a.answer_key : [];
        const mySub = submissionMap.get(a.id) || null;

        return {
          id: a.id,
          class_id: a.class_id,
          class_name: a.class?.name || "Lớp học",
          grade: a.class?.grade || 12,
          level: a.class?.level || "vừa",
          title: a.title,
          question_file_url: a.question_file_url,
          deadline: a.deadline,
          created_at: a.created_at,
          total_questions: answerKey.length,
          has_submitted: !!mySub,
          submission: mySub
            ? {
                id: mySub.id,
                score: mySub.score,
                official_score: mySub.score,
                is_late: mySub.is_late,
                submitted_at: mySub.submitted_at,
                total_attempts: Array.isArray(mySub.answers?.history)
                  ? mySub.answers.history.length
                  : 1,
              }
            : null,
          // BẢO MẬT: TUYỆT ĐỐI KHÔNG GỬI answer_key VỀ CLIENT CỦA HỌC SINH!
        };
      });

      return NextResponse.json({ assignments: formatted });
    }
  } catch (err: any) {
    console.error("Lỗi GET /api/assignments:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ nội bộ." }, { status: 500 });
  }
}

/**
 * POST /api/assignments
 * Tạo bài tập mới kèm danh sách câu hỏi 3 loại (Trắc nghiệm, Đúng/Sai, Trả lời ngắn)
 * Quyền: Admin và Trợ giảng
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
      return NextResponse.json(
        { error: "Bạn không có quyền giao bài tập." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { class_id, title, deadline, question_file_url } = body;
    const rawQuestions = body.questions || body.answer_key;

    // Validate
    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Tiêu đề bài tập không được để trống." }, { status: 400 });
    }

    if (!class_id) {
      return NextResponse.json({ error: "Vui lòng chọn lớp học để giao bài." }, { status: 400 });
    }

    if (!deadline) {
      return NextResponse.json({ error: "Vui lòng chọn hạn chót nộp bài (Deadline)." }, { status: 400 });
    }

    if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng thiết lập ít nhất 1 câu hỏi cho đề bài." },
        { status: 400 }
      );
    }

    // Kiểm tra class có tồn tại không
    const { data: targetClass, error: classError } = await adminSupabase
      .from("classes")
      .select("id, name")
      .eq("id", class_id)
      .single();

    if (classError || !targetClass) {
      return NextResponse.json({ error: "Lớp học được chọn không tồn tại." }, { status: 404 });
    }

    // Chuẩn hóa danh sách câu hỏi hỗ trợ 3 loại
    const totalQ = rawQuestions.length;
    const defaultPoints = +(10 / totalQ).toFixed(4);

    const formattedQuestions = rawQuestions.map((q: any, idx: number) => {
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
          content: q.content || `Câu ${qId}: Xét tính đúng/sai của các mệnh đề sau:`,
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

      // trac_nghiem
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

    // Insert vào assignments
    const { data: newAssignment, error: insertError } = await adminSupabase
      .from("assignments")
      .insert({
        class_id,
        title: title.trim(),
        deadline: new Date(deadline).toISOString(),
        question_file_url: question_file_url?.trim() || null,
        answer_key: formattedQuestions,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Lỗi insert assignment:", insertError);
      return NextResponse.json(
        { error: "Không thể tạo bài tập: " + insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Đã giao thành công bài tập "${newAssignment.title}" cho lớp "${targetClass.name}"!`,
      assignment: newAssignment,
    });
  } catch (err: any) {
    console.error("Lỗi POST /api/assignments:", err);
    return NextResponse.json({ error: err.message || "Lỗi máy chủ nội bộ." }, { status: 500 });
  }
}
