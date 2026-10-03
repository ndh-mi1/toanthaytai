import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const ALLOWED_STATUS = new Set(["new", "contacted", "enrolled", "closed"]);

/**
 * PATCH /api/consultation-leads/[id]
 * Admin + TA: cập nhật trạng thái / ghi chú nội bộ.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: caller } = await admin
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    const role = caller?.role || user.user_metadata?.role;
    if (role !== "admin" && role !== "ta") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      handled_by: user.id,
    };

    if (body.status !== undefined) {
      if (!ALLOWED_STATUS.has(String(body.status))) {
        return NextResponse.json(
          { error: "Trạng thái không hợp lệ." },
          { status: 400 }
        );
      }
      updates.status = body.status;
    }

    if (body.staff_note !== undefined) {
      updates.staff_note = String(body.staff_note || "").trim().slice(0, 1000) || null;
    }

    const { data, error } = await admin
      .from("consultation_leads")
      .update(updates)
      .eq("id", params.id)
      .select("id, status, staff_note, handled_by, updated_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, lead: data });
  } catch (err: any) {
    console.error("PATCH /api/consultation-leads/[id]:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
