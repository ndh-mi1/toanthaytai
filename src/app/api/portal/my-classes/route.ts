import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateClassSchedule } from "@/lib/schedule-helpers";

export const dynamic = "force-dynamic";

/**
 * GET /api/portal/my-classes
 * Lấy danh sách các lớp học sinh đã ghi danh kèm đánh giá Smart Suggestion thời gian thực
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const adminSupabase = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để xem thông tin lớp học của bạn." },
        { status: 401 }
      );
    }

    // 1. Truy vấn các lớp học sinh đã ghi danh qua bảng class_enrollments
    const { data: enrollments, error } = await adminSupabase
      .from("class_enrollments")
      .select(`
        id,
        created_at,
        class:classes!class_enrollments_class_id_fkey(
          id,
          name,
          grade,
          level,
          schedule_day,
          schedule_time,
          ta:users!classes_ta_id_fkey(id, full_name, phone)
        )
      `)
      .eq("student_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Lỗi lấy my-classes:", error);
      return NextResponse.json(
        { error: "Không thể lấy danh sách lớp học của bạn." },
        { status: 500 }
      );
    }

    const now = new Date();

    // 2. Định dạng từng lớp và đánh giá lịch học thời gian thực
    const formattedClasses = (enrollments || [])
      .map((item: any) => {
        const c = item.class;
        if (!c) return null;

        const scheduleEval = evaluateClassSchedule(c.schedule_day, c.schedule_time, now);

        return {
          enrollment_id: item.id,
          class_id: c.id,
          name: c.name,
          grade: c.grade,
          level: c.level,
          schedule_day: c.schedule_day,
          schedule_time: c.schedule_time,
          ta_name: c.ta?.full_name || null,
          ta_phone: c.ta?.phone || null,
          schedule_status: scheduleEval,
          enrolled_at: item.created_at,
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);

    // 3. Tính toán Smart Suggestion: Lớp nào đang diễn ra hoặc sắp bắt đầu?
    let activeClass: any = null;
    let upcomingTodayClass: any = null;
    let nextUpcomingClass: any = null;

    for (const cls of formattedClasses) {
      if (cls.schedule_status.status === "in_session") {
        activeClass = cls;
        break; // Ưu tiên số 1: Lớp đang học
      } else if (cls.schedule_status.status === "upcoming_today") {
        if (
          !upcomingTodayClass ||
          (cls.schedule_status.minutesUntilStart || 9999) <
            (upcomingTodayClass.schedule_status.minutesUntilStart || 9999)
        ) {
          upcomingTodayClass = cls;
        }
      } else if (cls.schedule_status.status === "upcoming_week") {
        if (!nextUpcomingClass) {
          nextUpcomingClass = cls;
        }
      }
    }

    const primarySuggestedClass = activeClass || upcomingTodayClass || nextUpcomingClass;

    return NextResponse.json({
      classes: formattedClasses,
      total_enrolled: formattedClasses.length,
      smart_suggestion: {
        has_active_now: !!activeClass,
        active_class: activeClass,
        upcoming_today: upcomingTodayClass,
        primary_class: primarySuggestedClass,
      },
    });
  } catch (err: any) {
    console.error("Lỗi API GET /api/portal/my-classes:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
