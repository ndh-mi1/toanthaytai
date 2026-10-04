import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export interface FormattedAssistant {
  id: string;
  name: string;
  role: string;
  specialty: string;
  assignedGrades: string;
  phone?: string;
  initial: string;
  avatarUrl?: string;
  classes: {
    id: string;
    name: string;
    grade: number;
    level: string;
  }[];
}

/**
 * GET /api/assistants
 * Trả về danh sách trợ giảng thật đã được cấp tài khoản trong hệ thống (role = 'ta')
 * kèm theo danh sách lớp / khối được phân công phụ trách.
 */
export async function GET() {
  try {
    const adminSupabase = createAdminClient();

    // 1. Truy vấn các tài khoản có role là 'ta'
    const { data: tas, error: errTas } = await adminSupabase
      .from("users")
      .select("id, full_name, phone, created_at")
      .eq("role", "ta")
      .order("created_at", { ascending: true });

    if (errTas) {
      console.error("Lỗi truy vấn trợ giảng từ users:", errTas);
      return NextResponse.json({ assistants: [] }, { status: 500 });
    }

    // 2. Truy vấn thông tin lớp để biết trợ giảng đang phụ trách lớp / khối nào
    const { data: classesData, error: errClasses } = await adminSupabase
      .from("classes")
      .select("id, name, grade, level, schedule_day, schedule_time, ta_id");

    if (errClasses) {
      console.warn("Lỗi truy vấn classes cho trợ giảng:", errClasses);
    }

    const allClasses = classesData || [];

    // 3. Chuẩn hóa dữ liệu từng trợ giảng
    const formattedAssistants: FormattedAssistant[] = (tas || []).map((ta) => {
      // Làm sạch tên: bỏ hậu tố (Trợ Giảng), (TA) nếu có trong DB
      const cleanName = (ta.full_name || "")
        .replace(/\s*\((Trợ Giảng|TA)\)/gi, "")
        .trim();

      // Lọc các lớp mà trợ giảng này phụ trách
      const myClasses = allClasses.filter((c) => c.ta_id === ta.id);

      // Tính khối và danh sách tên lớp
      let assignedGrades = "Toán THPT";
      const classNames = myClasses.map((c) => c.name).filter(Boolean).join(", ");

      if (myClasses.length > 0) {
        const distinctGrades = Array.from(new Set(myClasses.map((c) => c.grade))).sort();
        assignedGrades = `Khối ${distinctGrades.join(" · ")}` + (classNames ? ` · Lớp ${classNames}` : "");
      } else {
        assignedGrades = "Hỗ trợ chung các khối";
      }

      // Lấy chữ cái đầu của tên (theo chuẩn tiếng Việt: lấy ký tự đầu của từ cuối cùng)
      const nameParts = cleanName.split(/\s+/).filter(Boolean);
      const lastNameWord = nameParts[nameParts.length - 1] || cleanName;
      const initial = (lastNameWord[0] || "T").toUpperCase();

      // Chuyên môn / Vai trò hỗ trợ
      const specialty =
        myClasses.length > 0
          ? `Đồng hành cùng lớp ${classNames}, đôn đốc nộp bài tập về nhà và giải đáp thắc mắc 24/7 cho học sinh.`
          : "Theo dõi chuyên cần, hướng dẫn làm bài tập về nhà và giải đáp thắc mắc phương pháp giải.";

      return {
        id: ta.id,
        name: cleanName,
        role: "Trợ giảng",
        specialty,
        assignedGrades,
        phone: ta.phone || "",
        initial,
        classes: myClasses.map((c) => ({
          id: c.id,
          name: c.name,
          grade: c.grade,
          level: c.level,
        })),
      };
    });

    return NextResponse.json({
      assistants: formattedAssistants,
      count: formattedAssistants.length,
    });
  } catch (err: any) {
    console.error("Lỗi API GET /api/assistants:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ nội bộ.", assistants: [] },
      { status: 500 }
    );
  }
}
