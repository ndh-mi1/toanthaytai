import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  generateBaseUsername,
  generateSecurePassword,
  resolveUniqueUsername,
  usernameToInternalEmail,
} from "@/lib/auth-helpers";
import {
  buildRosterDiff,
  parseRosterExcel,
  parseRosterTsv,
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
    if (s.student_code) {
      studentsByCode.set(String(s.student_code).toUpperCase(), {
        id: s.id,
        full_name: s.full_name,
        student_code: String(s.student_code).toUpperCase(),
      });
    }
  });

  const classIds = Object.values(classMapping).filter(Boolean) as string[];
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

  const summary = {
    create_and_enroll: diff.filter((d) => d.action === "create_and_enroll").length,
    enroll_existing: diff.filter((d) => d.action === "enroll_existing").length,
    rename_and_enroll: diff.filter((d) => d.action === "rename_and_enroll").length,
    already_enrolled: diff.filter((d) => d.action === "already_enrolled").length,
    skip_unmapped_class: diff.filter((d) => d.action === "skip_unmapped_class")
      .length,
  };

  return { classes: classes || [], diff, summary };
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
    let updateNames = true;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      preview = form.get("preview") !== "false" && form.get("apply") !== "true";
      apply = form.get("apply") === "true";
      updateNames = form.get("update_names") !== "false";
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
      } else if (typeof form.get("tsv") === "string") {
        const parsed = parseRosterTsv(String(form.get("tsv")));
        parsedRows = parsed.rows;
        parseErrors = parsed.errors;
        detectedClasses = parsed.detected_classes;
        format = parsed.format;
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
      classMapping = body.class_mapping || {};
      if (typeof body.tsv === "string" && body.tsv.trim()) {
        tsv = body.tsv;
        const parsed = parseRosterTsv(tsv);
        parsedRows = parsed.rows;
        parseErrors = parsed.errors;
        detectedClasses = parsed.detected_classes;
        format = parsed.format;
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

    if (!Object.keys(classMapping).length) {
      classMapping = suggestClassMapping(detectedClasses, allClasses || []);
    }

    const ctx = await loadDiffContext(admin, parsedRows, classMapping);

    if (preview && !apply) {
      return NextResponse.json({
        preview: true,
        format,
        detected_classes: detectedClasses,
        class_mapping: classMapping,
        classes: ctx.classes,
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

    if (actionable.length === 0) {
      return NextResponse.json({
        success: true,
        message: "Không có thay đổi cần áp dụng.",
        created: [],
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

    // Deduplicate create by student_code (one user, many classes)
    const createsByCode = new Map<string, RosterDiffItem[]>();
    const enrollOnly: RosterDiffItem[] = [];

    for (const d of actionable) {
      if (d.action === "create_and_enroll") {
        const list = createsByCode.get(d.student_code) || [];
        list.push(d);
        createsByCode.set(d.student_code, list);
      } else {
        enrollOnly.push(d);
      }
    }

    for (const [code, items] of Array.from(createsByCode.entries())) {
      const primary = items[0];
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
        applyErrors.push(
          `Tạo ${code} thất bại: ${createError?.message || "unknown"}`
        );
        continue;
      }

      const studentId = createdData.user.id;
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

      for (const item of items) {
        if (!item.class_id) continue;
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
    }

    for (const d of enrollOnly) {
      if (!d.class_id || !d.existing_student_id) continue;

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
          .eq("id", d.existing_student_id);
        if (!renErr) renamed += 1;
      }

      if (d.action === "already_enrolled") continue;

      const { error: enErr } = await admin.from("class_enrollments").upsert(
        {
          class_id: d.class_id,
          student_id: d.existing_student_id,
        },
        { onConflict: "class_id,student_id", ignoreDuplicates: true }
      );
      if (enErr) {
        applyErrors.push(
          `Xếp ${d.student_code} → ${d.class_key}: ${enErr.message}`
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
      message: `Đã tạo ${createdCreds.length} TK, xếp ${enrolled} lượt ghi danh, đổi tên ${renamed}.`,
      created: createdCreds,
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
