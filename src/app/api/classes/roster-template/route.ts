import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

export const dynamic = "force-dynamic";

/**
 * GET /api/classes/roster-template
 * Mẫu Excel danh sách học sinh để import lên hệ thống (sau đó điểm danh trên web).
 */
export async function GET() {
  try {
    const wb = XLSX.utils.book_new();

    // Sheet chính: 1 lớp / 1 danh sách (dễ điền nhất)
    const oneClass = [
      ["Mã HS", "Họ và tên"],
      ["K18-001", "Nguyễn Văn A"],
      ["K18-002", "Trần Thị B"],
      ["K18-003", "Lê Văn C"],
      ["", ""],
      ["# Đổi tên sheet thành tên lớp trên hệ thống (vd Đại D1), hoặc dùng sheet Nhieu_lop."],
    ];
    const wsOne = XLSX.utils.aoa_to_sheet(oneClass);
    XLSX.utils.book_append_sheet(wb, wsOne, "Dai_D1");

    // Nhiều lớp trong một file
    const multi = [
      ["Lớp", "Mã HS", "Họ và tên"],
      ["Đại D1", "K18-001", "Nguyễn Văn A"],
      ["Đại D1", "K18-002", "Trần Thị B"],
      ["Hình H1", "K18-010", "Lê Văn C"],
      ["Hình H1", "K18-011", "Phạm Thị D"],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(multi), "Nhieu_lop");

    const guide = XLSX.utils.aoa_to_sheet([
      ["Hướng dẫn — Import danh sách HS rồi điểm danh trên web"],
      [
        "1. Tạo lớp trên Admin (nếu chưa có) — tên lớp nên khớp cột Lớp / tên sheet (vd Đại D1, Hình H1).",
      ],
      [
        "2. Điền danh sách: Mã HS (vd K18-001) + Họ và tên. Sheet Dai_D1 = một lớp; sheet Nhieu_lop = nhiều lớp.",
      ],
      [
        "3. Admin → tab Lớp → nút xanh «Import danh sách HS» → upload / dán → map ca → Áp dụng.",
      ],
      [
        "4. Hệ thống tạo tài khoản (username + mật khẩu one-shot) và xếp HS vào lớp.",
      ],
      [
        "5. Điểm danh: trên Bảng ca, bấm «Đ.danh» của cột lớp → mở phiên GPS → tick có mặt ngay trên danh sách HS (không cần import Sheet checkbox).",
      ],
      [
        "Wide Sheet thầy (nhiều ca cạnh nhau: MÃ HS | HỌ VÀ TÊN dưới header ca) cũng dán được vào ô Import.",
      ],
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
      'attachment; filename="mau-danh-sach-hoc-sinh-thay-tai.xlsx"'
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
