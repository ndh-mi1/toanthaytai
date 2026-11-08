import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractYoutubeId, toWatchUrl } from "@/lib/video-helpers";

export const dynamic = "force-dynamic";

async function getCaller() {
  const supabase = createServerClient();
  const adminSupabase = createAdminClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, role: null as string | null, adminSupabase };

  const { data: caller } = await adminSupabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  return {
    user,
    role: (caller?.role as string) || "student",
    adminSupabase,
  };
}

/**
 * GET /api/videos/[id]
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, role, adminSupabase } = await getCaller();
    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { data, error } = await adminSupabase
      .from("videos")
      .select(
        "id, title, video_url, youtube_id, description, grade, topic, chapter, de_bai_url, dap_an_url, handout_url, record_part, program, order_index, is_published, is_featured, created_by, created_at, updated_at"
      )
      .eq("id", params.id)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ error: "Không tìm thấy video." }, { status: 404 });
    }

    const isStaff = role === "admin" || role === "ta";
    if (!data.is_published && !isStaff) {
      return NextResponse.json({ error: "Video chưa được đăng." }, { status: 404 });
    }

    if (!isStaff) {
      const {
        is_published: _p,
        created_by: _c,
        created_at: _ca,
        updated_at: _ua,
        ...publicVideo
      } = data;
      return NextResponse.json({ video: publicVideo });
    }

    return NextResponse.json({ video: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/videos/[id] — staff
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, role, adminSupabase } = await getCaller();
    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }
    if (role !== "admin" && role !== "ta") {
      return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
    }

    const body = await req.json();
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.title !== undefined) {
      const title = String(body.title).trim();
      if (!title) {
        return NextResponse.json({ error: "Tiêu đề không được trống." }, { status: 400 });
      }
      updates.title = title;
    }

    if (body.video_url !== undefined || body.youtube_url !== undefined) {
      const raw = String(body.video_url || body.youtube_url || "").trim();
      const youtube_id = extractYoutubeId(raw);
      if (!youtube_id) {
        return NextResponse.json(
          { error: "Link YouTube không hợp lệ." },
          { status: 400 }
        );
      }
      updates.youtube_id = youtube_id;
      updates.video_url = toWatchUrl(youtube_id);
    }

    if (body.description !== undefined) {
      updates.description = body.description
        ? String(body.description).trim()
        : null;
    }

    if (body.grade !== undefined) {
      if (body.grade === null || body.grade === "") {
        updates.grade = null;
      } else {
        const g = parseInt(String(body.grade), 10);
        if (![10, 11, 12].includes(g)) {
          return NextResponse.json(
            { error: "Khối chỉ nhận 10, 11, 12 hoặc để trống." },
            { status: 400 }
          );
        }
        updates.grade = g;
      }
    }

    if (body.topic !== undefined) {
      updates.topic = body.topic ? String(body.topic).trim() : null;
    }

    if (body.chapter !== undefined) {
      updates.chapter = body.chapter ? String(body.chapter).trim() : null;
      if (updates.chapter && body.topic === undefined) {
        updates.topic = updates.chapter;
      }
    }

    for (const key of ["de_bai_url", "dap_an_url", "handout_url", "program"] as const) {
      if (body[key] !== undefined) {
        updates[key] = body[key] ? String(body[key]).trim() : null;
      }
    }

    if (body.record_part !== undefined) {
      if (body.record_part === null || body.record_part === "") {
        updates.record_part = null;
      } else {
        updates.record_part = parseInt(String(body.record_part), 10) || null;
      }
    }

    if (body.order_index !== undefined) {
      updates.order_index = parseInt(String(body.order_index), 10) || 0;
    }

    if (body.is_published !== undefined) {
      updates.is_published = !!body.is_published;
    }

    if (body.is_featured !== undefined) {
      updates.is_featured = !!body.is_featured;
    }

    const { data, error } = await adminSupabase
      .from("videos")
      .update(updates)
      .eq("id", params.id)
      .select()
      .single();

    if (error) {
      console.error("PATCH /api/videos/[id]:", error);
      return NextResponse.json(
        { error: "Không thể cập nhật: " + error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, video: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/videos/[id] — staff
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, role, adminSupabase } = await getCaller();
    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }
    if (role !== "admin" && role !== "ta") {
      return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
    }

    const { error } = await adminSupabase.from("videos").delete().eq("id", params.id);
    if (error) {
      console.error("DELETE /api/videos/[id]:", error);
      return NextResponse.json(
        { error: "Không thể xóa video: " + error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
