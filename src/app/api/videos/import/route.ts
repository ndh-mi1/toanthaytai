import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  parseVideoImportExcel,
  parseVideoImportObjects,
  parseVideoImportTsv,
  VideoImportRow,
} from "@/lib/video-helpers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function rowPayload(row: VideoImportRow, userId: string) {
  return {
    title: row.title,
    video_url: row.youtube_url,
    youtube_id: row.youtube_id,
    description: row.description,
    grade: row.grade,
    topic: row.topic || row.chapter,
    chapter: row.chapter,
    de_bai_url: row.de_bai_url,
    dap_an_url: row.dap_an_url,
    handout_url: row.handout_url,
    record_part: row.record_part,
    program: row.program,
    order_index: row.order_index,
    is_published: row.is_published,
    is_featured: row.is_featured,
    created_by: userId,
    updated_at: new Date().toISOString(),
  };
}

/**
 * POST /api/videos/import
 * Hỗ trợ form Sheet thầy (Excel nhiều tab) + flat TSV.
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

    const role = caller?.role || "student";
    if (role !== "admin" && role !== "ta") {
      return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
    }

    const contentType = req.headers.get("content-type") || "";
    let mode: "insert" | "upsert" = "upsert";
    let preview = false;
    let rows: VideoImportRow[] = [];
    let errors: { rowNumber: number; message: string }[] = [];
    let format = "unknown";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      mode = form.get("mode") === "insert" ? "insert" : "upsert";
      preview = form.get("preview") === "true" || form.get("preview") === "1";
      const file = form.get("file");
      if (!file || !(file instanceof File)) {
        return NextResponse.json({ error: "Thiếu file Excel." }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const parsed = parseVideoImportExcel(buffer);
      rows = parsed.rows;
      errors = parsed.errors;
      format = parsed.format;
    } else {
      const body = await req.json();
      mode = body.mode === "insert" ? "insert" : "upsert";
      preview = !!body.preview;

      if (typeof body.tsv === "string") {
        const parsed = parseVideoImportTsv(body.tsv);
        rows = parsed.rows;
        errors = parsed.errors;
        format = parsed.format;
      } else if (Array.isArray(body.rows)) {
        // rows đã preview — tin payload nếu có youtube_id
        const hasParsed = body.rows.every(
          (r: Record<string, unknown>) => r.youtube_id && r.title
        );
        if (hasParsed) {
          rows = body.rows as VideoImportRow[];
          format = body.format || "flat";
        } else {
          const parsed = parseVideoImportObjects(body.rows, 2);
          rows = parsed.rows;
          errors = parsed.errors;
          format = parsed.format;
        }
      } else {
        return NextResponse.json(
          { error: "Cần gửi tsv, rows hoặc file Excel." },
          { status: 400 }
        );
      }
    }

    if (rows.length === 0 && !preview) {
      return NextResponse.json(
        { error: "Không có dòng hợp lệ để import.", errors, format },
        { status: 400 }
      );
    }

    // Nhận diện youtube_id đã có trong DB → bỏ qua, chỉ thêm bản mới
    const youtubeIds = Array.from(
      new Set(rows.map((r) => r.youtube_id).filter(Boolean))
    );
    const existingIds = new Set<string>();
    const CHUNK = 200;
    for (let i = 0; i < youtubeIds.length; i += CHUNK) {
      const chunk = youtubeIds.slice(i, i + CHUNK);
      const { data: existingRows, error: existErr } = await adminSupabase
        .from("videos")
        .select("youtube_id")
        .in("youtube_id", chunk);
      if (existErr) {
        console.error("Import existing lookup:", existErr);
        return NextResponse.json(
          { error: "Không kiểm tra được video đã import: " + existErr.message },
          { status: 500 }
        );
      }
      for (const row of existingRows || []) {
        if (row.youtube_id) existingIds.add(row.youtube_id);
      }
    }

    const rowsWithStatus = rows.map((row) => ({
      ...row,
      already_imported: existingIds.has(row.youtube_id),
    }));
    const alreadyCount = rowsWithStatus.filter((r) => r.already_imported).length;
    const newCount = rowsWithStatus.length - alreadyCount;

    if (preview) {
      return NextResponse.json({
        preview: true,
        format,
        rows: rowsWithStatus,
        errors,
        valid_count: rows.length,
        error_count: errors.length,
        already_imported_count: alreadyCount,
        new_count: newCount,
      });
    }

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Không có dòng hợp lệ để import.", errors, format },
        { status: 400 }
      );
    }

    let inserted = 0;
    let skipped = 0;
    const importErrors: { rowNumber: number; message: string }[] = [...errors];

    const toInsert = rows.filter((row) => {
      if (existingIds.has(row.youtube_id)) {
        skipped += 1;
        return false;
      }
      return true;
    });

    // mode insert|upsert đều chỉ thêm mới (không update / không nhân bản)
    void mode;
    if (toInsert.length > 0) {
      const payloads = toInsert.map((row) => rowPayload(row, user.id));
      const BATCH = 50;
      for (let i = 0; i < payloads.length; i += BATCH) {
        const batch = payloads.slice(i, i + BATCH);
        const { data, error } = await adminSupabase
          .from("videos")
          .insert(batch)
          .select("id");
        if (error) {
          console.error("Import insert batch:", error);
          return NextResponse.json(
            {
              error: "Import thất bại: " + error.message,
              inserted,
              skipped,
              errors: importErrors,
            },
            { status: 500 }
          );
        }
        inserted += data?.length || 0;
      }
    }

    return NextResponse.json({
      success: true,
      mode: "skip_existing",
      format,
      inserted,
      updated: 0,
      skipped,
      valid_count: rows.length,
      errors: importErrors,
    });
  } catch (err: any) {
    console.error("POST /api/videos/import:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
