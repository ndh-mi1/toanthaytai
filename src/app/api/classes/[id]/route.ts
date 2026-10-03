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
 * GET /api/classes/[id]
 * Lấy chi tiết một lớp học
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

    const { id } = params;

    const { data: classData, error } = await adminSupabase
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
      .eq("id", id)
      .single();

    if (error || !classData) {
      return NextResponse.json(
        { error: "Không tìm thấy lớp học." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      class: {
        ...classData,
        ta_name: (classData.ta as any)?.full_name || null,
        ta_phone: (classData.ta as any)?.phone || null,
        enrollment_count: classData.class_enrollments?.[0]?.count || 0,
      },
    });
  } catch (err: any) {
    console.error("Lỗi API GET /api/classes/[id]:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/classes/[id]
 * Chỉnh sửa thông tin lớp học (Admin / TA)
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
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

    if (!caller || caller.role !== "admin") {
      return NextResponse.json(
        { error: "Chỉ Admin (Thầy Tài) mới có quyền chỉnh sửa lớp học." },
        { status: 403 }
      );
    }

    const { id } = params;
    const body = await req.json();
    const updateData: any = {};

    if (body.name !== undefined) {
      if (!body.name || !body.name.trim()) {
        return NextResponse.json(
          { error: "Tên lớp không được để trống." },
          { status: 400 }
        );
      }
      updateData.name = body.name.trim();
    }

    if (body.grade !== undefined) {
      const numGrade = Number(body.grade);
      if (![10, 11, 12].includes(numGrade)) {
        return NextResponse.json(
          { error: "Khối lớp phải là 10, 11 hoặc 12." },
          { status: 400 }
        );
      }
      updateData.grade = numGrade;
    }

    if (body.level !== undefined) {
      if (!["dễ", "vừa", "khó"].includes(body.level)) {
        return NextResponse.json(
          { error: "Trình độ phải là 'dễ', 'vừa' hoặc 'khó'." },
          { status: 400 }
        );
      }
      updateData.level = body.level;
    }

    if (body.schedule_day !== undefined) {
      updateData.schedule_day = body.schedule_day?.trim() || null;
    }

    if (body.schedule_time !== undefined) {
      updateData.schedule_time = body.schedule_time?.trim() || null;
    }

    if (body.ta_id !== undefined) {
      updateData.ta_id = body.ta_id || null;
    }

    const { data: updatedClass, error: updateError } = await adminSupabase
      .from("classes")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (updateError) {
      console.error("Lỗi update class:", updateError);
      return NextResponse.json(
        { error: "Không thể cập nhật lớp: " + updateError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: `Đã cập nhật thông tin lớp: ${updatedClass.name}`,
      class: updatedClass,
    });
  } catch (err: any) {
    console.error("Lỗi API PATCH /api/classes/[id]:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/classes/[id]
 * Xóa lớp học (Chỉ dành cho Admin)
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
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

    if (!caller || caller.role !== "admin") {
      return NextResponse.json(
        { error: "Chỉ Admin mới có quyền xóa lớp học." },
        { status: 403 }
      );
    }

    const { id } = params;

    // Lấy tên lớp trước khi xóa để phản hồi thân thiện
    const { data: classToDelete } = await adminSupabase
      .from("classes")
      .select("name")
      .eq("id", id)
      .single();

    const { error: deleteError } = await adminSupabase
      .from("classes")
      .delete()
      .eq("id", id);

    if (deleteError) {
      console.error("Lỗi delete class:", deleteError);
      return NextResponse.json(
        { error: "Không thể xóa lớp: " + deleteError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: `Đã xóa thành công lớp: ${classToDelete?.name || id}`,
    });
  } catch (err: any) {
    console.error("Lỗi API DELETE /api/classes/[id]:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
