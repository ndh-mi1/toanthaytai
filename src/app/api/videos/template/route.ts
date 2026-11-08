import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildVideoTemplateWorkbook } from "@/lib/video-helpers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/videos/template
 * Tải Excel mẫu import video — chỉ admin/TA.
 */
export async function GET() {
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
    if (role !== "admin" && role !== "ta") {
      return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
    }

    const wb = buildVideoTemplateWorkbook();
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="mau-video-bai-giang-thay-tai.xlsx"',
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err: any) {
    console.error("GET /api/videos/template:", err);
    return NextResponse.json(
      { error: "Không thể tạo file mẫu: " + (err.message || "Lỗi nội bộ") },
      { status: 500 }
    );
  }
}
