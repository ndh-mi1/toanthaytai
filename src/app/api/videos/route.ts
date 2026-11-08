import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  extractYoutubeId,
  toThumbnailUrl,
  toWatchUrl,
} from "@/lib/video-helpers";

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

const VIDEO_SELECT =
  "id, title, video_url, youtube_id, description, grade, topic, chapter, de_bai_url, dap_an_url, handout_url, record_part, program, order_index, is_published, is_featured, created_by, created_at, updated_at";

/**
 * GET /api/videos
 * Query: grade, topic|chapter, program, q, featured
 */
export async function GET(req: NextRequest) {
  try {
    const { user, role, adminSupabase } = await getCaller();
    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const gradeParam = searchParams.get("grade");
    const topic = searchParams.get("topic") || searchParams.get("chapter");
    const program = searchParams.get("program");
    const q = searchParams.get("q")?.trim();
    const featuredOnly = searchParams.get("featured") === "1";

    let query = adminSupabase
      .from("videos")
      .select(VIDEO_SELECT)
      .order("is_featured", { ascending: false })
      .order("order_index", { ascending: true })
      .order("created_at", { ascending: false });

    if (role !== "admin" && role !== "ta") {
      query = query.eq("is_published", true);
    }

    if (gradeParam && gradeParam !== "all") {
      const g = parseInt(gradeParam, 10);
      if (g === 10 || g === 11 || g === 12) {
        query = query.or(`grade.eq.${g},grade.is.null`);
      }
    }

    if (topic && topic !== "all") {
      query = query.or(`topic.eq.${topic},chapter.eq.${topic}`);
    }

    if (program && program !== "all") {
      query = query.eq("program", program);
    }

    if (featuredOnly) {
      query = query.eq("is_featured", true);
    }

    const { data: videos, error } = await query;
    if (error) {
      console.error("GET /api/videos:", error);
      return NextResponse.json(
        { error: "Không thể tải danh sách video." },
        { status: 500 }
      );
    }

    let list = videos || [];

    if (q) {
      const lower = q.toLowerCase();
      list = list.filter(
        (v) =>
          v.title?.toLowerCase().includes(lower) ||
          v.topic?.toLowerCase().includes(lower) ||
          v.chapter?.toLowerCase().includes(lower) ||
          v.program?.toLowerCase().includes(lower) ||
          v.description?.toLowerCase().includes(lower)
      );
    }

    const ids = list.map((v) => v.id);
    const viewCounts: Record<string, number> = {};
    const watchedToday = new Set<string>();

    if (ids.length > 0) {
      if (role === "admin" || role === "ta") {
        const { data: views } = await adminSupabase
          .from("video_views")
          .select("video_id")
          .in("video_id", ids);
        for (const row of views || []) {
          viewCounts[row.video_id] = (viewCounts[row.video_id] || 0) + 1;
        }
      } else {
        const today = new Date().toLocaleDateString("en-CA", {
          timeZone: "Asia/Ho_Chi_Minh",
        });
        const { data: mine } = await adminSupabase
          .from("video_views")
          .select("video_id")
          .eq("student_id", user.id)
          .eq("watch_date", today)
          .in("video_id", ids);
        for (const row of mine || []) watchedToday.add(row.video_id);
      }
    }

    const isStaff = role === "admin" || role === "ta";
    const formatted = list.map((v) => {
      const base = {
        id: v.id,
        title: v.title,
        video_url: v.video_url,
        youtube_id: v.youtube_id || extractYoutubeId(v.video_url) || "",
        description: v.description,
        grade: v.grade,
        topic: v.topic,
        chapter: v.chapter,
        de_bai_url: v.de_bai_url,
        dap_an_url: v.dap_an_url,
        handout_url: v.handout_url,
        record_part: v.record_part,
        program: v.program,
        order_index: v.order_index,
        is_featured: v.is_featured,
        thumbnail_url: toThumbnailUrl(
          v.youtube_id || extractYoutubeId(v.video_url) || ""
        ),
        watched_today: watchedToday.has(v.id),
      };
      // Học sinh chỉ xem — không trả field quản trị
      if (!isStaff) return base;
      return {
        ...base,
        is_published: v.is_published,
        created_by: v.created_by,
        created_at: v.created_at,
        updated_at: v.updated_at,
        view_count: viewCounts[v.id] || 0,
      };
    });

    const chapters = Array.from(
      new Set(
        (videos || [])
          .map((v) => v.chapter || v.topic)
          .filter((t): t is string => !!t && t.trim().length > 0)
      )
    ).sort((a, b) => a.localeCompare(b, "vi"));

    const programs = Array.from(
      new Set(
        (videos || [])
          .map((v) => v.program)
          .filter((t): t is string => !!t && t.trim().length > 0)
      )
    ).sort((a, b) => a.localeCompare(b, "vi"));

    return NextResponse.json({
      videos: formatted,
      topics: chapters,
      chapters,
      programs,
    });
  } catch (err: any) {
    console.error("GET /api/videos unexpected:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/videos — tạo 1 RECORD (staff)
 */
export async function POST(req: NextRequest) {
  try {
    const { user, role, adminSupabase } = await getCaller();
    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }
    if (role !== "admin" && role !== "ta") {
      return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
    }

    const body = await req.json();
    const title = String(body.title || "").trim();
    const rawUrl = String(body.video_url || body.youtube_url || "").trim();
    const youtube_id = extractYoutubeId(rawUrl);

    if (!title) {
      return NextResponse.json({ error: "Thiếu tiêu đề bài học." }, { status: 400 });
    }
    if (!youtube_id) {
      return NextResponse.json(
        { error: "Link YouTube (RECORD) không hợp lệ." },
        { status: 400 }
      );
    }

    let grade: number | null = null;
    if (body.grade !== undefined && body.grade !== null && body.grade !== "") {
      const g = parseInt(String(body.grade), 10);
      if (![10, 11, 12].includes(g)) {
        return NextResponse.json(
          { error: "Khối chỉ nhận 10, 11, 12 hoặc để trống." },
          { status: 400 }
        );
      }
      grade = g;
    }

    const chapter = body.chapter
      ? String(body.chapter).trim()
      : body.topic
        ? String(body.topic).trim()
        : null;

    const payload = {
      title,
      video_url: toWatchUrl(youtube_id),
      youtube_id,
      description: body.description ? String(body.description).trim() : null,
      grade,
      topic: body.topic ? String(body.topic).trim() : chapter,
      chapter,
      de_bai_url: body.de_bai_url ? String(body.de_bai_url).trim() : null,
      dap_an_url: body.dap_an_url ? String(body.dap_an_url).trim() : null,
      handout_url: body.handout_url ? String(body.handout_url).trim() : null,
      record_part:
        body.record_part !== undefined &&
        body.record_part !== null &&
        String(body.record_part).trim() !== ""
          ? parseInt(String(body.record_part), 10) || null
          : null,
      program: body.program ? String(body.program).trim() : null,
      order_index:
        body.order_index !== undefined && body.order_index !== null
          ? parseInt(String(body.order_index), 10) || 0
          : 0,
      is_published: body.is_published !== false,
      is_featured: body.is_featured === true,
      created_by: user.id,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await adminSupabase
      .from("videos")
      .insert(payload)
      .select()
      .single();

    if (error) {
      console.error("POST /api/videos:", error);
      return NextResponse.json(
        { error: "Không thể tạo video: " + error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, video: data }, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/videos unexpected:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
