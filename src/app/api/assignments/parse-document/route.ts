import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseWordOrPdfDocument } from "@/lib/docx-parser";

export const dynamic = "force-dynamic";

/**
 * POST /api/assignments/parse-document
 * Nhận tệp Word (.docx) hoặc PDF từ Admin / Trợ Giảng,
 * tự động bóc tách thành danh sách câu hỏi 3 loại chuẩn hóa (Trắc nghiệm, Đúng/Sai 4 ý, Trả lời ngắn)
 * có kèm công thức toán LaTeX KaTeX.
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
        { error: "Bạn không có quyền import câu hỏi bài tập từ tài liệu Word/PDF." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "Vui lòng chọn file Word (.docx) hoặc PDF để tải lên." },
        { status: 400 }
      );
    }

    const filename = file.name || "document.docx";
    const lowerName = filename.toLowerCase();

    if (
      !lowerName.endsWith(".docx") &&
      !lowerName.endsWith(".pdf") &&
      !lowerName.endsWith(".doc")
    ) {
      return NextResponse.json(
        {
          error:
            "Định dạng tệp không được hỗ trợ. Vui lòng tải lên file Word (.docx) hoặc file PDF (.pdf).",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const parseResult = await parseWordOrPdfDocument(
      arrayBuffer,
      file.type || "application/octet-stream",
      filename
    );

    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: parseResult.error || "Không thể phân tích tài liệu.",
          warnings: parseResult.warnings,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: parseResult.message,
      suggested_title: parseResult.suggested_title,
      questions: parseResult.questions,
      total_questions: parseResult.total_questions,
      detected_types: parseResult.detected_types,
      warnings: parseResult.warnings,
      used_ai: parseResult.used_ai,
      filename,
      pdf_page_screenshots: parseResult.pdf_page_screenshots,
    });
  } catch (err: any) {
    console.error("Lỗi parse document server:", err);
    return NextResponse.json(
      {
        error:
          "Không thể xử lý tệp tài liệu: " + (err.message || "Lỗi máy chủ nội bộ"),
      },
      { status: 500 }
    );
  }
}
