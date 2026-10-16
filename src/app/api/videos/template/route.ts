import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import * as fs from "fs";
import * as path from "path";
import { buildVideoTemplateWorkbook } from "@/lib/video-helpers";

export const dynamic = "force-dynamic";

/**
 * GET /api/videos/template
 * Tải Excel mẫu import video (Form + Hướng dẫn).
 */
export async function GET() {
  try {
    const wb = buildVideoTemplateWorkbook();
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const templateDirPath = path.resolve(process.cwd(), "public", "templates");
    if (!fs.existsSync(templateDirPath)) {
      fs.mkdirSync(templateDirPath, { recursive: true });
    }
    const templateFilePath = path.resolve(
      templateDirPath,
      "mau-video-bai-giang-thay-tai.xlsx"
    );
    fs.writeFileSync(templateFilePath, buffer);

    const headers = new Headers();
    headers.set(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    headers.set(
      "Content-Disposition",
      'attachment; filename="mau-video-bai-giang-thay-tai.xlsx"'
    );
    headers.set("Cache-Control", "no-store, max-age=0");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers,
    });
  } catch (err: any) {
    console.error("GET /api/videos/template:", err);
    return NextResponse.json(
      { error: "Không thể tạo file mẫu: " + (err.message || "Lỗi nội bộ") },
      { status: 500 }
    );
  }
}
