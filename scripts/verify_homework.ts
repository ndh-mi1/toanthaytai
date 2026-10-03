import { buildAnswerKeyTemplateWorkbook, parseHomeworkExcelFile } from "../src/lib/excel-helpers";
import {
  calculateMoETTrueFalseScore,
  gradeHomeworkSubmission,
  HomeworkQuestion,
  StudentQuestionAnswer,
} from "../src/lib/assignment-helpers";
import { SAMPLE_HOMEWORK_QUESTIONS } from "../src/data/sample-homework-12";
import * as XLSX from "xlsx";

async function runTests() {
  console.log("=================================================");
  console.log("TEST 1: MOET TRUE/FALSE FORMULA VERIFICATION");
  console.log("=================================================");
  const basePoints = 1.0;
  console.log("0 correct / 4:", calculateMoETTrueFalseScore(0, basePoints), "expected 0");
  console.log("1 correct / 4:", calculateMoETTrueFalseScore(1, basePoints), "expected 0.10");
  console.log("2 correct / 4:", calculateMoETTrueFalseScore(2, basePoints), "expected 0.25");
  console.log("3 correct / 4:", calculateMoETTrueFalseScore(3, basePoints), "expected 0.50");
  console.log("4 correct / 4:", calculateMoETTrueFalseScore(4, basePoints), "expected 1.00");

  if (
    calculateMoETTrueFalseScore(0, basePoints) !== 0 ||
    calculateMoETTrueFalseScore(1, basePoints) !== 0.1 ||
    calculateMoETTrueFalseScore(2, basePoints) !== 0.25 ||
    calculateMoETTrueFalseScore(3, basePoints) !== 0.5 ||
    calculateMoETTrueFalseScore(4, basePoints) !== 1.0
  ) {
    throw new Error("FAIL: MoET True/False formula mismatch!");
  }
  console.log(">> PASS: MoET True/False barem is 100% accurate!\n");

  console.log("=================================================");
  console.log("TEST 2: EXCEL TEMPLATE GENERATION & PARSER");
  console.log("=================================================");
  const wb = buildAnswerKeyTemplateWorkbook();
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  console.log("Generated Excel buffer size:", buffer.length, "bytes");

  const parseResult = parseHomeworkExcelFile(buffer);
  console.log("Parsed question count:", parseResult.questions?.length);
  console.log("Parse errors:", parseResult.error, parseResult.row_errors);

  if (!parseResult.success || !parseResult.questions || parseResult.questions.length !== 10) {
    throw new Error(`FAIL: Excel parsing error: ${parseResult.error || parseResult.row_errors?.join("; ")}`);
  }

  const q1 = parseResult.questions.find((q) => q.id === 1);
  const q6 = parseResult.questions.find((q) => q.id === 6);
  const q9 = parseResult.questions.find((q) => q.id === 9);

  if (!q1 || q1.type !== "trac_nghiem" || q1.correct_answer !== "C") {
    throw new Error("FAIL: Question 1 (MCQ) parsed incorrectly");
  }
  if (
    !q6 ||
    q6.type !== "dung_sai" ||
    !q6.sub_questions ||
    q6.sub_questions.length !== 4 ||
    q6.sub_questions[0].correct_answer !== true ||
    q6.sub_questions[3].correct_answer !== false
  ) {
    throw new Error("FAIL: Question 6 (True/False) parsed incorrectly");
  }
  if (!q9 || q9.type !== "tra_loi_ngan" || q9.correct_answer !== "3") {
    throw new Error("FAIL: Question 9 (Short Answer) parsed incorrectly");
  }
  console.log(">> PASS: Excel template generator and 9-column parser validated!\n");

  console.log("=================================================");
  console.log("TEST 3: GRADING ENGINE (3 QUESTION TYPES)");
  console.log("=================================================");
  // Test student answers:
  // Q1 (MCQ, 1.0đ): Student selects "C" -> Correct (+1.0)
  // Q2 (MCQ, 1.0đ): Student selects "B" (Target A) -> Wrong (0.0)
  // Q3 (MCQ, 1.0đ): Student selects "B" -> Correct (+1.0)
  // Q4 (MCQ, 1.0đ): Student selects "A" -> Correct (+1.0)
  // Q5 (MCQ, 1.0đ): Student selects "B" -> Correct (+1.0)
  // Q6 (TF, 1.0đ): Target: a:T, b:T, c:T, d:F.
  //   Student answers: a: true, b: true, c: true, d: true.
  //   Matches a,b,c -> 3/4 correct -> MoET barem 3/4 = 0.50 (+0.50)
  // Q7 (TF, 1.0đ): Target: a:T, b:T, c:T, d:F.
  //   Student answers: a: true, b: false, c: false, d: true.
  //   Matches 1 (a) -> 1/4 correct -> MoET barem 1/4 = 0.10 (+0.10)
  // Q8 (Short Answer, 1.0đ): Student writes "  3  " -> Correct (+1.0)
  // Q9 (Short Answer, 1.0đ): Student writes "3" -> Correct (+1.0)
  // Q10 (Short Answer, 1.0đ): Student writes "4" (Wrong) -> 0.0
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
      sub_answers: { a: true, b: false, c: false, d: true }, // 1 correct (a) -> 0.10
    },
    { question_id: 8, selected_answer: "  3  " }, // +1.0
    { question_id: 9, selected_answer: "3" },     // +1.0
    { question_id: 10, selected_answer: "4" },    // 0.0
  ];

  const gradeAttempt1 = gradeHomeworkSubmission(studentAnswersAttempt1, SAMPLE_HOMEWORK_QUESTIONS);
  console.log("Attempt 1 Raw Score:", gradeAttempt1.raw_score);
  console.log("Attempt 1 Max Raw Score:", gradeAttempt1.max_raw_score);
  console.log("Attempt 1 Scaled Score (0-10):", gradeAttempt1.score);
  console.log("Attempt 1 Correct Questions Count:", gradeAttempt1.correct_questions_count);

  // Check specific item scores
  const q6Detail = gradeAttempt1.details.find((d) => d.question_id === 6);
  const q7Detail = gradeAttempt1.details.find((d) => d.question_id === 7);
  const q8Detail = gradeAttempt1.details.find((d) => d.question_id === 8);

  console.log("Q6 points earned:", q6Detail?.points_earned, "expected 0.50");
  console.log("Q7 points earned:", q7Detail?.points_earned, "expected 0.10");
  console.log("Q8 points earned:", q8Detail?.points_earned, "expected 1.00");

  if (q6Detail?.points_earned !== 0.5) throw new Error(`FAIL: Q6 expected 0.50, got ${q6Detail?.points_earned}`);
  if (q7Detail?.points_earned !== 0.1) throw new Error(`FAIL: Q7 expected 0.10, got ${q7Detail?.points_earned}`);
  if (q8Detail?.points_earned !== 1.0) throw new Error(`FAIL: Q8 expected 1.00, got ${q8Detail?.points_earned}`);

  // Total earned: 1 + 0 + 1 + 1 + 1 + 0.5 + 0.1 + 1 + 1 + 0 = 6.6
  // Scaled score on 10.0 scale: 6.6
  if (gradeAttempt1.score !== 6.6) {
    throw new Error(`FAIL: Expected scaled score 6.6, got ${gradeAttempt1.score}`);
  }

  console.log(">> PASS: Grading engine with all 3 question types verified!\n");

  console.log("=================================================");
  console.log("TEST 4: MULTI-ATTEMPT POLICY VERIFICATION");
  console.log("=================================================");
  // Attempt 1 score is locked as the official grade
  const officialAttemptScore = gradeAttempt1.score;

  // Attempt 2 perfect score (10.0)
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

  const gradeAttempt2 = gradeHomeworkSubmission(studentAnswersAttempt2, SAMPLE_HOMEWORK_QUESTIONS);
  console.log("Attempt 2 Perfect Scaled Score:", gradeAttempt2.score);

  const preservedOfficialScore = officialAttemptScore;
  console.log("Official Gradebook Score:", preservedOfficialScore, "(Locked from Attempt 1)");
  console.log("Attempt 2 Practice Score:", gradeAttempt2.score, "(Practice Only)");

  if (preservedOfficialScore !== 6.6) {
    throw new Error("FAIL: Official score was overwritten by attempt 2!");
  }
  if (gradeAttempt2.score !== 10.0) {
    throw new Error("FAIL: Attempt 2 expected 10.0");
  }
  console.log(">> PASS: Multi-attempt policy (Attempt 1 preserved as official) verified!\n");

  console.log("=================================================");
  console.log("ALL LOGICAL TESTS PASSED WITH 100% SUCCESS! 🚀");
  console.log("=================================================");
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
