import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateHaversineDistance, verifySessionPinOrQr } from "@/lib/attendance-helpers";

export const dynamic = "force-dynamic";

/**
 * POST /api/attendance/check-in
 * Học sinh điểm danh bằng vị trí GPS tức thời hoặc Mã PIN / QR lớp học (Tuần 3 - ADR-02, ADR-03, ADR-14)
 * - Tọa độ học sinh chỉ dùng tính khoảng cách Haversine phía SERVER.
 * - TUYỆT ĐỐI KHÔNG lưu tọa độ thô (lat/lng) của học sinh vào database.
 * - Bảng attendance_records chỉ lưu: distance_m và status (present | out_of_range | expired).
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập để điểm danh." }, { status: 401 });
    }

    const body = await req.json();
    const session_id = body.session_id;
    const pinCode = body.pin_code ?? body.pin;
    const qrToken = body.qr_token ?? body.token;
    const isPinOrQr = Boolean(pinCode || qrToken);

    const rawLat = body.latitude ?? body["student_lat"] ?? body.lat;
    const rawLng = body.longitude ?? body["student_lng"] ?? body.lng;

    if (!session_id) {
      return NextResponse.json(
        { error: "Thiếu thông tin phiên điểm danh (session_id)." },
        { status: 400 }
      );
    }

    // 1. Kiểm tra phương thức điểm danh: PIN/QR hoặc GPS
    let lat = 0;
    let lng = 0;

    if (isPinOrQr) {
      const authInput = (pinCode || qrToken || "").toString();
      const isValidAuth = verifySessionPinOrQr(session_id, authInput);
      if (!isValidAuth) {
        return NextResponse.json(
          { error: "Mã PIN hoặc mã QR không chính xác hoặc đã hết hạn." },
          { status: 400 }
        );
      }
    } else {
      // Điểm danh GPS truyền thống: Kiểm tra tọa độ học sinh gửi lên
      lat = typeof rawLat === "number" ? rawLat : parseFloat(rawLat);
      lng = typeof rawLng === "number" ? rawLng : parseFloat(rawLng);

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
              "Không lấy được tọa độ GPS. Vui lòng cho phép trình duyệt truy cập vị trí hoặc dùng Mã PIN lớp học.",
          },
          { status: 400 }
        );
      }
    }

    // 2. Lấy thông tin phiên điểm danh
    const { data: session, error: sessionErr } = await adminSupabase
      .from("attendance_sessions")
      .select("id, class_id, session_lat, session_lng, radius_m, opened_at, expires_at")
      .eq("id", session_id)
      .single();

    if (sessionErr || !session) {
      return NextResponse.json(
        { error: "Không tìm thấy phiên điểm danh hoặc phiên không tồn tại." },
        { status: 404 }
      );
    }

    // 3. Kiểm tra xem học sinh có thuộc lớp này không (ngăn chặn điểm danh chéo lớp)
    const { data: enrollment } = await adminSupabase
      .from("class_enrollments")
      .select("id")
      .eq("class_id", session.class_id)
      .eq("student_id", user.id)
      .maybeSingle();

    const { data: userProfile } = await adminSupabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    // Cho phép Admin/TA điểm danh thử nếu cần kiểm thử
    if (!enrollment && userProfile?.role !== "admin" && userProfile?.role !== "ta") {
      return NextResponse.json(
        { error: "Bạn không thuộc danh sách học sinh của lớp học này." },
        { status: 403 }
      );
    }

    // 4. Kiểm tra xem học sinh đã điểm danh trong phiên này chưa (unique constraint)
    const { data: existingRecord } = await adminSupabase
      .from("attendance_records")
      .select("id, status, distance_m, checked_at")
      .eq("session_id", session_id)
      .eq("student_id", user.id)
      .maybeSingle();

    if (existingRecord) {
      const statusText =
        existingRecord.status === "present"
          ? "Đã có mặt"
          : existingRecord.status === "out_of_range"
          ? "Ngoài vùng lớp học"
          : "Hết hạn";

      return NextResponse.json({
        success: true,
        already_checked: true,
        message: `Bạn đã điểm danh phiên này trước đó (${statusText}).`,
        record: existingRecord,
      });
    }

    // 5. Kiểm tra thời hạn phiên (30 phút)
    const now = Date.now();
    const expiresAt = new Date(session.expires_at).getTime();
    const isExpired = now > expiresAt;

    if (isExpired) {
      // Ghi nhận bản ghi hết hạn
      const { data: expiredRec, error: expErr } = await adminSupabase
        .from("attendance_records")
        .insert({
          session_id,
          student_id: user.id,
          distance_m: null,
          status: "expired",
        })
        .select()
        .single();

      if (expErr) {
        console.error("Lỗi insert expired attendance_records:", expErr);
      }

      return NextResponse.json(
        {
          success: false,
          error: "Phiên điểm danh đã kết thúc (quá 30 phút). Điểm danh không thành công.",
          status: "expired",
          record: expiredRec,
        },
        { status: 400 }
      );
    }

    // 6. Tính khoảng cách Haversine giữa tọa độ phòng học và tọa độ học sinh (hoặc xác nhận PIN/QR)
    const radiusM = session.radius_m || 200;
    const distanceM = isPinOrQr
      ? 0
      : Math.round(
          calculateHaversineDistance(
            session.session_lat,
            session.session_lng,
            lat,
            lng
          )
        );

    const isPresent = isPinOrQr ? true : distanceM <= radiusM;
    const status: "present" | "out_of_range" = isPresent ? "present" : "out_of_range";

    // 7. Ghi nhận kết quả điểm danh — TUYỆT ĐỐI KHÔNG LƯU lat/lng CỦA HỌC SINH (ADR-03)
    const { data: newRecord, error: insertErr } = await adminSupabase
      .from("attendance_records")
      .insert({
        session_id,
        student_id: user.id,
        distance_m: distanceM,
        status: status,
      })
      .select()
      .single();

    if (insertErr || !newRecord) {
      console.error("Lỗi insert attendance_records:", insertErr);
      return NextResponse.json(
        { error: "Không thể lưu kết quả điểm danh. Vui lòng thử lại." },
        { status: 500 }
      );
    }

    const message = isPinOrQr
      ? `Điểm danh thành công qua ${pinCode ? "Mã PIN lớp học" : "Mã QR lớp học"}!`
      : isPresent
      ? `Điểm danh thành công! Bạn đang cách lớp học ${distanceM}m (trong vùng ${radiusM}m).`
      : `Vị trí của bạn cách lớp học ${distanceM}m (vượt quá bán kính cho phép ${radiusM}m).`;

    return NextResponse.json({
      success: isPresent,
      status: status,
      distance_m: distanceM,
      radius_m: radiusM,
      message: message,
      record: newRecord,
    });
  } catch (err: any) {
    console.error("Lỗi check-in điểm danh:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ: " + (err.message || "Không thể xử lý yêu cầu") },
      { status: 500 }
    );
  }
}
