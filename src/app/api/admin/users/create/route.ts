import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  generateBaseUsername,
  resolveUniqueUsername,
  usernameToInternalEmail,
} from "@/lib/auth-helpers";
import { normalizeStudentCode } from "@/lib/class-board-helpers";

export async function POST(request: Request) {
  try {
    // 1. Xác thực phiên người gọi
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Yêu cầu đăng nhập trước khi thực hiện thao tác này." },
        { status: 401 }
      );
    }

    // 2. Kiểm tra vai trò của người gọi trong public.users
    const adminClient = createAdminClient();
    const { data: callerProfile } = await adminClient
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    const callerRole = callerProfile?.role;

    if (!callerRole || (callerRole !== "admin" && callerRole !== "ta")) {
      return NextResponse.json(
        { error: "Từ chối truy cập: Bạn không có quyền cấp tài khoản." },
        { status: 403 }
      );
    }

    // 3. Đọc dữ liệu body
    const body = await request.json();
    const {
      full_name,
      username: requestedUsername,
      password,
      phone,
      role: targetRole,
      class_id,
      student_code: rawStudentCode,
    } = body;

    const studentCode = normalizeStudentCode(rawStudentCode);

    if (!full_name || !password) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ: Họ tên và Mật khẩu." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Mật khẩu phải có ít nhất 6 ký tự." },
        { status: 400 }
      );
    }

    const assignedRole = targetRole || "student";

    if (!["admin", "ta", "student"].includes(assignedRole)) {
      return NextResponse.json(
        { error: "Vai trò không hợp lệ (chỉ chấp nhận admin, ta, student)." },
        { status: 400 }
      );
    }

    // 4. RÀNG BUỘC PHÂN CẤP: Trợ giảng chỉ được quyền tạo Học sinh!
    if (callerRole === "ta" && assignedRole !== "student") {
      return NextResponse.json(
        { error: "Phân quyền không hợp lệ: Trợ giảng chỉ được phép cấp tài khoản Học sinh!" },
        { status: 403 }
      );
    }

    // 4b. Kiểm tra trùng mã HS (nếu có)
    if (studentCode && assignedRole === "student") {
      const { data: codeDup } = await adminClient
        .from("users")
        .select("id")
        .eq("student_code", studentCode)
        .maybeSingle();
      if (codeDup) {
        return NextResponse.json(
          { error: `Mã HS «${studentCode}» đã được dùng.` },
          { status: 400 }
        );
      }
    }

    // 5. XỬ LÝ TÊN ĐĂNG NHẬP (USERNAME) & CHỐNG TRÙNG TÊN:
    // Lấy danh sách các username đã tồn tại từ auth.users
    const { data: existingUsersData } = await adminClient.auth.admin.listUsers({
      perPage: 1000,
    });

    const existingUsernames = (existingUsersData?.users || [])
      .map((u) => u.user_metadata?.username || u.email?.split("@")[0])
      .filter(Boolean);

    // Xác định base username (từ input hoặc sinh từ họ tên)
    const base = (requestedUsername || generateBaseUsername(full_name)).trim().toLowerCase();
    const finalUsername = resolveUniqueUsername(base, existingUsernames);

    // Tạo email định danh nội bộ cho Supabase (chạy ngầm, không lộ ra UI)
    const internalEmail = usernameToInternalEmail(finalUsername);

    // 6. Cấp tài khoản qua Supabase Auth Admin API
    const { data: createdData, error: createError } = await adminClient.auth.admin.createUser({
      email: internalEmail,
      password: password,
      email_confirm: true,
      user_metadata: {
        role: assignedRole,
        full_name: full_name.trim(),
        username: finalUsername,
        phone: phone?.trim() || null,
        student_code:
          assignedRole === "student" ? studentCode : null,
      },
    });

    if (createError) {
      return NextResponse.json(
        { error: `Lỗi tạo tài khoản: ${createError.message}` },
        { status: 400 }
      );
    }

    // 7. Đồng bộ vào bảng public.users
    if (createdData.user) {
      const profilePayload: Record<string, unknown> = {
        id: createdData.user.id,
        role: assignedRole,
        full_name: full_name.trim(),
        phone: phone?.trim() || null,
        username: finalUsername,
      };
      if (assignedRole === "student" && studentCode) {
        profilePayload.student_code = studentCode;
      }
      try {
        await adminClient.from("users").upsert(profilePayload);
      } catch {
        const { username: _u, ...fallback } = profilePayload;
        await adminClient.from("users").upsert(fallback);
      }
    }

    // 8. Tự động ghi danh vào lớp nếu có chọn class_id (dành cho học sinh)
    let enrolledClassName: string | null = null;
    if (createdData.user && assignedRole === "student" && class_id) {
      try {
        const { data: targetClass } = await adminClient
          .from("classes")
          .select("id, name")
          .eq("id", class_id)
          .single();

        if (targetClass) {
          const { error: enrollError } = await adminClient
            .from("class_enrollments")
            .upsert(
              {
                class_id: targetClass.id,
                student_id: createdData.user.id,
              },
              { onConflict: "class_id,student_id", ignoreDuplicates: true }
            );

          if (enrollError) {
            console.error("Lỗi tự động xếp lớp khi tạo học sinh:", enrollError);
          } else {
            enrolledClassName = targetClass.name;
          }
        }
      } catch (enrollErr) {
        console.error("Lỗi xử lý xếp lớp:", enrollErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: enrolledClassName
        ? `Cấp tài khoản thành công và đã xếp vào lớp "${enrolledClassName}"!`
        : `Cấp tài khoản ${assignedRole.toUpperCase()} thành công!`,
      user: {
        id: createdData.user.id,
        username: finalUsername,
        full_name: full_name.trim(),
        role: assignedRole,
        student_code: assignedRole === "student" ? studentCode : null,
        password: password, // Trả lại để hiển thị ngay nút "Copy gửi Zalo"
        class_name: enrolledClassName,
      },
    });
  } catch (err: any) {
    console.error("Lỗi API create user:", err);
    return NextResponse.json(
      { error: err.message || "Đã xảy ra lỗi máy chủ nội bộ." },
      { status: 500 }
    );
  }
}
