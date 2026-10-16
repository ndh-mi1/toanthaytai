import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/videos/[id]/view
 * Ghi nhận lượt xem nhẹ (unique học sinh × video × ngày VN).
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { data: video } = await adminSupabase
      .from("videos")
      .select("id, is_published")
      .eq("id", params.id)
      .maybeSingle();

    if (!video || !video.is_published) {
      return NextResponse.json({ error: "Không tìm thấy video." }, { status: 404 });
    }

    const watch_date = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
    });

    const { error } = await adminSupabase.from("video_views").upsert(
      {
        video_id: params.id,
        student_id: user.id,
        watch_date,
        watched_at: new Date().toISOString(),
      },
      { onConflict: "video_id,student_id,watch_date", ignoreDuplicates: true }
    );

    if (error) {
      // Không chặn xem video nếu ghi view lỗi
      console.error("POST view:", error);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
