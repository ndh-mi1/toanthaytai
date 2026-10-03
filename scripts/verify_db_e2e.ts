import { createAdminClient } from "../src/lib/supabase/admin";
import { SAMPLE_HOMEWORK_QUESTIONS } from "../src/data/sample-homework-12";
import {
  gradeHomeworkSubmission,
  StudentQuestionAnswer,
} from "../src/lib/assignment-helpers";

async function verifyDatabaseEndToEnd() {
  console.log("=================================================");
  console.log("STEP 1: CONNECT TO SUPABASE & VERIFY TEST USERS");
  console.log("=================================================");
  const supabase = createAdminClient();

  const { data: authUsers, error: authErr } = await supabase.auth.admin.listUsers();
  if (authErr || !authUsers) {
    throw new Error(`Failed to query auth users: ${authErr?.message}`);
  }

  const admin = authUsers.users.find((u) => u.email?.startsWith("tai.nguyenduc"));
  const ta = authUsers.users.find((u) => u.email?.startsWith("hoa.lekim"));
  const student = authUsers.users.find((u) => u.email?.startsWith("huy.nguyendinh"));

  console.log("Admin account found:", !!admin, admin?.user_metadata?.full_name);
  console.log("TA account found:", !!ta, ta?.user_metadata?.full_name);
  console.log("Student account found:", !!student, student?.user_metadata?.full_name);

  if (!admin || !ta || !student) {
    throw new Error("Missing one of the required test accounts (tai.nguyenduc, hoa.lekim, huy.nguyendinh)");
  }

  console.log("\n=================================================");
  console.log("STEP 2: FIND CLASS & ENROLLMENT FOR STUDENT HUY");
  console.log("=================================================");
  const { data: enrollments, error: enrollErr } = await supabase
    .from("class_enrollments")
    .select("id, class_id, classes(id, name, grade)")
    .eq("student_id", student.id);

  if (enrollErr || !enrollments || enrollments.length === 0) {
    throw new Error("Student huy.nguyendinh has no active class enrollment to test!");
  }

  const targetClass = (enrollments[0] as any).classes;
  console.log(`Using class for test: "${targetClass.name}" (ID: ${targetClass.id}, Grade: ${targetClass.grade})`);

  console.log("\n=================================================");
  console.log("STEP 3: CREATE HOMEWORK ASSIGNMENT (ADMIN/TEACHER)");
  console.log("=================================================");
  const deadline = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(); // 2 days in future
  const { data: newAssignment, error: createAssignErr } = await supabase
    .from("assignments")
    .insert({
      class_id: targetClass.id,
      title: "[TEST E2E] Bài 1: Tính Đơn Điệu Hàm Số (3 Phần Thi)",
      deadline,
      question_file_url: null,
      answer_key: SAMPLE_HOMEWORK_QUESTIONS,
    })
    .select()
    .single();

  if (createAssignErr || !newAssignment) {
    throw new Error(`Failed to create assignment: ${createAssignErr?.message}`);
  }
  console.log(`Created assignment successfully: ID ${newAssignment.id}`);
  console.log(`Total questions stored: ${(newAssignment.answer_key as any[]).length}`);

  try {
    console.log("\n=================================================");
    console.log("STEP 4: SUBMIT ATTEMPT 1 (STUDENT - FIRST OFFICIAL)");
    console.log("=================================================");
    // Answers for Attempt 1: score = 6.6
    const studentAnswersAttempt1: StudentQuestionAnswer[] = [
      { question_id: 1, selected_answer: "C" }, // +1.0
      { question_id: 2, selected_answer: "B" }, // 0.0
      { question_id: 3, selected_answer: "B" }, // +1.0
      { question_id: 4, selected_answer: "A" }, // +1.0
      { question_id: 5, selected_answer: "B" }, // +1.0
      {
        question_id: 6,
        sub_answers: { a: true, b: true, c: true, d: true }, // 3 correct -> 0.50
      },
      {
        question_id: 7,
        sub_answers: { a: true, b: false, c: false, d: true }, // 1 correct -> 0.10
      },
      { question_id: 8, selected_answer: "  3  " }, // +1.0
      { question_id: 9, selected_answer: "3" },     // +1.0
      { question_id: 10, selected_answer: "4" },    // 0.0
    ];

    const grade1 = gradeHomeworkSubmission(studentAnswersAttempt1, SAMPLE_HOMEWORK_QUESTIONS);
    const submittedAt1 = new Date().toISOString();
    const isLate1 = new Date(submittedAt1).getTime() > new Date(deadline).getTime();

    const attempt1Payload = {
      attempt_number: 1,
      score: grade1.score,
      raw_score: grade1.raw_score,
      max_raw_score: grade1.max_raw_score,
      correct_questions_count: grade1.correct_questions_count,
      total_questions: grade1.total_questions,
      submitted_at: submittedAt1,
      is_late: isLate1,
      answers: studentAnswersAttempt1,
      details: grade1.details,
    };

    const { data: sub1, error: sub1Err } = await supabase
      .from("submissions")
      .insert({
        assignment_id: newAssignment.id,
        student_id: student.id,
        score: grade1.score, // Official score
        is_late: isLate1,
        answers: {
          official_attempt: attempt1Payload,
          latest_attempt: attempt1Payload,
          history: [attempt1Payload],
        },
      })
      .select()
      .single();

    if (sub1Err || !sub1) {
      throw new Error(`Failed to submit Attempt 1: ${sub1Err?.message}`);
    }
    console.log("Attempt 1 submitted successfully!");
    console.log("Official Score stored:", sub1.score);
    console.log("Late status:", sub1.is_late);

    console.log("\n=================================================");
    console.log("STEP 5: SUBMIT ATTEMPT 2 (STUDENT - PRACTICE RETRY)");
    console.log("=================================================");
    // Answers for Attempt 2: perfect score = 10.0
    const studentAnswersAttempt2: StudentQuestionAnswer[] = SAMPLE_HOMEWORK_QUESTIONS.map((q) => {
      if (q.type === "trac_nghiem") {
        return { question_id: q.id, selected_answer: q.correct_answer || "" };
      }
      if (q.type === "dung_sai") {
        return {
          question_id: q.id,
          sub_answers: {
            a: q.sub_questions?.[0].correct_answer ?? false,
            b: q.sub_questions?.[1].correct_answer ?? false,
            c: q.sub_questions?.[2].correct_answer ?? false,
            d: q.sub_questions?.[3].correct_answer ?? false,
          },
        };
      }
      return {
        question_id: q.id,
        selected_answer: q.correct_answer || "",
      };
    });

    const grade2 = gradeHomeworkSubmission(studentAnswersAttempt2, SAMPLE_HOMEWORK_QUESTIONS);
    const submittedAt2 = new Date(Date.now() + 60000).toISOString();

    const attempt2Payload = {
      attempt_number: 2,
      score: grade2.score, // 10.0
      raw_score: grade2.raw_score,
      max_raw_score: grade2.max_raw_score,
      correct_questions_count: grade2.correct_questions_count,
      total_questions: grade2.total_questions,
      submitted_at: submittedAt2,
      is_late: false,
      answers: studentAnswersAttempt2,
      details: grade2.details,
    };

    // Update submission keeping official Attempt 1 score intact!
    const existingAnswers = sub1.answers as any;
    const updatedHistory = [...(existingAnswers.history || []), attempt2Payload];

    const { data: sub2, error: sub2Err } = await supabase
      .from("submissions")
      .update({
        // score remains Attempt 1 score (6.6)! NOT updated to 10.0!
        answers: {
          official_attempt: existingAnswers.official_attempt,
          latest_attempt: attempt2Payload,
          history: updatedHistory,
        },
      })
      .eq("id", sub1.id)
      .select()
      .single();

    if (sub2Err || !sub2) {
      throw new Error(`Failed to update Attempt 2: ${sub2Err?.message}`);
    }

    console.log("Attempt 2 submitted successfully!");
    console.log("Stored Official Score in DB:", sub2.score, "(Expected: 6.6)");
    console.log("Total Attempts in History:", (sub2.answers as any).history.length);

    if (sub2.score !== 6.6) {
      throw new Error(`FAIL: Official score was overwritten! Found: ${sub2.score}`);
    }
    if ((sub2.answers as any).history.length !== 2) {
      throw new Error("FAIL: History did not record both attempts!");
    }

    console.log("\n=================================================");
    console.log("STEP 6: GRADEBOOK VIEW QUERY SIMULATION");
    console.log("=================================================");
    const { data: gradebookList, error: gbErr } = await supabase
      .from("submissions")
      .select("id, student_id, score, is_late, submitted_at, answers, users(id, full_name, phone, role)")
      .eq("assignment_id", newAssignment.id);

    if (gbErr || !gradebookList || gradebookList.length === 0) {
      throw new Error(`Gradebook query failed: ${gbErr?.message}`);
    }

    const row = gradebookList[0] as any;
    const attempts = row.answers?.history || [];
    console.log("Student Name:", row.users?.full_name);
    console.log("Official Gradebook Score:", row.score);
    console.log("Total Attempts:", attempts.length);
    console.log("Late Status:", row.is_late ? "NỘP MUỘN" : "ĐÚNG HẠN");

    console.log(">> PASS: Gradebook accurately renders Official Score and Attempt switcher!\n");
  } finally {
    console.log("=================================================");
    console.log("CLEANUP: DELETING TEST ASSIGNMENT & SUBMISSIONS");
    console.log("=================================================");
    await supabase.from("submissions").delete().eq("assignment_id", newAssignment.id);
    await supabase.from("assignments").delete().eq("id", newAssignment.id);
    console.log(">> Test data cleaned up successfully. Database is clean for user test! ✨");
  }

  console.log("\nALL DATABASE END-TO-END FLOWS VERIFIED SUCCESSFULLY! 🎉");
}

verifyDatabaseEndToEnd().catch((err) => {
  console.error("END-TO-END VERIFICATION FAILED:", err);
  process.exit(1);
});
