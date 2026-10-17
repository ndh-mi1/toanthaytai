import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  generateBaseUsername,
  generateSecurePassword,
  resolveUniqueUsername,
  usernameToInternalEmail,
} from "@/lib/auth-helpers";
import { normalizeStudentCode } from "@/lib/class-board-helpers";
import {
  buildRosterDiff,
  inferClassFieldsFromHeader,
  isPendingClassId,
  parseRosterExcel,
  parseRosterTsv,
  pendingClassId,
  RosterClassMeta,
  RosterDiffItem,
  RosterImportRow,
  suggestClassMapping,
} from "@/lib/roster-import-helpers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function requireStaff() {
  const supabase = createServerClient();
  const admin = createAdminClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const { data: caller } = await admin
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!caller || (caller.role !== "admin" && caller.role !== "ta")) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }

  return { admin, user, role: caller.role as string };
}

async function loadDiffContext(
  admin: ReturnType<typeof createAdminClient>,
  rows: RosterImportRow[],
  classMapping: Record<string, string | null>
) {
  const { data: classes } = await admin
    .from("classes")
    .select("id, name")
    .order("name");

  const { data: students } = await admin
    .from("users")
    .select("id, full_name, student_code")
    .eq("role", "student")
    .not("student_code", "is", null);

  const studentsByCode = new Map<
    string,
    { id: string; full_name: string; student_code: string }
  >();
  (students || []).forEach((s) => {
    const code = normalizeStudentCode(s.student_code);
    if (code) {
      studentsByCode.set(code, {
        id: s.id,
        full_name: s.full_name,
        student_code: code,
      });
    }
  });

  const classIds = (
    Object.values(classMapping).filter(
      (id) => id && !isPendingClassId(id)
    ) as string[]
  );
  const enrollments = new Set<string>();
  if (classIds.length > 0) {
    const { data: ens } = await admin
      .from("class_enrollments")
      .select("class_id, student_id")
      .in("class_id", classIds);
    (ens || []).forEach((e) => {
      enrollments.add(`${e.class_id}:${e.student_id}`);
    });
  }

  const diff = buildRosterDiff({
    rows,
    classMapping,
    studentsByCode,
    enrollments,
  });

  const classesToCreate = Array.from(
    new Set(
      Object.entries(classMapping)
        .filter(([, id]) => isPendingClassId(id))
        .map(([key]) => key)
    )
  );

  const summary = {
    create_and_enroll: diff.filter((d) => d.action === "create_and_enroll").length,
    enroll_existing: diff.filter((d) => d.action === "enroll_existing").length,
    rename_and_enroll: diff.filter((d) => d.action === "rename_and_enroll").length,
    already_enrolled: diff.filter((d) => d.action === "already_enrolled").length,
    skip_unmapped_class: diff.filter((d) => d.action === "skip_unmapped_class")
      .length,
    classes_to_create: classesToCreate.length,
  };

  return { classes: classes || [], diff, summary, classes_to_create: classesToCreate };
}

