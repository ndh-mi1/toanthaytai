import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { buildAnswerKeyTemplateWorkbook } from "@/lib/excel-helpers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/assignments/template
 * Tải Excel mẫu đáp án — trả buffer trong memory (không ghi đĩa; Vercel EROFS).
 */
export async function GET() {
  try {
    const wb = buildAnswerKeyTemplateWorkbook();
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="mau-bai-tap-ve-nha-thay-tai.xlsx"',
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err: any) {
    console.error("Lỗi tải template Excel:", err);
    return NextResponse.json(
      { error: "Không thể tạo file mẫu: " + (err.message || "Lỗi nội bộ") },
      { status: 500 }
    );
  }
}
