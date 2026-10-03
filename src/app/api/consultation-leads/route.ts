import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, "").trim();
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 12;
}

/**
 * POST /api/consultation-leads
 * Public: nhận form đăng ký tư vấn từ Landing.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const studentName = String(body.studentName || body.student_name || "").trim();
    const phone = normalizePhone(String(body.phone || ""));
    const grade = Number(body.grade);
    const note = String(body.note || "").trim().slice(0, 1000);

    if (!studentName || studentName.length < 2) {
      return NextResponse.json(
        { error: "Vui lòng nhập họ tên học sinh." },
        { status: 400 }
      );
    }
    if (!isValidPhone(phone)) {
      return NextResponse.json(
        { error: "Số điện thoại không hợp lệ." },
        { status: 400 }
      );
    }
    if (![10, 11, 12].includes(grade)) {
      return NextResponse.json(
        { error: "Khối lớp không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("consultation_leads")
      .insert({
        student_name: studentName,
        phone,
        grade,
        note: note || null,
        status: "new",
      })
      .select("id, created_at")
      .single();

    if (error) {
      console.error("Lỗi insert consultation_leads:", error);
      return NextResponse.json(
        { error: "Không lưu được đăng ký. Thử lại hoặc gọi Zalo." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, id: data.id, created_at: data.created_at });
  } catch (err: any) {
    console.error("POST /api/consultation-leads:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/consultation-leads
 * Admin + TA: danh sách đăng ký tư vấn.
 */
export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: caller } = await admin
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    const role = caller?.role || user.user_metadata?.role;
    if (role !== "admin" && role !== "ta") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Tự động dọn dẹp các yêu cầu tư vấn đã quá 7 ngày (Chính sách lưu trữ 7 ngày)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    await admin
      .from("consultation_leads")
      .delete()
      .lt("created_at", sevenDaysAgo);

    const { data: leads, error } = await admin
      .from("consultation_leads")
      .select(
        "id, student_name, phone, grade, note, status, staff_note, handled_by, created_at, updated_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("GET consultation_leads:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const handlerIds = Array.from(
      new Set((leads || []).map((l) => l.handled_by).filter(Boolean) as string[])
    );
    const handlerMap = new Map<string, string>();
    if (handlerIds.length > 0) {
      const { data: handlers } = await admin
        .from("users")
        .select("id, full_name")
        .in("id", handlerIds);
      (handlers || []).forEach((h) => handlerMap.set(h.id, h.full_name));
    }

    const formatted = (leads || []).map((row) => ({
      id: row.id,
      student_name: row.student_name,
      phone: row.phone,
      grade: row.grade,
      note: row.note,
      status: row.status,
      staff_note: row.staff_note,
      handled_by: row.handled_by,
      handled_by_name: row.handled_by
        ? handlerMap.get(row.handled_by) || null
        : null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));

    const newCount = formatted.filter((l) => l.status === "new").length;

    return NextResponse.json({ leads: formatted, new_count: newCount });
  } catch (err: any) {
    console.error("GET /api/consultation-leads:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
