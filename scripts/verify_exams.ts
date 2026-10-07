/**
 * Kiểm thử tĩnh Tuần 6 — Kiểm tra trên lớp (ADR-04)
 */
import * as fs from "fs";
import * as path from "path";
import {
  getExamCountdown,
  isWithinExamSubmitWindow,
  EXAM_NETWORK_GRACE_MS,
  answersToArray,
} from "../src/lib/exam-helpers";
import {
  gradeHomeworkSubmission,
  maskQuestionsForStudent,
  HomeworkQuestion,
} from "../src/lib/assignment-helpers";

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ ${msg}`);
}

console.log("=== VERIFY EXAMS (ADR-04) ===\n");

// 1. Grace window
const now = Date.now();
const past = new Date(now - 10_000).toISOString();
const farPast = new Date(now - EXAM_NETWORK_GRACE_MS - 5_000).toISOString();
assert(isWithinExamSubmitWindow(past, now), "Trong cửa sổ grace 30s vẫn nộp được");
assert(!isWithinExamSubmitWindow(farPast, now), "Ngoài grace 30s không còn trong window");

// 2. Countdown
const future = new Date(now + 65_000).toISOString();
const c = getExamCountdown(future);
assert(!c.isExpired && c.remainingMs > 60_000, "Countdown còn > 60s");
assert(getExamCountdown(farPast).isExpired, "Countdown hết giờ → isExpired");

// 3. Mask answers
const sample: HomeworkQuestion[] = [
  {
    id: 1,
    type: "trac_nghiem",
    content: "1+1=?",
    options: { A: "1", B: "2", C: "3", D: "4" },
    correct_answer: "B",
    points: 1,
  },
  {
    id: 2,
    type: "dung_sai",
    content: "TF",
    points: 1,
    sub_questions: [
      { sub_id: "a", content: "a", correct_answer: true },
      { sub_id: "b", content: "b", correct_answer: false },
      { sub_id: "c", content: "c", correct_answer: true },
      { sub_id: "d", content: "d", correct_answer: false },
    ],
  },
];
const masked = maskQuestionsForStudent(sample);
assert(!(masked[0] as any).correct_answer, "maskQuestions che correct_answer TN");
assert(!(masked[1] as any).sub_questions?.[0]?.correct_answer, "maskQuestions che TF correct");

// 4. Grading reuse
const grading = gradeHomeworkSubmission(
  [
    { question_id: 1, selected_answer: "B" },
    {
      question_id: 2,
      sub_answers: { a: true, b: false, c: true, d: false },
    },
  ],
  sample
);
assert(grading.score === 10, `Chấm đúng đủ điểm (got ${grading.score})`);

// 5. answersToArray
assert(answersToArray([{ question_id: 1 }]).length === 1, "answersToArray từ mảng");
assert(answersToArray({ answers: [{ question_id: 2 }] }).length === 1, "answersToArray từ object.answers");

// 6. Route files exist + ADR-04 markers
const routes = [
  "src/app/api/exams/route.ts",
  "src/app/api/exams/[id]/route.ts",
  "src/app/api/exams/[id]/start/route.ts",
  "src/app/api/exams/[id]/autosave/route.ts",
  "src/app/api/exams/[id]/submit/route.ts",
];
for (const r of routes) {
  const p = path.join(__dirname, "..", r);
  assert(fs.existsSync(p), `Tồn tại ${r}`);
}

const startCode = fs.readFileSync(
  path.join(__dirname, "../src/app/api/exams/[id]/start/route.ts"),
  "utf8"
);
assert(startCode.includes("deadline_at"), "start chốt deadline_at server");
assert(startCode.includes("maskQuestionsForStudent"), "start trả câu hỏi đã mask");

const submitCode = fs.readFileSync(
  path.join(__dirname, "../src/app/api/exams/[id]/submit/route.ts"),
  "utf8"
);
assert(submitCode.includes("isWithinExamSubmitWindow"), "submit kiểm tra grace 30s");
assert(submitCode.includes("gradeHomeworkSubmission"), "submit chấm server-side");
assert(submitCode.includes("submitted_at"), "submit khóa submitted_at");

const schema = fs.readFileSync(path.join(__dirname, "../supabase/schema.sql"), "utf8");
assert(schema.includes("create table if not exists public.exams"), "Schema có bảng exams");
assert(schema.includes("create table if not exists public.exam_attempts"), "Schema có exam_attempts");
assert(schema.includes("unique(exam_id, student_id)"), "unique 1 attempt / exam / student");

console.log("\n🎉 verify_exams PASS\n");
