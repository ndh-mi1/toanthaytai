import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRandomSessionPin } from "@/lib/attendance-helpers";

export const dynamic = "force-dynamic";

/**
 * POST /api/attendance/open
 * Admin/TA mở phiên điểm danh động cho lớp học (Tuần 3 - ADR-02, ADR-14)
 * - Tọa độ lấy từ Geolocation của THIẾT BỊ Thầy/TA tại phòng học hôm đó.
 * - Bán kính cố định: radius_m = 200 (mét).
 * - Thời gian hiệu lực: expires_at = now() + 30 phút.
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

    // 1. Kiểm tra quyền của người mở phiên (phải là Admin hoặc TA)
    const { data: caller } = await adminSupabase
      .from("users")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "ta")) {
      return NextResponse.json(
        { error: "Chỉ Admin và Trợ giảng mới có quyền mở phiên điểm danh." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const class_id = body.class_id;
    const rawLat = body.latitude ?? body.session_lat ?? body.lat;
    const rawLng = body.longitude ?? body.session_lng ?? body.lng;

    if (!class_id) {
      return NextResponse.json(
        { error: "Vui lòng chọn lớp học cần mở điểm danh." },
        { status: 400 }
      );
    }

    // 2. Kiểm tra tính hợp lệ của tọa độ GPS
    const lat = typeof rawLat === "number" ? rawLat : parseFloat(rawLat);
    const lng = typeof rawLng === "number" ? rawLng : parseFloat(rawLng);

    if (
      rawLat === undefined ||
      rawLng === undefined ||
      isNaN(lat) ||
      isNaN(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json(
        {
          error:
            "Tọa độ GPS không hợp lệ. Vui lòng cho phép trình duyệt truy cập vị trí và thử lại.",
        },
        { status: 400 }
      );
    }

    // 3. Kiểm tra lớp học tồn tại
    const { data: classData, error: classErr } = await adminSupabase
      .from("classes")
      .select("id, name, grade, level, ta_id")
      .eq("id", class_id)
      .single();

    if (classErr || !classData) {
      return NextResponse.json({ error: "Không tìm thấy lớp học." }, { status: 404 });
    }

    // Nếu là TA, kiểm tra có phụ trách lớp này không (nếu lớp có gán ta_id)
    if (caller.role === "ta" && classData.ta_id && classData.ta_id !== user.id) {
      return NextResponse.json(
        { error: "Bạn không được phân công phụ trách lớp học này." },
        { status: 403 }
      );
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000); // +30 phút

    // 4. Đóng tất cả phiên điểm danh cũ còn đang mở của lớp này (nếu có)
    await adminSupabase
      .from("attendance_sessions")
      .update({ expires_at: now.toISOString() })
      .eq("class_id", class_id)
      .gt("expires_at", now.toISOString());

    // 5. Tạo phiên điểm danh mới (PIN ngẫu nhiên lưu DB — không hash từ id)
    const pinCode = createRandomSessionPin();
    const { data: newSession, error: insertErr } = await adminSupabase
      .from("attendance_sessions")
      .insert({
        class_id,
        opened_by: user.id,
        session_lat: lat,
        session_lng: lng,
        radius_m: 200,
        pin_code: pinCode,
        opened_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single();

    if (insertErr || !newSession) {
      console.error("Lỗi tạo attendance_sessions:", insertErr);
      return NextResponse.json(
        { error: "Không thể tạo phiên điểm danh. Vui lòng thử lại." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Đã mở phiên điểm danh cho lớp "${classData.name}" (Hiệu lực 30 phút, bán kính 200m).`,
      session: {
        ...newSession,
        pin_code: newSession.pin_code || pinCode,
        class_name: classData.name,
        grade: classData.grade,
        level: classData.level,
        opened_by_name: caller.full_name,
        is_active: true,
      },
    });
  } catch (err: any) {
    console.error("Lỗi mở phiên điểm danh:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ: " + (err.message || "Không thể xử lý yêu cầu") },
      { status: 500 }
    );
  }
}
