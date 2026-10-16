import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

export const dynamic = "force-dynamic";

/**
 * GET /api/classes/roster-template
 * Excel mẫu long-format: Lớp | Mã HS | Họ và tên
 */
export async function GET() {
  try {
    const rows = [
      ["Lớp", "Mã HS", "Họ và tên"],
      ["Đại D1", "K18-001", "Nguyễn Văn A"],
      ["Đại D1", "K18-002", "Trần Thị B"],
      ["Hình H1", "K18-010", "Lê Văn C"],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Roster");

    const guide = XLSX.utils.aoa_to_sheet([
      ["Hướng dẫn"],
      [
        "Long-format: mỗi dòng 1 học sinh × 1 ca. Cột: Lớp (hoặc Ca), Mã HS, Họ và tên.",
      ],
      [
        "Wide-format (Sheet thầy): hàng 1 = tên ca; hàng 2 = MÃ HS | HỌ VÀ TÊN lặp theo cặp cột; hàng 3+ = dữ liệu. Có thể dán trực tiếp từ Google Sheet.",
      ],
      ["Import tại Admin → Lớp → Bảng ca → Import Sheet."],
    ]);
    XLSX.utils.book_append_sheet(wb, guide, "Huong_dan");

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const headers = new Headers();
    headers.set(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    headers.set(
      "Content-Disposition",
      'attachment; filename="mau-roster-lop-thay-tai.xlsx"'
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
