import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseHomeworkExcelFile } from "@/lib/excel-helpers";

export const dynamic = "force-dynamic";

/**
 * POST /api/assignments/parse-excel
 * Nhận file Excel tải lên từ Admin / Trợ Giảng, parse và trả về danh sách câu hỏi 3 loại chuẩn hóa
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
        { error: "Bạn không có quyền import câu hỏi bài tập." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "Vui lòng chọn file Excel (.xlsx / .xls) để nạp." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const parseResult = parseHomeworkExcelFile(arrayBuffer);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: parseResult.error,
          row_errors: parseResult.row_errors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Đã phân tích thành công ${parseResult.total_questions} câu từ sheet "${parseResult.sheet_name}".`,
      questions: parseResult.questions,
      total_questions: parseResult.total_questions,
      sheet_name: parseResult.sheet_name,
      warnings: parseResult.warnings,
    });
  } catch (err: any) {
    console.error("Lỗi parse Excel server:", err);
    return NextResponse.json(
      { error: "Không thể xử lý file Excel: " + (err.message || "Lỗi máy chủ") },
      { status: 500 }
    );
  }
}
