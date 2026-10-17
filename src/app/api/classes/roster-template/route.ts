import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { buildRosterTemplateWorkbook } from "@/lib/roster-import-helpers";

export const dynamic = "force-dynamic";

/**
 * GET /api/classes/roster-template
 * Mẫu Excel wide nhiều lớp (giống Sheet thầy): tên ca tự nhận + MÃ HS | HỌ VÀ TÊN
 */
export async function GET() {
  try {
    const wb = buildRosterTemplateWorkbook();
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const headers = new Headers();
    headers.set(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    headers.set(
      "Content-Disposition",
      'attachment; filename="mau-danh-sach-nhieu-lop-thay-tai.xlsx"'
    );
    headers.set("Cache-Control", "no-store, max-age=0");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers,
    });
  } catch (err: any) {
    console.error("GET /api/classes/roster-template:", err);
    return NextResponse.json(
      { error: "Không tạo được mẫu: " + (err.message || "Lỗi") },
      { status: 500 }
    );
  }
}
