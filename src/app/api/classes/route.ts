import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/classes
 * Public: danh sách lớp (Landing) — không trả available_tas / SĐT TA.
 * Staff (admin|ta): thêm available_tas + ta_phone cho modal quản trị.
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    let isStaff = false;
    if (user) {
      const { data: caller } = await adminSupabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .single();
      isStaff = caller?.role === "admin" || caller?.role === "ta";
    }

    // Truy vấn danh sách lớp kèm trợ giảng và số lượng học sinh
    const { data: classesData, error: classesError } = await adminSupabase
      .from("classes")
      .select(`
        id,
        name,
        grade,
        level,
        schedule_day,
        schedule_time,
        ta_id,
        created_at,
        ta:users(id, full_name, phone),
        class_enrollments(count)
      `)
      .order("grade", { ascending: true })
      .order("name", { ascending: true });

    if (classesError) {
      console.error("Lỗi truy vấn classes:", classesError);
      return NextResponse.json(
        { error: "Lỗi khi tải danh sách lớp học." },
        { status: 500 }
      );
    }

    // Format dữ liệu lớp học sạch sẽ
    const formattedClasses = (classesData || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      grade: c.grade,
      level: c.level,
      schedule_day: c.schedule_day,
      schedule_time: c.schedule_time,
      ta_id: c.ta_id,
      ta_name: c.ta?.full_name
        ? c.ta.full_name.replace(/\s*\((Trợ Giảng|TA)\)/gi, "").trim()
        : null,
      ta_phone: isStaff ? c.ta?.phone || null : null,
      enrollment_count: c.class_enrollments?.[0]?.count || 0,
      created_at: c.created_at,
    }));

    if (!isStaff) {
      return NextResponse.json({ classes: formattedClasses });
    }

    // Staff: danh sách trợ giảng & admin khả dụng cho modal
    const { data: tasData } = await adminSupabase
      .from("users")
      .select("id, full_name, role, phone")
      .in("role", ["admin", "ta"])
      .order("role", { ascending: true })
      .order("full_name", { ascending: true });

    return NextResponse.json({
      classes: formattedClasses,
      available_tas: tasData || [],
    });
  } catch (err: any) {
    console.error("Lỗi API GET /api/classes:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ nội bộ." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/classes
 * Tạo lớp học mới (Dành cho Admin và Trợ Giảng)
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để thực hiện thao tác." },
        { status: 401 }
      );
    }

    // Kiểm tra quyền hạn (Admin hoặc TA)
    const { data: callerProfile } = await adminSupabase
      .from("users")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    if (!callerProfile || callerProfile.role !== "admin") {
      return NextResponse.json(
        { error: "Chỉ Admin (Thầy Tài) mới có quyền tạo lớp học mới." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      name,
      grade,
      level,
      schedule_day,
      schedule_time,
      ta_id,
    } = body;

    // Validate dữ liệu bắt buộc
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Tên lớp học không được để trống." },
        { status: 400 }
      );
    }

    const numGrade = Number(grade);
    if (![10, 11, 12].includes(numGrade)) {
      return NextResponse.json(
        { error: "Khối lớp phải là 10, 11 hoặc 12." },
        { status: 400 }
      );
    }

    const validLevels = ["dễ", "vừa", "khó"];
    if (!level || !validLevels.includes(level)) {
      return NextResponse.json(
        { error: "Trình độ phải là 'dễ', 'vừa' hoặc 'khó'." },
        { status: 400 }
      );
    }

    // Chuẩn bị payload insert
    const insertPayload: any = {
      name: name.trim(),
      grade: numGrade,
      level: level,
      schedule_day: schedule_day?.trim() || null,
      schedule_time: schedule_time?.trim() || null,
      ta_id: ta_id || null,
    };

    const { data: newClass, error: insertError } = await adminSupabase
      .from("classes")
      .insert(insertPayload)
      .select()
      .single();

    if (insertError) {
      console.error("Lỗi insert class:", insertError);
      return NextResponse.json(
        { error: "Không thể tạo lớp học: " + insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: `Đã tạo thành công lớp: ${newClass.name}`,
      class: newClass,
    });
  } catch (err: any) {
    console.error("Lỗi API POST /api/classes:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ nội bộ." },
      { status: 500 }
    );
  }
}
