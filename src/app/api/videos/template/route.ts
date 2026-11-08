import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { buildVideoTemplateWorkbook } from "@/lib/video-helpers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/videos/template
 * Tải Excel mẫu import video — trả buffer trong memory (không ghi đĩa; Vercel EROFS).
 */
export async function GET() {
  try {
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