/**
 * POST /api/classes/roster-import
 * preview | apply Sheet roster (long hoặc wide format)
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireStaff();
    if ("error" in auth && auth.error) return auth.error;
    const { admin } = auth as {
      admin: ReturnType<typeof createAdminClient>;
      role: string;
    };

    const contentType = req.headers.get("content-type") || "";
    let preview = true;
    let apply = false;
    let tsv = "";
    let classMapping: Record<string, string | null> = {};
    let parsedRows: RosterImportRow[] = [];
    let parseErrors: { rowNumber: number; message: string }[] = [];
    let detectedClasses: string[] = [];
    let format: string = "unknown";
    let classMeta: Record<string, RosterClassMeta> = {};
    let updateNames = true;
    let createMissingClasses = true;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      preview = form.get("preview") !== "false" && form.get("apply") !== "true";
      apply = form.get("apply") === "true";
      updateNames = form.get("update_names") !== "false";
      createMissingClasses = form.get("create_missing_classes") !== "false";
      const mapRaw = form.get("class_mapping");
      if (typeof mapRaw === "string" && mapRaw) {
        try {
          classMapping = JSON.parse(mapRaw);
        } catch {
          /* ignore */
        }
      }
      const file = form.get("file");
      if (file instanceof File) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const parsed = parseRosterExcel(buffer);
        parsedRows = parsed.rows;
        parseErrors = parsed.errors;
        detectedClasses = parsed.detected_classes;
        format = parsed.format;
        classMeta = parsed.class_meta || {};
      } else if (typeof form.get("tsv") === "string") {
        const parsed = parseRosterTsv(String(form.get("tsv")));
        parsedRows = parsed.rows;
        parseErrors = parsed.errors;
        detectedClasses = parsed.detected_classes;
        format = parsed.format;
        classMeta = parsed.class_meta || {};
      } else {
        return NextResponse.json(
          { error: "Thiếu file Excel hoặc tsv." },
          { status: 400 }
        );
      }
    } else {
      const body = await req.json();
      preview = body.apply !== true;
      apply = body.apply === true;
      updateNames = body.update_names !== false;
      createMissingClasses = body.create_missing_classes !== false;
      classMapping = body.class_mapping || {};
      if (typeof body.tsv === "string" && body.tsv.trim()) {
        tsv = body.tsv;
        const parsed = parseRosterTsv(tsv);
        parsedRows = parsed.rows;
        parseErrors = parsed.errors;
        detectedClasses = parsed.detected_classes;
        format = parsed.format;
        classMeta = parsed.class_meta || {};
      } else if (Array.isArray(body.rows)) {
        parsedRows = body.rows;
        detectedClasses = Array.from(
          new Set(parsedRows.map((r) => r.class_key))
        );
        format = "long";
      } else {
        return NextResponse.json(
          { error: "Cần tsv, rows hoặc file Excel." },
          { status: 400 }
        );
      }
    }

    const { data: allClasses } = await admin
      .from("classes")
      .select("id, name")
      .order("name");

    // Gợi ý map lớp đã có; ca chưa khớp → đánh dấu tạo mới (mặc định)
    if (!Object.keys(classMapping).length) {
      classMapping = suggestClassMapping(detectedClasses, allClasses || []);
    }
    for (const key of detectedClasses) {
      const cur = classMapping[key];
      if (cur && !isPendingClassId(cur)) continue;
      if (createMissingClasses) {
        classMapping[key] = pendingClassId(key);
      } else if (!cur) {
        classMapping[key] = null;
      }
    }

    // APPLY: tạo lớp thật trước khi diff / ghi danh
    const createdClassNames: string[] = [];
    if (apply && createMissingClasses) {
      for (const key of detectedClasses) {
        if (!isPendingClassId(classMapping[key])) continue;
        const codes = parsedRows
          .filter((r) => r.class_key === key)
          .map((r) => r.student_code);
        const meta = inferClassFieldsFromHeader(
          key,
          codes,
          classMeta[key] || null
        );

        // Trùng tên lớp đã có → tái dùng
        const existed = (allClasses || []).find(
          (c) =>
            c.name.trim().toLowerCase() === meta.name.trim().toLowerCase()
        );
        if (existed) {
          classMapping[key] = existed.id;
          continue;
        }

        const { data: createdCls, error: clsErr } = await admin
          .from("classes")
          .insert({
            name: meta.name,
            grade: meta.grade,
            level: meta.level,
            schedule_day: meta.schedule_day,
            schedule_time: meta.schedule_time,
            ta_id: null,
          })
          .select("id, name")
          .single();

        if (clsErr || !createdCls) {
          return NextResponse.json(
            {
              error: `Không tạo được lớp «${meta.name}»: ${clsErr?.message || "unknown"}`,
            },
            { status: 500 }
          );
        }
        classMapping[key] = createdCls.id;
        createdClassNames.push(createdCls.name);
        allClasses?.push({ id: createdCls.id, name: createdCls.name });
      }
    }

    const ctx = await loadDiffContext(admin, parsedRows, classMapping);

    if (preview && !apply) {
      return NextResponse.json({
        preview: true,
        format,
        detected_classes: detectedClasses,
        class_mapping: classMapping,
        classes: ctx.classes,
        classes_to_create: ctx.classes_to_create,
        create_missing_classes: createMissingClasses,
        parse_errors: parseErrors,
        diff: ctx.diff,
        summary: ctx.summary,
        valid_rows: parsedRows.length,
      });
    }

    // APPLY
    const actionable = ctx.diff.filter(
      (d) =>
        d.action === "create_and_enroll" ||
        d.action === "enroll_existing" ||
        d.action === "rename_and_enroll"
    );

    if (actionable.length === 0 && createdClassNames.length === 0) {
      return NextResponse.json({
        success: true,
        message: "Không có thay đổi cần áp dụng.",
        created: [],
        classes_created: [],
        enrolled: 0,
        renamed: 0,
        skipped: ctx.summary.already_enrolled + ctx.summary.skip_unmapped_class,
      });
    }

    const { data: authUsers } = await admin.auth.admin.listUsers({
      perPage: 1000,
    });
    const existingUsernames = (authUsers?.users || [])
      .map((u) => u.user_metadata?.username || u.email?.split("@")[0])
      .filter(Boolean) as string[];

    const createdCreds: {
      student_code: string;
      full_name: string;
      username: string;
      password: string;
    }[] = [];

    let enrolled = 0;
    let renamed = 0;
    const applyErrors: string[] = [];

    // 1 mã HS = 1 tài khoản; nhiều lớp = nhiều enrollment
    const createsByCode = new Map<string, RosterDiffItem[]>();
    const enrollOnly: RosterDiffItem[] = [];
    const studentIdByCode = new Map<string, string>();

    for (const d of actionable) {
      const code = normalizeStudentCode(d.student_code) || d.student_code;
      if (d.action === "create_and_enroll") {
        const list = createsByCode.get(code) || [];
        list.push({ ...d, student_code: code });
        createsByCode.set(code, list);
      } else {
        enrollOnly.push({ ...d, student_code: code });
      }
      if (d.existing_student_id) {
        studentIdByCode.set(code, d.existing_student_id);
      }
    }

    const enrollStudentInClasses = async (
      code: string,
      studentId: string,
      items: RosterDiffItem[]
    ) => {
      for (const item of items) {
        if (!item.class_id || isPendingClassId(item.class_id)) continue;
        const { error: enErr } = await admin.from("class_enrollments").upsert(
          { class_id: item.class_id, student_id: studentId },
          { onConflict: "class_id,student_id", ignoreDuplicates: true }
        );
        if (enErr) {
          applyErrors.push(`Xếp ${code} → ${item.class_key}: ${enErr.message}`);
        } else {
          enrolled += 1;
        }
      }
    };

    for (const [code, items] of Array.from(createsByCode.entries())) {
      const primary = items[0];

      // Đã có sẵn theo mã → không tạo trùng, chỉ xếp lớp
      const { data: existingByCode } = await admin
        .from("users")
        .select("id, full_name, student_code")
        .eq("role", "student")
        .eq("student_code", code)
        .maybeSingle();

      if (existingByCode?.id) {
        studentIdByCode.set(code, existingByCode.id);
        await enrollStudentInClasses(code, existingByCode.id, items);
        continue;
      }

      const password = generateSecurePassword(8);
      const base = generateBaseUsername(primary.full_name);
      const username = resolveUniqueUsername(base, existingUsernames);
      existingUsernames.push(username);
      const email = usernameToInternalEmail(username);

      const { data: createdData, error: createError } =
        await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            role: "student",
            full_name: primary.full_name,
            username,
            student_code: code,
          },
        });

      if (createError || !createdData.user) {
        // Race / mã đã tồn tại — tìm lại theo mã rồi xếp lớp
        const { data: again } = await admin
          .from("users")
          .select("id")
          .eq("role", "student")
          .eq("student_code", code)
          .maybeSingle();
        if (again?.id) {
          studentIdByCode.set(code, again.id);
          await enrollStudentInClasses(code, again.id, items);
        } else {
          applyErrors.push(
            `Tạo ${code} thất bại: ${createError?.message || "unknown"}`
          );
        }
        continue;
      }

      const studentId = createdData.user.id;
      studentIdByCode.set(code, studentId);
      await admin.from("users").upsert({
        id: studentId,
        role: "student",
        full_name: primary.full_name,
        student_code: code,
        username,
      });

      createdCreds.push({
        student_code: code,
        full_name: primary.full_name,
        username,
        password,
      });

      await enrollStudentInClasses(code, studentId, items);
    }

    for (const d of enrollOnly) {
      if (!d.class_id || isPendingClassId(d.class_id)) continue;

      const code = d.student_code;
      let studentId =
        d.existing_student_id || studentIdByCode.get(code) || null;

      if (!studentId) {
        const { data: found } = await admin
          .from("users")
          .select("id")
          .eq("role", "student")
          .eq("student_code", code)
          .maybeSingle();
        studentId = found?.id || null;
        if (studentId) studentIdByCode.set(code, studentId);
      }

      if (!studentId) {
        applyErrors.push(
          `Không tìm thấy HS mã ${code} để xếp vào ${d.class_key}`
        );
        continue;
      }

      if (
        updateNames &&
        (d.action === "rename_and_enroll" || d.action === "already_enrolled") &&
        d.existing_full_name &&
        d.existing_full_name.trim().toLowerCase() !==
          d.full_name.trim().toLowerCase()
      ) {
        const { error: renErr } = await admin
          .from("users")
          .update({ full_name: d.full_name })
          .eq("id", studentId);
        if (!renErr) renamed += 1;
      }

      if (d.action === "already_enrolled") continue;

      const { error: enErr } = await admin.from("class_enrollments").upsert(
        {
          class_id: d.class_id,
          student_id: studentId,
        },
        { onConflict: "class_id,student_id", ignoreDuplicates: true }
      );
      if (enErr) {
        applyErrors.push(
          `Xếp ${code} → ${d.class_key}: ${enErr.message}`
        );
      } else {
        enrolled += 1;
      }
    }

    // Rename-only already enrolled
    if (updateNames) {
      for (const d of ctx.diff) {
        if (
          d.action === "already_enrolled" &&
          d.existing_student_id &&
          d.existing_full_name &&
          d.existing_full_name.trim().toLowerCase() !==
            d.full_name.trim().toLowerCase()
        ) {
          const { error: renErr } = await admin
            .from("users")
            .update({ full_name: d.full_name })
            .eq("id", d.existing_student_id);
          if (!renErr) renamed += 1;
        }
      }
    }

    return NextResponse.json({
      success: applyErrors.length === 0,
      message: [
        createdClassNames.length
          ? `Tạo ${createdClassNames.length} lớp (${createdClassNames.join(", ")})`
          : null,
        `Tạo ${createdCreds.length} TK`,
        `xếp ${enrolled} lượt`,
        renamed ? `đổi tên ${renamed}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      created: createdCreds,
      classes_created: createdClassNames,
      enrolled,
      renamed,
      errors: applyErrors,
      skipped: ctx.summary.already_enrolled + ctx.summary.skip_unmapped_class,
    });
  } catch (err: any) {
    console.error("roster-import:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ." },
      { status: 500 }
    );
  }
}
