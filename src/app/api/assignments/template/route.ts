import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { buildAnswerKeyTemplateWorkbook } from "@/lib/excel-helpers";
import * as fs from "fs";
import * as path from "path";

export const dynamic = "force-dynamic";

/**
 * GET /api/assignments/template
 * Tải file Excel mẫu tạo đáp án trắc nghiệm cho Admin và Trợ giảng
 * Gồm 3 sheet:
 * 1. Đáp án mẫu 78 câu (Bài 1: Tính đơn điệu - Thầy Tài)
 * 2. Form nhập trống 50 câu
 * 3. Hướng dẫn sử dụng chi tiết
 */
export async function GET(req: NextRequest) {
  try {
    const wb = buildAnswerKeyTemplateWorkbook();
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    // Cập nhật lưu vào public/templates để người dùng có thể tải trực tiếp nếu muốn
    const templateDirPath = path.resolve(process.cwd(), "public", "templates");
    if (!fs.existsSync(templateDirPath)) {
      fs.mkdirSync(templateDirPath, { recursive: true });
    }
    const templateFilePath = path.resolve(templateDirPath, "mau-bai-tap-ve-nha-thay-tai.xlsx");
    fs.writeFileSync(templateFilePath, buffer);

    const headers = new Headers();
    headers.set(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    headers.set(
      "Content-Disposition",
      'attachment; filename="mau-bai-tap-ve-nha-thay-tai.xlsx"'
    );
    headers.set("Cache-Control", "no-store, max-age=0");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers,
    });
  } catch (err: any) {
    console.error("Lỗi tải template Excel:", err);
    return NextResponse.json(
      { error: "Không thể tạo file mẫu: " + (err.message || "Lỗi nội bộ") },
      { status: 500 }
    );
  }
}
