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
 * GET /api/classes/[id]/enrollments
 * Lấy danh sách học sinh đã ghi danh và danh sách học sinh khả dụng chưa vào lớp
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const { id: classId } = params;

    // 1. Lấy thông tin lớp
    const { data: classData, error: classError } = await adminSupabase
      .from("classes")
      .select("id, name, grade, level, schedule_day, schedule_time")
      .eq("id", classId)
      .single();

    if (classError || !classData) {
      return NextResponse.json(
        { error: "Không tìm thấy lớp học." },
        { status: 404 }
      );
    }

    // 2. Lấy danh sách học sinh đã ghi danh vào lớp này
    const { data: enrollments, error: enrollError } = await adminSupabase
      .from("class_enrollments")
      .select(`
        id,
        created_at,
        student:users!class_enrollments_student_id_fkey(
          id,
          full_name,
          phone,
          student_code
        )
      `)
      .eq("class_id", classId)
      .order("created_at", { ascending: false });

    if (enrollError) {
      console.error("Lỗi lấy enrollments:", enrollError);
      return NextResponse.json(
        { error: "Không thể lấy danh sách học sinh trong lớp." },
        { status: 500 }
      );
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

    const enrolledIds = new Set<string>();
    const enrolledStudents = (enrollments || [])
      .map((e: any) => {
        if (!e.student) return null;
        enrolledIds.add(e.student.id);
        return {
          enrollment_id: e.id,
          student_id: e.student.id,
          full_name: e.student.full_name,
          username: userMetadataMap.get(e.student.id) || "",
          phone: e.student.phone || "",
          student_code: e.student.student_code || null,
          enrolled_at: e.created_at,
        };
      })
      .filter(Boolean);

    // 3. Lấy tất cả học sinh trong hệ thống chưa vào lớp này
    const { data: allStudents, error: studentsError } = await adminSupabase
      .from("users")
      .select("id, full_name, phone, student_code")
      .eq("role", "student")
      .order("full_name", { ascending: true });

    if (studentsError) {
      console.error("Lỗi lấy users:", studentsError);
      return NextResponse.json(
        { error: "Không thể tải danh sách học sinh khả dụng." },
        { status: 500 }
      );
    }

    const availableStudents = (allStudents || [])
      .filter((s: any) => !enrolledIds.has(s.id))
      .map((s: any) => ({
        id: s.id,
        full_name: s.full_name,
        username: userMetadataMap.get(s.id) || "",
        phone: s.phone || "",
        student_code: s.student_code || null,
      }));

    return NextResponse.json({
      class: classData,
      enrolled_students: enrolledStudents,
      available_students: availableStudents,
      enrollment_count: enrolledStudents.length,
    });
  } catch (err: any) {
    console.error("Lỗi API GET enrollments:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/classes/[id]/enrollments
 * Ghi danh 1 hoặc nhiều học sinh vào lớp học
 * Lưu ý: 50 học sinh là con số ước lượng tham chiếu, không khóa khi vượt 50 (ADR-13).
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const { data: caller } = await adminSupabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "ta")) {
      return NextResponse.json(
        { error: "Bạn không có quyền xếp học sinh vào lớp." },
        { status: 403 }
      );
    }

    const { id: classId } = params;
    const body = await req.json();

    // Hỗ trợ cả student_id đơn lẻ hoặc mảng student_ids
    let studentIds: string[] = [];
    if (Array.isArray(body.student_ids)) {
      studentIds = body.student_ids.filter(Boolean);
    } else if (body.student_id) {
      studentIds = [body.student_id];
    }

    if (studentIds.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng chọn ít nhất 1 học sinh để gán vào lớp." },
        { status: 400 }
      );
    }

    // Chuẩn bị các bản ghi cần thêm
    const recordsToInsert = studentIds.map((studentId) => ({
      class_id: classId,
      student_id: studentId,
    }));

    // Insert bỏ qua nếu đã ghi danh trùng lặp (onConflict ignore)
    const { data: inserted, error: insertError } = await adminSupabase
      .from("class_enrollments")
      .upsert(recordsToInsert, { onConflict: "class_id,student_id", ignoreDuplicates: true })
      .select();

    if (insertError) {
      console.error("Lỗi insert class_enrollments:", insertError);
      return NextResponse.json(
        { error: "Không thể thêm học sinh vào lớp: " + insertError.message },
        { status: 500 }
      );
    }

    // Lấy tổng số học sinh hiện tại sau khi thêm
    const { count: currentTotal } = await adminSupabase
      .from("class_enrollments")
      .select("*", { count: "exact", head: true })
      .eq("class_id", classId);

    return NextResponse.json({
      message: `Đã thêm thành công học sinh vào lớp.`,
      added_count: inserted?.length || studentIds.length,
      current_total: currentTotal || 0,
    });
  } catch (err: any) {
    console.error("Lỗi API POST enrollments:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
