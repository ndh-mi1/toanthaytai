import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/videos/[id]/comments — danh sách bình luận
 * POST — đăng bình luận (user đã đăng nhập)
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createServerClient();
    const admin = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { data: video } = await admin
      .from("videos")
      .select("id, is_published")
      .eq("id", params.id)
      .maybeSingle();
    if (!video) {
      return NextResponse.json({ error: "Không tìm thấy video." }, { status: 404 });
    }

    const { data: rows, error } = await admin
      .from("video_comments")
      .select("id, body, created_at, user_id")
      .eq("video_id", params.id)
      .order("created_at", { ascending: true })
      .limit(100);

    if (error) {
      console.error("GET comments:", error);
      return NextResponse.json(
        { error: "Không tải được bình luận.", comments: [] },
        { status: 500 }
      );
    }

    const userIds = Array.from(
      new Set((rows || []).map((r) => r.user_id).filter(Boolean))
    );
    const nameMap = new Map<string, string>();
    if (userIds.length) {
      const { data: users } = await admin
        .from("users")
        .select("id, full_name, username")
        .in("id", userIds);
      for (const u of users || []) {
        nameMap.set(u.id, u.full_name || u.username || "Học sinh");
      }
    }

    const comments = (rows || []).map((r) => ({
      id: r.id,
      body: r.body,
      created_at: r.created_at,
      author_name: nameMap.get(r.user_id) || "Học sinh",
      is_mine: r.user_id === user.id,
    }));

    return NextResponse.json({ comments });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createServerClient();
    const admin = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const text = String(body.body || body.text || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Nhập nội dung bình luận." }, { status: 400 });
    }
    if (text.length > 1000) {
      return NextResponse.json(
        { error: "Bình luận tối đa 1000 ký tự." },
        { status: 400 }
      );
    }

    const { data: video } = await admin
      .from("videos")
      .select("id, is_published")
      .eq("id", params.id)
      .maybeSingle();
    if (!video || !video.is_published) {
      return NextResponse.json({ error: "Không tìm thấy video." }, { status: 404 });
    }

    const { data, error } = await admin
      .from("video_comments")
      .insert({
        video_id: params.id,
        user_id: user.id,
        body: text,
      })
      .select("id, body, created_at, user_id")
      .single();

    if (error) {
      console.error("POST comment:", error);
      return NextResponse.json(
        { error: "Không gửi được bình luận. Kiểm tra migration video_comments." },
        { status: 500 }
      );
    }

    const { data: me } = await admin
      .from("users")
      .select("full_name, username")
      .eq("id", user.id)
      .maybeSingle();

    return NextResponse.json({
      comment: {
        id: data.id,
        body: data.body,
        created_at: data.created_at,
        author_name: me?.full_name || me?.username || "Học sinh",
        is_mine: true,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
